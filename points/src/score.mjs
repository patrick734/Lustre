// Pure scoring functions (no I/O), so they can be tested on their own.
// All amounts are BigInt. Times are unix seconds (numbers).

export const ZERO = "0x0000000000000000000000000000000000000000";
/** Points are stored in micro-points (1 point = 1e6) so every step stays in integers. */
export const MICRO = 1_000_000n;

/**
 * Time-weighted balances: for each account, the sum of balance × seconds held inside [start, end).
 * `transfers` must be sorted by (block, logIndex): { time, from, to, value }.
 * `startFor(account)` can move an account's window start later (used for referrals).
 * Returns Map<account, BigInt unit-seconds>.
 */
export function accrue(transfers, start, end, startFor) {
  const bal = new Map();
  const last = new Map();
  const acc = new Map();
  const add = (a, t) => {
    const b = bal.get(a) ?? 0n;
    if (b > 0n) {
      const s = Math.max(last.get(a) ?? t, start, startFor ? startFor(a) : start);
      const e = Math.min(t, end);
      if (e > s) acc.set(a, (acc.get(a) ?? 0n) + b * BigInt(e - s));
    }
    last.set(a, t);
  };
  for (const tr of transfers) {
    if (tr.time >= end) break;
    for (const [a, sign] of [
      [tr.from, -1n],
      [tr.to, 1n],
    ]) {
      if (a === ZERO) continue;
      add(a, tr.time);
      bal.set(a, (bal.get(a) ?? 0n) + sign * tr.value);
    }
  }
  for (const a of bal.keys()) add(a, end);
  return acc;
}

/**
 * Base points per account across sources, in micro-points.
 * source: { name, transfers, decimals, pointsPerUnitPerDay, rate?: [num, den] } where `rate` converts
 * units to the scored unit (e.g. stLGOLD shares → LGOLD).
 */
export function basePoints(sources, start, end, exclude, startFor) {
  const out = new Map(); // account -> { total, bySource }
  for (const src of sources) {
    const acc = accrue(src.transfers, start, end, startFor);
    const [num, den] = src.rate ?? [1n, 1n];
    const per = BigInt(Math.round(src.pointsPerUnitPerDay * 1e6)); // micro-points per unit per day
    const unit = 10n ** BigInt(src.decimals);
    for (const [a, unitSeconds] of acc) {
      if (exclude.has(a)) continue;
      const pts = (unitSeconds * num * per) / (den * unit * 86_400n);
      if (pts === 0n) continue;
      const e = out.get(a) ?? { total: 0n, bySource: {} };
      e.total += pts;
      e.bySource[src.name] = (e.bySource[src.name] ?? 0n) + pts;
      out.set(a, e);
    }
  }
  return out;
}

/**
 * Referral bonus: each referrer gets `bonusBps` of what their invitees earned *after* the referral was set,
 * capped per referrer. Invitees lose nothing. Only invitees with at least `minPoints` count.
 * referrals: Map<invitee, { referrer, time }>. inviteePoints: Map<invitee, micro-points since referral>.
 */
export function referralBonus(referrals, inviteePoints, bonusBps, maxBonus, minPoints) {
  const bonus = new Map();
  for (const [invitee, { referrer }] of referrals) {
    const p = inviteePoints.get(invitee) ?? 0n;
    if (p < minPoints) continue;
    bonus.set(referrer, (bonus.get(referrer) ?? 0n) + (p * BigInt(bonusBps)) / 10_000n);
  }
  for (const [r, b] of bonus) if (b > maxBonus) bonus.set(r, maxBonus);
  return bonus;
}

/**
 * Splits `total` pro rata to `weights` (Map<account, BigInt>), rounding down, so the sum never exceeds total.
 * Returns Map<account, BigInt>, without zero entries.
 */
export function prorata(weights, total) {
  let W = 0n;
  for (const w of weights.values()) W += w;
  const out = new Map();
  if (W === 0n) return out;
  for (const [a, w] of weights) {
    const v = (total * w) / W;
    if (v > 0n) out.set(a, v);
  }
  return out;
}

/** Emission per epoch: an explicit list, or `total` over `epochs` with geometric decay of `decayBps` per epoch. */
export function emissions(cfg, decimals = 18) {
  const unit = 10n ** BigInt(decimals);
  if (Array.isArray(cfg.perEpoch)) return cfg.perEpoch.map((x) => BigInt(x) * unit);
  const n = cfg.epochs;
  const r = 1 - cfg.decayBps / 10_000;
  const first = r === 1 ? cfg.total / n : (cfg.total * (1 - r)) / (1 - r ** n);
  const out = [];
  let sum = 0n;
  const total = BigInt(cfg.total) * unit;
  for (let i = 0; i < n; i++) {
    let v = BigInt(Math.floor(first * r ** i * 1e6)) * (unit / 1_000_000n);
    if (i === n - 1 || sum + v > total) v = total - sum; // last epoch takes the rounding remainder
    out.push(v);
    sum += v;
  }
  return out;
}

export const toPoints = (micro) => Number(micro) / 1e6;
