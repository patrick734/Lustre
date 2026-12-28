#!/usr/bin/env node
// Lustre Points
//   node src/cli.mjs sync      fetch new logs into ./cache
//   node src/cli.mjs points    season points so far        -> out/points.json
//   node src/cli.mjs airdrop   final season -> LSTR tree   -> out/airdrop.json   (after season end; --early to preview)
//   node src/cli.mjs mining    cumulative mining rewards   -> out/mining.json
// Settings: CONFIG (default ./config.json), RPC_URL overrides config.rpcUrl.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getAddress, isAddress, parseAbi } from "viem";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { client, contractFlags, referrals as loadReferrals, transfers } from "./chain.mjs";
import { basePoints, emissions, prorata, referralBonus, toPoints } from "./score.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cmd = process.argv[2];
const flags = new Set(process.argv.slice(3));
const CONFIG = path.resolve(process.env.CONFIG || path.join(ROOT, "config.json"));
const cfg = JSON.parse(readFileSync(CONFIG, "utf8"));
const rel = (p) => path.resolve(path.dirname(CONFIG), p);
const CACHE = rel(cfg.cacheDir ?? "cache");
const OUT = rel(cfg.outDir ?? "out");
const deployment = JSON.parse(readFileSync(rel(cfg.deployment), "utf8"));
const c = client(process.env.RPC_URL || cfg.rpcUrl);
const log = (...a) => console.error(...a);

const addr = (x) => (isAddress(x) ? getAddress(x) : deployment[x] ? getAddress(deployment[x]) : (() => { throw new Error(`unknown address or deployment key: ${x}`); })());
const vaultAbi = parseAbi(["function totalAssets() view returns (uint256)", "function totalSupply() view returns (uint256)"]);

async function head() {
  const b = await c.getBlock({ blockTag: "latest" });
  return { block: b.number, time: Number(b.timestamp) };
}

async function loadSources(toBlock, only) {
  const fromBlock = BigInt(cfg.fromBlock);
  const range = BigInt(cfg.logsBlockRange ?? 1000);
  const out = [];
  for (const s of cfg.sources) {
    if (only && !only.includes(s.name)) continue;
    const address = addr(s.token);
    log(`syncing ${s.name} (${address})`);
    const tr = await transfers(c, CACHE, { name: `transfers-${address.toLowerCase()}`, address, fromBlock, toBlock, range, log });
    let rate;
    if (s.valueIn === "erc4626") {
      const [a, sup] = await Promise.all([
        c.readContract({ address, abi: vaultAbi, functionName: "totalAssets", blockNumber: toBlock }),
        c.readContract({ address, abi: vaultAbi, functionName: "totalSupply", blockNumber: toBlock }),
      ]);
      rate = sup > 0n ? [a, sup] : [0n, 1n];
    }
    out.push({ name: s.name, transfers: tr, decimals: s.decimals, pointsPerUnitPerDay: s.pointsPerUnitPerDay, rate });
  }
  return out;
}

async function exclusions(accounts) {
  const ex = new Set(Object.values(deployment).map((a) => getAddress(a)));
  for (const a of cfg.exclude ?? []) ex.add(addr(a));
  // Every address in the contracts' deploy config (owner Safe, guardian, treasury, insurance, marketing,
  // points updater, team and advisor wallets) is excluded, so the team never earns points.
  if (cfg.deployConfig) {
    const walk = (v) => (typeof v === "string" ? (isAddress(v) && BigInt(v) !== 0n ? [getAddress(v)] : []) : v && typeof v === "object" ? Object.values(v).flatMap(walk) : []);
    for (const a of walk(JSON.parse(readFileSync(rel(cfg.deployConfig), "utf8")))) ex.add(a);
  }
  if (cfg.excludeContracts) {
    const allow = new Set((cfg.allowContracts ?? []).map(addr));
    const flagsByAddr = await contractFlags(c, CACHE, accounts.filter((a) => !ex.has(a)));
    for (const [a, isContract] of Object.entries(flagsByAddr)) if (isContract && !allow.has(a)) ex.add(a);
  }
  return ex;
}

function holders(sources) {
  const s = new Set();
  for (const src of sources) for (const t of src.transfers) s.add(t.to);
  return [...s];
}

