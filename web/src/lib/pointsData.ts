import "server-only";
import { getAddress, isAddress } from "viem";
import { readJson, USE_BLOB } from "./store";

/** Files written by the points job. Blob reads are cached briefly; the job only updates hourly. */
const TTL = USE_BLOB ? 30_000 : 0;
const cache = new Map<string, { at: number; data: unknown }>();

export async function readPointsFile<T>(name: "points.json" | "airdrop.json" | "mining.json"): Promise<T | null> {
  const hit = cache.get(name);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  try {
    const r = await readJson<T>(`points/${name}`);
    const data = r?.data ?? null;
    cache.set(name, { at: Date.now(), data });
    return data;
  } catch (e) {
    console.error(`points file ${name}:`, (e as Error)?.message ?? e);
    return (hit?.data as T) ?? null;
  }
}

export function normAddress(a: string | null): string | null {
  return a && isAddress(a) ? getAddress(a) : null;
}
