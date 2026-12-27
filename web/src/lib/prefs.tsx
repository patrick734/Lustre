"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LANGS, translate, type Key, type Lang, type Vars } from "./dict";
import { defaultUnit, UNITS, type UnitId } from "./units";

const LANG_KEY = "lustre-lang";
const UNIT_KEY = "lustre-unit";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; unit: UnitId; setUnit: (u: UnitId) => void };
const PrefsCtx = createContext<Ctx>({ lang: "en", setLang: () => {}, unit: "oz", setUnit: () => {} });

/** Earlier choice, else the browser language (Traditional for zh-TW/HK/MO). */
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY) as Lang | null;
    if (saved && LANGS.some((l) => l.id === saved)) return saved;
  } catch {}
  const nav = typeof navigator !== "undefined" ? navigator.language || "" : "";
  if (/^zh-(TW|HK|MO)|^zh-Hant/i.test(nav)) return "zh-Hant";
  if (/^zh/i.test(nav)) return "zh-Hans";
  if (/^ko/i.test(nav)) return "ko";
  return "en";
}

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  // English and ounces on the server and the first render, so the page matches what was sent.
  const [lang, setLangState] = useState<Lang>("en");
  const [unit, setUnitState] = useState<UnitId>("oz");

  useEffect(() => {
    const l = initialLang();
    setLangState(l);
    let u: UnitId | null = null;
    try {
      u = localStorage.getItem(UNIT_KEY) as UnitId | null;
    } catch {}
    setUnitState(u && u in UNITS ? u : defaultUnit(l));
  }, []);

  useEffect(() => {
    document.documentElement.lang = LANGS.find((l) => l.id === lang)?.html ?? "en";
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
      if (!localStorage.getItem(UNIT_KEY)) setUnitState(defaultUnit(l));
    } catch {}
  }, []);

  const setUnit = useCallback((u: UnitId) => {
    setUnitState(u);
    try {
      localStorage.setItem(UNIT_KEY, u);
    } catch {}
  }, []);

  const value = useMemo(() => ({ lang, setLang, unit, setUnit }), [lang, setLang, unit, setUnit]);
  return <PrefsCtx.Provider value={value}>{children}</PrefsCtx.Provider>;
}

export const usePrefs = () => useContext(PrefsCtx);

export function useT() {
  const { lang } = useContext(PrefsCtx);
  return useCallback((k: Key, vars?: Vars) => translate(k, lang, vars), [lang]);
}

/** Locale for number and date formatting. */
export function useLocale(): string {
  const { lang } = useContext(PrefsCtx);
  return lang === "zh-Hans" ? "zh-CN" : lang === "zh-Hant" ? "zh-TW" : lang === "ko" ? "ko-KR" : "en-US";
}
