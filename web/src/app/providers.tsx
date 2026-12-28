"use client";

import { useEffect } from "react";
import { PrefsProvider } from "@/lib/prefs";
import { captureReferral } from "@/lib/referral";
import { WalletProvider } from "@/lib/wallet";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(captureReferral, []);
  return (
    <PrefsProvider>
      <WalletProvider>{children}</WalletProvider>
    </PrefsProvider>
  );
}
