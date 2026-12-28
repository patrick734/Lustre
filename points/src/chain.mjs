// Reads logs from Ink in block ranges and keeps them in ./cache, so each run only fetches new blocks.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { createPublicClient, getAddress, http, parseAbiItem } from "viem";

export const TRANSFER = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
export const REFERRER_SET = parseAbiItem("event ReferrerSet(address indexed account, address indexed referrer)");

export function client(rpcUrl) {
  return createPublicClient({ transport: http(rpcUrl, { batch: { batchSize: 50 }, retryCount: 5, retryDelay: 800 }) });
}

const readJson = (f, d) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : d);
const writeJson = (f, v) => {
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(v));
};

/** Block timestamps, cached. */
export async function blockTimes(c, cacheDir, blocks) {
  const f = path.join(cacheDir, "blocks.json");
  const cache = readJson(f, {});
  const missing = [...new Set(blocks.map(String))].filter((b) => !(b in cache));
  for (let i = 0; i < missing.length; i += 200) {
    const chunk = missing.slice(i, i + 200);
    const got = await Promise.all(chunk.map((b) => c.getBlock({ blockNumber: BigInt(b) })));
    got.forEach((blk, k) => (cache[chunk[k]] = Number(blk.timestamp)));
  }
  if (missing.length) writeJson(f, cache);
  return cache;
}

/**
 * Syncs `event` logs of `address` from `fromBlock` to `toBlock` into cache/<name>.json.
 * Stored rows: [block, logIndex, ...args as strings].
 */
export async function syncLogs(c, cacheDir, { name, address, event, argNames, fromBlock, toBlock, range, parallel = 4, log = () => {} }) {
  const f = path.join(cacheDir, `${name}.json`);
  const cache = readJson(f, { address, fromBlock: String(fromBlock), lastBlock: String(fromBlock - 1n), rows: [] });
  if (cache.address.toLowerCase() !== address.toLowerCase() || BigInt(cache.fromBlock) !== fromBlock) {
    throw new Error(`cache ${f} was built for another address or start block; delete it to rebuild`);
  }
  let from = BigInt(cache.lastBlock) + 1n;
  let n = 0;
  while (from <= toBlock) {
    const ranges = [];
    for (let k = 0; k < parallel && from <= toBlock; k++) {
      const to = from + range - 1n > toBlock ? toBlock : from + range - 1n;
      ranges.push([from, to]);
      from = to + 1n;
    }
    const results = await Promise.all(ranges.map(([a, b]) => c.getLogs({ address, event, fromBlock: a, toBlock: b })));
    for (const logs of results)
      for (const l of logs) cache.rows.push([Number(l.blockNumber), l.logIndex, ...argNames.map((k) => String(l.args[k]))]);
    cache.lastBlock = String(ranges[ranges.length - 1][1]);
    if (++n % 25 === 0) {
      writeJson(f, cache);
      log(`  ${name}: block ${cache.lastBlock}`);
    }
  }
  cache.rows.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  writeJson(f, cache);
  return cache;
}

/** Transfers of a token with timestamps, sorted: [{ time, from, to, value }]. */
export async function transfers(c, cacheDir, opts) {
  const cache = await syncLogs(c, cacheDir, { ...opts, event: TRANSFER, argNames: ["from", "to", "value"] });
  const times = await blockTimes(c, cacheDir, cache.rows.map((r) => r[0]));
  return cache.rows.map(([b, , from, to, value]) => ({ time: times[String(b)], from: getAddress(from), to: getAddress(to), value: BigInt(value) }));
}

/** Referral records: Map<invitee, { referrer, time }>. */
export async function referrals(c, cacheDir, opts) {
  const cache = await syncLogs(c, cacheDir, { ...opts, name: "referrals", event: REFERRER_SET, argNames: ["account", "referrer"] });
  const times = await blockTimes(c, cacheDir, cache.rows.map((r) => r[0]));
  const out = new Map();
  for (const [b, , account, referrer] of cache.rows) out.set(getAddress(account), { referrer: getAddress(referrer), time: times[String(b)] });
  return out;
}

/** True for contracts; EIP-7702 delegated wallets (code 0xef0100…) count as normal wallets. Cached. */
export async function contractFlags(c, cacheDir, accounts) {
  const f = path.join(cacheDir, "code.json");
  const cache = readJson(f, {});
  const missing = accounts.filter((a) => !(a in cache));
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const codes = await Promise.all(chunk.map((a) => c.getCode({ address: a })));
    codes.forEach((code, k) => (cache[chunk[k]] = Boolean(code && code !== "0x" && !code.toLowerCase().startsWith("0xef0100"))));
  }
  if (missing.length) writeJson(f, cache);
  return cache;
}
