import "server-only";
import { decodeEventLog, type Log } from "viem";
import { ADDR, DEPLOY_BLOCK, DEPLOYED, GOLD_DECIMALS } from "./config";
import { feeRouterAbi, lgoldAbi, porAbi, vaultAbi } from "./abi";
import { serverClient } from "./chain";
import { toNum } from "./format";
import { readJson, USE_BLOB, writeJson } from "./store";

/**
 * A small incremental indexer for the dashboard's history (Ink's public RPC only serves
 * ~1,000 blocks per eth_getLogs). It keeps its progress in history.json (Vercel Blob, or .data/ locally) and catches up
 * a bounded number of chunks per request, so the first visits after a long gap fill in over a few calls.
 */
export type History = {
  lgold?: string; // which deployment this file belongs to
  lastBlock: string;
  snapshots: { time: number; held: number; supply: number; ratioBps: number; tx: string }[];
  daily: Record<string, { minted: number; redeemed: number }>; // UTC day -> oz
  reports: { time: number; profit: number }[]; // stLGOLD profit reported (oz)
  distributions: { time: number; token: string; staking: number; vault: number; treasury: number; insurance: number }[];
};

const FILE = "history.json";
// Blob writes are network calls: save at most this often (the in-memory copy is always current).
const SAVE_EVERY_MS = USE_BLOB ? 60_000 : 0;
let lastSave = 0;
const RANGE = BigInt(process.env.LOGS_BLOCK_RANGE || "1000");
const CHUNKS_PER_SYNC = 120;
const PARALLEL = 4;
const STALE_MS = 15_000;

let mem: History | null = null;
let syncing: Promise<void> | null = null;
let lastSync = 0;

function empty(): History {
  return { lgold: ADDR.lgold?.toLowerCase(), lastBlock: (DEPLOY_BLOCK > 0n ? DEPLOY_BLOCK - 1n : 0n).toString(), snapshots: [], daily: {}, reports: [], distributions: [] };
}

async function load(): Promise<History> {
  if (mem) return mem;
  try {
    const r = await readJson<History>(FILE);
    // a file from another deployment (other contracts) would be wrong here
    mem = r && r.data.lgold === ADDR.lgold?.toLowerCase() ? r.data : empty();
  } catch (e) {
    console.error("history load:", (e as Error)?.message ?? e);
    mem = empty();
  }
  return mem;
}

async function save(h: History) {
  if (Date.now() - lastSave < SAVE_EVERY_MS) return;
  lastSave = Date.now();
  await writeJson(FILE, h);
}

const day = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);

async function syncOnce() {
  const h = await load();
  const c = serverClient();
  const head = await c.getBlockNumber();
  let from = BigInt(h.lastBlock) + 1n;
  if (from === 1n && DEPLOY_BLOCK === 0n) from = head > 200_000n ? head - 200_000n : 0n; // no deploy block set: recent history only
  const addresses = [ADDR.lgold, ADDR.stLgold, ADDR.por, ADDR.feeRouter].filter(Boolean) as `0x${string}`[];
  const times = new Map<bigint, number>();
  const blockTime = async (b: bigint) => {
    if (!times.has(b)) times.set(b, Number((await c.getBlock({ blockNumber: b })).timestamp));
    return times.get(b)!;
  };

  for (let n = 0; n < CHUNKS_PER_SYNC && from <= head; n += PARALLEL) {
    const ranges: [bigint, bigint][] = [];
    for (let k = 0; k < PARALLEL && from <= head; k++) {
      const to = from + RANGE - 1n > head ? head : from + RANGE - 1n;
      ranges.push([from, to]);
      from = to + 1n;
    }
    const results = await Promise.all(ranges.map(([a, b]) => c.getLogs({ address: addresses, fromBlock: a, toBlock: b })));
    for (const logs of results) for (const log of logs) await apply(h, log as Log, blockTime);
    h.lastBlock = ranges[ranges.length - 1][1].toString();
  }
  // keep the files small
  h.snapshots = h.snapshots.slice(-24 * 90);
  h.reports = h.reports.slice(-500);
  h.distributions = h.distributions.slice(-500);
  await save(h);
}

async function apply(h: History, log: Log, blockTime: (b: bigint) => Promise<number>) {
  const a = log.address.toLowerCase();
  try {
    if (a === ADDR.lgold?.toLowerCase()) {
      const ev = decodeEventLog({ abi: lgoldAbi, data: log.data, topics: log.topics, strict: false });
      if (ev.eventName !== "Minted" && ev.eventName !== "Redeemed") return;
      const t = await blockTime(log.blockNumber!);
      const d = (h.daily[day(t)] ??= { minted: 0, redeemed: 0 });
      const args = ev.args as Record<string, bigint>;
      if (ev.eventName === "Minted") d.minted += toNum(args.backingIn, GOLD_DECIMALS);
      else d.redeemed += toNum(args.backingOut, GOLD_DECIMALS);
    } else if (a === ADDR.por?.toLowerCase()) {
      const ev = decodeEventLog({ abi: porAbi, data: log.data, topics: log.topics, strict: false });
      if (ev.eventName !== "ReserveSnapshot") return;
      const args = ev.args as Record<string, bigint>;
      h.snapshots.push({ time: Number(args.time), held: toNum(args.held, GOLD_DECIMALS), supply: toNum(args.supply, GOLD_DECIMALS), ratioBps: Number(args.ratioBps), tx: log.transactionHash! });
    } else if (a === ADDR.stLgold?.toLowerCase()) {
      const ev = decodeEventLog({ abi: vaultAbi, data: log.data, topics: log.topics, strict: false });
      if (ev.eventName !== "Reported") return;
      const args = ev.args as Record<string, bigint>;
      h.reports.push({ time: await blockTime(log.blockNumber!), profit: toNum(args.profit, GOLD_DECIMALS) });
    } else if (a === ADDR.feeRouter?.toLowerCase()) {
      const ev = decodeEventLog({ abi: feeRouterAbi, data: log.data, topics: log.topics, strict: false });
      if (ev.eventName !== "Distributed") return;
      const args = ev.args as Record<string, bigint | string>;
      const token = String(args.token);
      const dec = token.toLowerCase() === ADDR.usdt0.toLowerCase() || token.toLowerCase() === ADDR.lgold?.toLowerCase() ? 6 : 18;
      h.distributions.push({
        time: await blockTime(log.blockNumber!),
        token,
        staking: toNum(args.toStaking as bigint, dec),
        vault: toNum(args.toVault as bigint, dec),
        treasury: toNum(args.toTreasury as bigint, dec),
        insurance: toNum(args.toInsurance as bigint, dec),
      });
    }
  } catch {
    // not one of our events
  }
}

export async function getHistory(): Promise<(History & { syncedTo: string }) | null> {
  if (!DEPLOYED) return null;
  if (!syncing && Date.now() - lastSync > STALE_MS) {
    syncing = syncOnce()
      .catch((e) => console.error("history sync:", e?.shortMessage ?? e))
      .finally(() => {
        lastSync = Date.now();
        syncing = null;
      });
  }
  // Wait briefly for a fresh sync; otherwise serve what we have.
  await Promise.race([syncing, new Promise((r) => setTimeout(r, 4000))]);
  const h = await load();
  return { ...h, syncedTo: h.lastBlock };
}
