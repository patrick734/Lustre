"use client";

import { MotionConfig } from "framer-motion";
import { useEffect } from "react";
import { BalancesProvider } from "@/lib/balances";
import { LiveProvider } from "@/lib/live";
import { PrefsProvider } from "@/lib/prefs";
import { captureReferral } from "@/lib/referral";
import { WalletProvider } from "@/lib/wallet";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(captureReferral, []);
  return (
    <MotionConfig reducedMotion="user">
      <PrefsProvider>
        <WalletProvider>
          <LiveProvider>
            <BalancesProvider>{children}</BalancesProvider>
          </LiveProvider>
        </WalletProvider>
      </PrefsProvider>
    </MotionConfig>
  );
}
