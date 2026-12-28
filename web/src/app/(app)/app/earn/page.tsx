import type { Metadata } from "next";
import { Suspense } from "react";
import { Earn } from "./earn";

export const metadata: Metadata = { title: "Earn with stLGOLD" };

export default function Page() {
  return (
    <Suspense>
      <Earn />
    </Suspense>
  );
}
