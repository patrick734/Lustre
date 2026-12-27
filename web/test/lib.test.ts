import { describe, expect, it } from "vitest";
import { defaultUnit, fromOz, GRAMS_PER_OZ } from "../src/lib/units";
import { dicts, ENGLISH_KEYS, translate } from "../src/lib/dict";
import { priceFromSqrt } from "../src/lib/format";

describe("units", () => {
  it("converts ounces", () => {
    expect(fromOz(1, "oz")).toBe(1);
    expect(fromOz(1, "g")).toBeCloseTo(31.1034768, 7);
    expect(fromOz(1, "tael_hk")).toBeCloseTo(GRAMS_PER_OZ / 37.429, 9);
    expect(fromOz(1, "don")).toBeCloseTo(8.2943, 3);
    expect(fromOz(1, "baht")).toBeCloseTo(2.0404, 3);
  });
  it("picks a unit per language", () => {
    expect(defaultUnit("en")).toBe("oz");
    expect(defaultUnit("zh-Hans")).toBe("g");
    expect(defaultUnit("zh-Hant")).toBe("tael_hk");
    expect(defaultUnit("ko")).toBe("don");
  });
});

describe("dictionaries", () => {
  it("fills variables and falls back to English", () => {
    expect(translate("dash.lastSnap", "en", { t: "now" })).toBe("Last on-chain snapshot now");
    expect(translate("p.lgold.t", "ko")).toBe("LGOLD");
  });
  it("every translation key exists in English and keeps the same placeholders", () => {
    for (const [lang, d] of Object.entries(dicts)) {
      for (const [k, v] of Object.entries(d)) {
        expect(ENGLISH_KEYS, `${lang}:${k}`).toContain(k);
        const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
        expect(ph(v as string), `${lang}:${k}`).toBe(ph(translate(k as never, "en")));
      }
    }
  });
  it("Chinese and Korean cover every user-facing string except brand names", () => {
    const brandOnly = new Set(["p.lgold.t", "p.st.t", "lstr.title", "live.tvl", "dash.tvl", "dash.lstr", "fees.vault"]);
    for (const lang of ["zh-Hans", "zh-Hant", "ko"] as const) {
      const missing = ENGLISH_KEYS.filter((k) => !(k in dicts[lang]) && !brandOnly.has(k));
      expect(missing, lang).toEqual([]);
    }
  });
});

describe("pool price", () => {
  it("reads sqrtPriceX96", () => {
    // price 4 (token1 per token0, same decimals) -> sqrt = 2 * 2^96
    expect(priceFromSqrt(2n * 2n ** 96n, 6, 6)).toBeCloseTo(4, 9);
  });
});
