/** Gold weight units. XAUt0 / LGOLD: 1 token = 1 troy ounce = 31.1034768 g. */
export const GRAMS_PER_OZ = 31.1034768;

export type UnitId = "oz" | "g" | "tael_hk" | "tael_tw" | "baht" | "luong" | "don";

export const UNITS: Record<UnitId, { grams: number; label: Record<string, string>; digits: number }> = {
  oz: { grams: GRAMS_PER_OZ, digits: 4, label: { en: "oz", "zh-Hans": "盎司", "zh-Hant": "盎司", ko: "온스" } },
  g: { grams: 1, digits: 2, label: { en: "g", "zh-Hans": "克", "zh-Hant": "克", ko: "g" } },
  // Hong Kong gold tael (金衡兩) used by the Chinese Gold & Silver Exchange
  tael_hk: { grams: 37.429, digits: 4, label: { en: "tael (HK)", "zh-Hans": "两（港）", "zh-Hant": "兩（港）", ko: "냥(홍콩)" } },
  tael_tw: { grams: 37.5, digits: 4, label: { en: "tael (TW)", "zh-Hans": "两（台）", "zh-Hant": "兩（台）", ko: "냥(대만)" } },
  // Thai gold baht-weight
  baht: { grams: 15.244, digits: 4, label: { en: "baht-weight", "zh-Hans": "泰铢重", "zh-Hant": "泰銖重", ko: "바트" } },
  // Vietnamese lượng (cây vàng)
  luong: { grams: 37.5, digits: 4, label: { en: "lượng", "zh-Hans": "越南两", "zh-Hant": "越南兩", ko: "르엉" } },
  // Korean don (돈), how gold is priced in Korea
  don: { grams: 3.75, digits: 2, label: { en: "don", "zh-Hans": "钱（韩）", "zh-Hant": "錢（韓）", ko: "돈" } },
};

export const UNIT_ORDER: UnitId[] = ["oz", "g", "tael_hk", "tael_tw", "baht", "luong", "don"];

/** Converts troy ounces to the given unit. */
export function fromOz(oz: number, unit: UnitId): number {
  return (oz * GRAMS_PER_OZ) / UNITS[unit].grams;
}

/** The unit a reader of each language most likely thinks in. */
export function defaultUnit(lang: string): UnitId {
  if (lang === "zh-Hans") return "g";
  if (lang === "zh-Hant") return "tael_hk";
  if (lang === "ko") return "don";
  return "oz";
}
