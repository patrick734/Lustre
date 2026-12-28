import { test } from "node:test";
import assert from "node:assert/strict";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { accrue, basePoints, emissions, prorata, referralBonus, ZERO } from "../src/score.mjs";

const A = "0x00000000000000000000000000000000000000aA";
const B = "0x00000000000000000000000000000000000000bB";
const POOL = "0x00000000000000000000000000000000000000cC";
const OZ = 1_000_000n; // 6 decimals
const DAY = 86_400;

test("accrue: balance × time, clipped to the window", () => {
  const tr = [
    { time: 0, from: ZERO, to: A, value: 2n * OZ }, // A holds 2 oz from t=0
    { time: DAY, from: A, to: B, value: OZ }, // A sends 1 oz to B at day 1
  ];
  const acc = accrue(tr, 0, 3 * DAY);
  assert.equal(acc.get(A), 2n * OZ * BigInt(DAY) + OZ * BigInt(2 * DAY)); // 2 oz·day + 1 oz·2 days
  assert.equal(acc.get(B), OZ * BigInt(2 * DAY));
  // window that starts later
  assert.equal(accrue(tr, 2 * DAY, 3 * DAY).get(A), OZ * BigInt(DAY));
  // events after the window are ignored
  assert.equal(accrue([...tr, { time: 10 * DAY, from: ZERO, to: A, value: 100n * OZ }], 0, 3 * DAY).get(A), acc.get(A));
});

test("basePoints: rate per unit per day, exclusions, conversion rate", () => {
  const tr = [
    { time: 0, from: ZERO, to: A, value: OZ },
    { time: 0, from: ZERO, to: POOL, value: 50n * OZ },
  ];
  const src = { name: "LGOLD", transfers: tr, decimals: 6, pointsPerUnitPerDay: 100 };
  const out = basePoints([src], 0, 2 * DAY, new Set([POOL]));
  assert.equal(out.get(A).total, 200n * 1_000_000n); // 1 oz × 2 days × 100 = 200 points (micro)
  assert.equal(out.has(POOL), false);
  // a vault share worth 1.5 units
  const vault = { ...src, name: "st", rate: [3n, 2n] };
  assert.equal(basePoints([vault], 0, DAY, new Set([POOL])).get(A).total, 150n * 1_000_000n);
});

test("referral bonus: 10%, minimum, cap", () => {
  const refs = new Map([
    [A, { referrer: B, time: 0 }],
    [POOL, { referrer: B, time: 0 }],
  ]);
  const pts = new Map([
    [A, 1000n],
    [POOL, 5n],
  ]);
  assert.equal(referralBonus(refs, pts, 1000, 10_000n, 10n).get(B), 100n); // POOL below the minimum
  assert.equal(referralBonus(refs, pts, 1000, 50n, 0n).get(B), 50n); // capped
});

test("prorata never pays more than the total", () => {
  const w = new Map([
    [A, 1n],
    [B, 1n],
    [POOL, 1n],
  ]);
  const out = prorata(w, 100n);
  const sum = [...out.values()].reduce((s, v) => s + v, 0n);
  assert.ok(sum <= 100n && sum >= 98n);
});

test("emissions sum exactly to the total and decay", () => {
  const e = emissions({ total: 20_000_000, epochs: 104, decayBps: 100 });
  assert.equal(e.length, 104);
  assert.equal(e.reduce((s, v) => s + v, 0n), 20_000_000n * 10n ** 18n);
  assert.ok(e[0] > e[50] && e[50] > e[102]);
  assert.deepEqual(emissions({ perEpoch: [1, 2] }), [10n ** 18n, 2n * 10n ** 18n]);
});

test("tree leaves match the contracts' leaf format", async () => {
  const { keccak256, encodeAbiParameters, concat } = await import("viem");
  const W = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
  const t = StandardMerkleTree.of([[W, "5"]], ["address", "uint256"]);
  const inner = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [W, 5n]));
  assert.equal(t.root, keccak256(concat([inner]))); // single leaf: root = leaf = keccak(keccak(abi.encode(...)))
});
