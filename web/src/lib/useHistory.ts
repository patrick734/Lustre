"use client";

import { useEffect, useState } from "react";
import type { Live } from "./live";

export type History = {
  snapshots: { time: number; held: number; supply: number; ratioBps: number; tx: string }[];
  daily: Record<string, { minted: number; redeemed: number }>;
  reports: { time: number; profit: number }[];
  distributions: { time: number; token: string; staking: number; vault: number; treasury: number; insurance: number }[];
  syncedTo: string;
};

/** Indexed history from /api/history, refreshed every 30 seconds. */
export function useHistory() {
  const [h, setH] = useState<History | null>(null);
  useEffect(() => {
    let alive = true;
    const run = () =>
      fetch("/api/history")
        .then((r) => r.json())
        .then((j) => alive && j && !j.error && setH(j))
        .catch(() => {});
    run();
    const id = setInterval(run, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return h;
}

export function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}

/** stLGOLD yield over the last 7 days, annualised (simple, not compounded), in %. */
export function stApy7d(live: Live | null, h: History | null, nowMs = Date.now()): number | null {
  if (!live || !h) return null;
  if (live.vaultAssets <= 0) return 0;
  const since = nowMs / 1000 - 7 * 86400;
  const profit = h.reports.filter((r) => r.time >= since).reduce((s, r) => s + r.profit, 0);
  return (profit / live.vaultAssets) * (365 / 7) * 100;
}

/** LGOLD paid to LSTR stakers in the last 7 days (oz). */
export function toStakers7d(h: History | null, lgold: string | null, nowMs = Date.now()): number | null {
  if (!h || !lgold) return null;
  const since = nowMs / 1000 - 7 * 86400;
  return h.distributions.filter((d) => d.time >= since && d.token.toLowerCase() === lgold.toLowerCase()).reduce((s, d) => s + d.staking, 0);
}
