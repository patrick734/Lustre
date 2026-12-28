import type { Metadata } from "next";
import { Dashboard } from "./dashboard";

export const metadata: Metadata = {
  title: "Proof of Reserves — live gold on Ink",
  description: "LGOLD reserves, supply, TVL and fees, read live from Ink. 储备证明 · 準備金 증명.",
};

export default function Page() {
  return <Dashboard />;
}
