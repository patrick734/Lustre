import type { Metadata } from "next";
import { Suspense } from "react";
import { Trade } from "./trade";

export const metadata: Metadata = { title: "App — mint, buy, earn and stake gold" };

export default function Page() {
  return (
    <Suspense>
      <Trade />
    </Suspense>
  );
}
