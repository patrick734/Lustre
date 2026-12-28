import type { Metadata } from "next";
import { Lstr } from "./lstr";

export const metadata: Metadata = {
  title: "$LSTR — launching on hookit.fun",
  description: "$LSTR, the Lustre token: stake it for a share of protocol fees and a vote on Lustre. Launching on hookit.fun.",
};

export default function Page() {
  return <Lstr />;
}
