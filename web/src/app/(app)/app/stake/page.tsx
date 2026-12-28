import type { Metadata } from "next";
import { Suspense } from "react";
import { Stake } from "./stake";

export const metadata: Metadata = { title: "Stake LSTR" };

export default function Page() {
  return (
    <Suspense>
      <Stake />
    </Suspense>
  );
}
