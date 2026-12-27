import type { Metadata } from "next";
import { Sale } from "./sale";

export const metadata: Metadata = { title: "$LSTR fair launch" };

export default function Page() {
  return <Sale />;
}
