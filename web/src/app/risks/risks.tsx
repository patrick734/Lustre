"use client";

import type { Key } from "@/lib/dict";
import { useT } from "@/lib/prefs";

const ITEMS: Key[] = ["r.advice", "r.contract", "r.backing", "r.liquidity", "r.oracle", "r.thirdparty", "r.token", "r.region", "r.affiliation", "r.verify"];

export function Risks() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-10">
      <h1 className="text-3xl font-bold">{t("risks.title")}</h1>
      <p className="text-mute">{t("risks.intro")}</p>
      <ol className="space-y-3">
        {ITEMS.map((k, i) => (
          <li key={k} className="card flex gap-4 p-5 leading-relaxed">
            <span className="num text-gold">{i + 1}</span>
            <span>{t(k)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
