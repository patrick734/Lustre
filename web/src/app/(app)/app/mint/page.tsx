import type { Metadata } from "next";
import { Suspense } from "react";
import { Mint } from "./mint";

export const metadata: Metadata = { title: "Mint and redeem LGOLD" };

export default function Page() {
  return (
    <Suspense>
      <Mint />
    </Suspense>
  );
}
