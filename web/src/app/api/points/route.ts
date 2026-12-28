import { NextResponse } from "next/server";
import { normAddress, readPointsFile } from "@/lib/pointsData";

export const dynamic = "force-dynamic";

type Points = { byAccount: Record<string, unknown>; [k: string]: unknown };

/** Season summary and leaderboard; with ?address=, that account's entry too. */
export async function GET(req: Request) {
  const p = await readPointsFile<Points>("points.json");
  if (!p) return NextResponse.json(null);
  const { byAccount, ...summary } = p;
  const a = normAddress(new URL(req.url).searchParams.get("address"));
  return NextResponse.json({ ...summary, me: a ? (byAccount[a] ?? null) : null }, { headers: { "cache-control": "public, max-age=30" } });
}
