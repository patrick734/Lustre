import type { Metadata } from "next";
import { Risks } from "./risks";

export const metadata: Metadata = { title: "Risks" };

export default function Page() {
  return <Risks />;
}
