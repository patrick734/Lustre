import { NextResponse } from "next/server";
import { getHistory } from "@/lib/history";

export const dynamic = "force-dynamic";

export async function GET() {
  const h = await getHistory();
  return NextResponse.json(h, { headers: { "cache-control": "public, max-age=10" } });
}
