"use client";

import { PrefsProvider } from "@/lib/prefs";
import { WalletProvider } from "@/lib/wallet";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PrefsProvider>
      <WalletProvider>{children}</WalletProvider>
    </PrefsProvider>
  );
}
