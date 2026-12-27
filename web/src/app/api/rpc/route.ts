import { NextResponse } from "next/server";

/** Read-only JSON-RPC proxy to RPC_URL. Transactions are sent by the visitor's wallet, never through here. */
const ALLOWED = new Set([
  "eth_chainId",
  "eth_blockNumber",
  "eth_call",
  "eth_getBalance",
  "eth_getCode",
  "eth_getLogs",
  "eth_getBlockByNumber",
  "eth_getTransactionReceipt",
  "eth_getTransactionByHash",
  "eth_getTransactionCount",
  "eth_estimateGas",
  "eth_gasPrice",
  "eth_maxPriorityFeePerGas",
  "eth_feeHistory",
  "net_version",
]);
const MAX_BATCH = 50;

type Req = { jsonrpc?: string; id?: unknown; method?: string; params?: unknown };

function bad(id: unknown, message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code: -32601, message } };
}

export async function POST(req: Request) {
  let body: Req | Req[];
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(bad(null, "invalid JSON"), { status: 400 });
  }
  const list = Array.isArray(body) ? body : [body];
  if (list.length === 0 || list.length > MAX_BATCH) return NextResponse.json(bad(null, "batch too large"), { status: 400 });

  const allowed = list.filter((r) => typeof r?.method === "string" && ALLOWED.has(r.method));
  const refused = list.filter((r) => !(typeof r?.method === "string" && ALLOWED.has(r.method))).map((r) => bad(r?.id, "method not allowed"));

  let results: unknown[] = [];
  if (allowed.length) {
    const upstream = await fetch(process.env.RPC_URL || "https://rpc-gel.inkonchain.com", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(allowed.length === 1 && !Array.isArray(body) ? allowed[0] : allowed),
      cache: "no-store",
    });
    const j = await upstream.json().catch(() => null);
    if (j === null) return NextResponse.json(bad(null, "upstream error"), { status: 502 });
    results = Array.isArray(j) ? j : [j];
  }
  const all = [...results, ...refused];
  return NextResponse.json(Array.isArray(body) ? all : all[0]);
}
