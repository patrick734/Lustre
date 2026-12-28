import { NextResponse } from "next/server";
import { normAddress, readPointsFile } from "@/lib/pointsData";

export const dynamic = "force-dynamic";

type Tree<E> = { root: string; contract: string; claims: Record<string, E>; [k: string]: unknown };
type AirdropEntry = { amount: string; points: number; proof: string[] };
type MiningEntry = { cumulative: string; proof: string[] };

/** One account's airdrop and mining claims, with the Merkle roots the proofs belong to. */
export async function GET(req: Request) {
  const a = normAddress(new URL(req.url).searchParams.get("address"));
  if (!a) return NextResponse.json({ error: "address required" }, { status: 400 });
  const [air, mine] = await Promise.all([readPointsFile<Tree<AirdropEntry>>("airdrop.json"), readPointsFile<Tree<MiningEntry> & { token: string }>("mining.json")]);
  return NextResponse.json({
    airdrop: air ? { root: air.root, contract: air.contract, preview: air.preview ?? false, entry: air.claims[a] ?? null } : null,
    mining: mine ? { root: mine.root, contract: mine.contract, token: mine.token, epochs: mine.epochsCompleted, entry: mine.claims[a] ?? null } : null,
  });
}
