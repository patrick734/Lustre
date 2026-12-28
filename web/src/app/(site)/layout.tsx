import { SiteFooter, SiteHeader } from "@/components/chrome";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4">{children}</main>
      <SiteFooter />
    </>
  );
}
