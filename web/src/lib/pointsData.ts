import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getAddress, isAddress } from "viem";

/** Files written by the points script. Re-read when they change on disk. */
const DIR = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.POINTS_DIR || "../points/out");
const cache = new Map<string, { mtime: number; data: unknown }>();

export async function readPointsFile<T>(name: "points.json" | "airdrop.json" | "mining.json"): Promise<T | null> {
  const f = path.join(/*turbopackIgnore: true*/ DIR, name);
  try {
    const st = await fs.stat(f);
    const hit = cache.get(f);
    if (hit && hit.mtime === st.mtimeMs) return hit.data as T;
    const data = JSON.parse(await fs.readFile(f, "utf8")) as T;
    cache.set(f, { mtime: st.mtimeMs, data });
    return data;
  } catch {
    return null;
  }
}

export function normAddress(a: string | null): string | null {
  return a && isAddress(a) ? getAddress(a) : null;
}