/** Season points (base + referral bonus) in [start, end). */
async function seasonPoints(end, toBlock) {
  const { start } = cfg.season;
  const sources = await loadSources(toBlock);
  const ex = await exclusions(holders(sources));
  const minPoints = BigInt(Math.round((cfg.minPoints ?? 0) * 1e6));
  const base = basePoints(sources, start, end, ex);

  const refs = new Map();
  if (deployment.LustreReferrals && cfg.referral) {
    log("syncing referrals");
    const all = await loadReferrals(c, CACHE, {
      address: addr("LustreReferrals"),
      fromBlock: BigInt(cfg.fromBlock),
      toBlock,
      range: BigInt(cfg.logsBlockRange ?? 1000),
      log,
    });
    for (const [inv, r] of all) if (!ex.has(inv) && !ex.has(r.referrer)) refs.set(inv, r);
  }
  // Invitees' points counted only from the moment they set a referrer.
  const since = basePoints(sources, start, end, ex, (a) => refs.get(a)?.time ?? Infinity);
  const inviteePts = new Map([...since].map(([a, e]) => [a, e.total]));
  const bonus = referralBonus(refs, inviteePts, cfg.referral?.bonusBps ?? 0, BigInt(Math.round((cfg.referral?.maxBonusPoints ?? 0) * 1e6)), minPoints);

  const invites = new Map();
  for (const { referrer } of refs.values()) invites.set(referrer, (invites.get(referrer) ?? 0) + 1);

  const accounts = new Map();
  for (const a of new Set([...base.keys(), ...bonus.keys()])) {
    const b = base.get(a) ?? { total: 0n, bySource: {} };
    const r = bonus.get(a) ?? 0n;
    if (b.total + r < minPoints || b.total === 0n) continue; // a referrer must also earn points themselves
    accounts.set(a, { total: b.total + r, base: b.total, bySource: b.bySource, bonus: r, referrer: refs.get(a)?.referrer ?? null, invites: invites.get(a) ?? 0 });
  }
  return { accounts, sourceNames: sources.map((s) => s.name) };
}

function writeOut(name, data) {
  mkdirSync(OUT, { recursive: true });
  const f = path.join(OUT, name);
  writeFileSync(f, JSON.stringify(data, null, 1));
  log(`wrote ${f}`);
}

function pointsJson(accounts, sourceNames, meta) {
  const rows = [...accounts].sort((x, y) => (y[1].total > x[1].total ? 1 : y[1].total < x[1].total ? -1 : 0));
  let total = 0n;
  for (const [, e] of rows) total += e.total;
  const byAccount = {};
  rows.forEach(([a, e], i) => {
    byAccount[a] = {
      rank: i + 1,
      points: toPoints(e.total),
      base: toPoints(e.base),
      referralBonus: toPoints(e.bonus),
      bySource: Object.fromEntries(Object.entries(e.bySource).map(([k, v]) => [k, toPoints(v)])),
      referrer: e.referrer,
      invites: e.invites,
    };
  });
  return {
    season: cfg.season.name,
    seasonStart: cfg.season.start,
    seasonEnd: cfg.season.end,
    ...meta,
    sources: cfg.sources.filter((s) => sourceNames.includes(s.name)).map((s) => ({ name: s.name, pointsPerUnitPerDay: s.pointsPerUnitPerDay })),
    referral: cfg.referral ?? null,
    totalPoints: toPoints(total),
    accounts: rows.length,
    leaderboard: rows.slice(0, cfg.leaderboardSize ?? 100).map(([a]) => ({ address: a, ...byAccount[a] })),
    byAccount,
  };
}

async function cmdPoints() {
  const h = await head();
  const end = Math.min(h.time, cfg.season.end);
  const { accounts, sourceNames } = await seasonPoints(end, h.block);
  writeOut("points.json", pointsJson(accounts, sourceNames, { asOf: end, block: h.block.toString(), final: h.time >= cfg.season.end }));
}

