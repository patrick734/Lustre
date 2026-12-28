import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/fraunces";
import "./globals.css";
import { Providers } from "./providers";
import { Footer, Header } from "@/components/chrome";
import { SITE_URL } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Lustre — Tokenized Gold on Ink | 链上黄金 | 토큰화 금", template: "%s · Lustre" },
  description:
    "Tokenized gold on Ink. 1 LGOLD = 1 oz of gold, redeemable 1:1, with live on-chain proof of reserves. 链上黄金 · 代币化黄金 · 토큰화 금.",
  keywords: ["tokenized gold", "gold on Ink", "Ink gold", "LGOLD", "Lustre", "XAUt0", "链上黄金", "代币化黄金", "鏈上黃金", "토큰화 금", "금 토큰", "RWA"],
  alternates: { canonical: "/" },
  openGraph: {
    title: "Lustre — Tokenized Gold on Ink",
    description: "1 LGOLD = 1 oz of gold. Redeem 1:1. Check every ounce on-chain.",
    type: "website",
  },
  twitter: { card: "summary", site: "@LustreOnInk" },
};

export const viewport: Viewport = { themeColor: "#0b0a10" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Header />
          <main className="mx-auto max-w-6xl px-4">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
