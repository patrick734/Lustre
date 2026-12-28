// Uploads the points output to Vercel Blob, where the site reads it (see web/src/lib/store.ts).
// Needs BLOB_READ_WRITE_TOKEN (the same token Vercel adds to the project when the Blob store is connected).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { put } from "@vercel/blob";

const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../out");
if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("BLOB_READ_WRITE_TOKEN is not set");
  process.exit(1);
}
let access = process.env.BLOB_ACCESS === "public" ? "public" : "private";
const upload = (name, body) =>
  put(`points/${name}`, body, { access, contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });

for (const name of ["points.json", "airdrop.json", "mining.json"]) {
  const f = path.join(OUT, name);
  if (!existsSync(f)) continue;
  const body = readFileSync(f, "utf8");
  try {
    await upload(name, body);
  } catch (e) {
    if (!/access|private|public/i.test(String(e?.message))) throw e;
    access = access === "private" ? "public" : "private"; // the store is the other kind
    await upload(name, body);
  }
  console.log(`uploaded points/${name} (${access})`);
}
