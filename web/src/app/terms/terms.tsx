"use client";

import { useT } from "@/lib/prefs";

export function Terms() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-10">
      <h1 className="font-display text-5xl">{t("terms.title")}</h1>
      <p className="card p-6 leading-relaxed">{t("terms.body")}</p>
      <p className="card p-6 leading-relaxed text-mute">{t("footer.disclaimer")}</p>
      <p className="text-sm text-mute">{t("terms.region")}</p>
    </div>
  );
}
