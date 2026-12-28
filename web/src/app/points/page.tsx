import type { Metadata } from "next";
import { Points } from "./points";

export const metadata: Metadata = { title: "Lustre Points — leaderboard and referrals", description: "Earn Lustre Points by holding LGOLD and stLGOLD. 积分 · 포인트." };

export default function Page() {
  return <Points />;
}
