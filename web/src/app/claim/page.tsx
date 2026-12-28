import type { Metadata } from "next";
import { Claim } from "./claim";

export const metadata: Metadata = { title: "Claim LSTR — airdrop and liquidity mining" };

export default function Page() {
  return <Claim />;
}
