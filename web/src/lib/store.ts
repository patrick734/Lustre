import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { get, put } from "@vercel/blob";

/**
 * Where the site keeps its few data files (the reserves history and the points output).
 * On Vercel the disk doesn't persist, so with a Blob store connected (BLOB_READ_WRITE_TOKEN set)
 * they live in Vercel Blob. Without one they are plain files, as on a normal server.
 *
 *   history.json             written by the site itself
 *   points/points.json       written by the hourly points job (.github/workflows/points.yml)
 *   points/airdrop.json, points/mining.json
 */
export const USE_BLOB = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

type Access = "private" | "public";
let access: Access = process.env.BLOB_ACCESS === "public" ? "public" : "private";
const other = (a: Access): Access => (a === "private" ? "public" : "private");

/** A store is either private or public; if the first guess is wrong, switch once and remember. */
async function withAccess<T>(fn: (a: Access) => Promise<T>): Promise<T> {
  try {
    return await fn(access);
  } catch (e) {
    if (!/access|private|public/i.test(String((e as Error)?.message))) throw e;
    const r = await fn(other(access));
    access = other(access);
    return r;
  }
}

const localFile = (name: string) =>
  name.startsWith("points/")
    ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.POINTS_DIR || "../points/out", name.slice("points/".length))
    : path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", name);

/** Returns the parsed file and a version tag (changes whenever the file does), or null if missing. */
export async function readJson<T>(name: string): Promise<{ data: T; version: string } | null> {
  if (USE_BLOB) {
    const r = await withAccess((a) => get(name, { access: a, useCache: false }));
    if (!r || r.statusCode !== 200) return null;
    const text = await new Response(r.stream).text();
    return { data: JSON.parse(text) as T, version: r.blob.etag };
  }
  try {
    const f = localFile(name);
    const st = await fs.stat(f);
    return { data: JSON.parse(await fs.readFile(f, "utf8")) as T, version: String(st.mtimeMs) };
  } catch {
    return null;
  }
}

export async function writeJson(name: string, data: unknown): Promise<void> {
  const body = JSON.stringify(data);
  if (USE_BLOB) {
    await withAccess((a) =>
      put(name, body, { access: a, contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 }),
    );
    return;
  }
  const f = localFile(name);
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(f, body);
}
