"use client";

import { getAddress, isAddress, type Address } from "viem";

const KEY = "lustre-ref";

/** Remembers the first ?ref=0x… link a visitor opens. Only saved on-chain if they choose to. */
export function captureReferral() {
  try {
    const r = new URLSearchParams(window.location.search).get("ref");
    if (r && isAddress(r) && !localStorage.getItem(KEY)) localStorage.setItem(KEY, getAddress(r));
  } catch {}
}

export function storedReferral(): Address | null {
  try {
    const r = localStorage.getItem(KEY);
    return r && isAddress(r) ? getAddress(r) : null;
  } catch {
    return null;
  }
}