async function cmdAirdrop() {
  const h = await head();
  if (h.time < cfg.season.end && !flags.has("--early")) throw new Error(`season ends at ${new Date(cfg.season.end * 1000).toISOString()}; use --early for a preview`);
  const end = Math.min(h.time, cfg.season.end);
  const { accounts, sourceNames } = await seasonPoints(end, h.block);
  const total = BigInt(cfg.airdrop.totalLstr) * 10n ** 18n;
  const alloc = prorata(new Map([...accounts].map(([a, e]) => [a, e.total])), total);
  const values = [...alloc].map(([a, v]) => [a, v.toString()]);
  if (!values.length) throw new Error("nobody has points");
  const tree = StandardMerkleTree.of(values, ["address", "uint256"]);
  const claims = {};
  for (const [i, [a, v]] of tree.entries()) claims[a] = { amount: v, points: toPoints(accounts.get(a).total), proof: tree.getProof(i) };
  const sum = values.reduce((s, [, v]) => s + BigInt(v), 0n);
  writeOut("airdrop.json", { contract: addr("PointsAirdrop"), root: tree.root, total: total.toString(), allocated: sum.toString(), season: cfg.season.name, asOf: end, block: h.block.toString(), preview: h.time < cfg.season.end, claims });
  writeOut("airdrop-points.json", pointsJson(accounts, sourceNames, { asOf: end, block: h.block.toString(), final: true }));
  log(`\nroot ${tree.root}  (${values.length} accounts, ${Number(sum / 10n ** 14n) / 1e4} LSTR)`);
  log(`The owner Safe sets it once: setRoot(${tree.root}) on PointsAirdrop ${addr("PointsAirdrop")}`);
}

async function cmdMining() {
  const m = cfg.mining;
  const h = await head();
  const em = emissions(m.schedule);
  const done = Math.min(em.length, Math.max(0, Math.floor((h.time - m.start) / m.epochSeconds)));
  if (done === 0) throw new Error("no mining epoch has finished yet");
  const sources = await loadSources(h.block, m.sources);
  const ex = await exclusions(holders(sources));
  const cumulative = new Map();
  const epochs = [];
  for (let e = 0; e < done; e++) {
    const s = m.start + e * m.epochSeconds;
    const pts = basePoints(sources, s, s + m.epochSeconds, ex);
    const share = prorata(new Map([...pts].map(([a, x]) => [a, x.total])), em[e]);
    let paid = 0n;
    for (const [a, v] of share) {
      cumulative.set(a, (cumulative.get(a) ?? 0n) + v);
      paid += v;
    }
    epochs.push({ index: e, start: s, end: s + m.epochSeconds, emission: em[e].toString(), paid: paid.toString(), accounts: share.size });
  }
  const token = addr(m.token);
  // Cumulative amounts may never go down, or the contract would refuse claims.
  const prevFile = path.join(OUT, "mining.json");
  if (existsSync(prevFile)) {
    const prev = JSON.parse(readFileSync(prevFile, "utf8"));
    for (const [a, p] of Object.entries(prev.claims ?? {})) {
      if ((cumulative.get(getAddress(a)) ?? 0n) < BigInt(p.cumulative)) throw new Error(`cumulative for ${a} would go down; check the config was not changed`);
    }
  }
  if (!cumulative.size) throw new Error("nobody earned mining rewards yet");
  const values = [...cumulative].map(([a, v]) => [a, token, v.toString()]);
  const tree = StandardMerkleTree.of(values, ["address", "address", "uint256"]);
  const claims = {};
  for (const [i, [a, , v]] of tree.entries()) claims[a] = { cumulative: v, proof: tree.getProof(i) };
  writeOut("mining.json", { contract: addr("MerkleRewards"), token, root: tree.root, epochsCompleted: done, block: h.block.toString(), epochs, claims });
  log(`\nroot ${tree.root}  (${values.length} accounts, ${done} epochs)`);
  log(`The updater proposes it: proposeRoot(${tree.root}) on MerkleRewards ${addr("MerkleRewards")}; anyone can activateRoot() 24 h later.`);
}

async function cmdSync() {
  const h = await head();
  await loadSources(h.block);
  log(`synced to block ${h.block}`);
}

const cmds = { sync: cmdSync, points: cmdPoints, airdrop: cmdAirdrop, mining: cmdMining };
if (!cmds[cmd]) {
  console.error("usage: node src/cli.mjs <sync|points|airdrop|mining> [--early]");
  process.exit(1);
}
cmds[cmd]().catch((e) => {
  console.error(e.shortMessage ?? e.message ?? e);
  process.exit(1);
});
