import type { SizeClassKey } from "../config";
import { SAGIK_2027_SIZES } from "./skk-agility-2027";

export const XL_TRANSITION_NOTE = "Från 2027: XL kräver minst 48 cm enligt §2.1. För tidigare XL-hundar under 48 cm saknas ett bekräftat övergångsbesked. Kontrollera mätintyg och tävlingsstorlek med SAgiK/Agida före start.";
export const XL_NOLLKLASS_NOTE = "SAgiK:s nollklassida anger 50 cm för XL. Med 2027 års lägsta klass 1-höjd blir 45 cm ett preliminärt planeringstak, inte ett uttryckligen bekräftat nollklassmått. Kontrollera med SAgiK före tävling.";

const LEGACY_JUMP_HEIGHTS = {
  XS: { low: [10, 15], high: [10, 20] },
  S: { low: [20, 25], high: [20, 30] },
  M: { low: [30, 35], high: [30, 40] },
  L: { low: [40, 45], high: [40, 50] },
  XL: { low: [50, 55], high: [50, 60] },
} as const;

/** §4.5: en höjdtabell för hundprofil, planerare och domar-PDF. */
export function officialJumpRange(size: SizeClassKey, level: 1 | 2 | 3, rules2027: boolean): readonly [number, number] {
  if (rules2027) return level === 3 ? SAGIK_2027_SIZES[size].jump3 : SAGIK_2027_SIZES[size].jump1to2;
  return level === 1 ? LEGACY_JUMP_HEIGHTS[size].low : LEGACY_JUMP_HEIGHTS[size].high;
}

/** Nollklass har egna anvisningar. 45 är ett försiktigt, ej verifierat planeringstak. */
export function nollklassHeight(size: SizeClassKey, rules2027: boolean) {
  const provisional = rules2027 && size === "XL";
  const maxCm = provisional ? 45 : LEGACY_JUMP_HEIGHTS[size].low[0];
  return { maxCm, wallMaxCm: size === "XS" ? 15 : maxCm, provisional };
}

export function nollklassHeightLabel(size: SizeClassKey, rules2027: boolean): string {
  const { maxCm, provisional } = nollklassHeight(size, rules2027);
  return provisional ? `${maxCm} cm (preliminärt tak)` : `högst ${maxCm} cm`;
}

/** §2.1: tillåtna intervall överlappar; S omfattar även XS. */
export function agilityWithersLabel(size: SizeClassKey, rules2027: boolean): string {
  switch (size) {
    case "XS": return "under 28 cm";
    case "S": return "under 35 cm";
    case "M": return "35 till under 43 cm";
    case "L": return "43 till under 50 cm";
    case "XL": return `${rules2027 ? 48 : 43} cm och över`;
  }
}

export function isNollklassTemplate(classKey?: string | null): boolean {
  return classKey === "noll_slalom" || classKey === "noll_balans" || classKey === "noll_mur";
}

export function individualAgilityLevel(classKey?: string | null): 1 | 2 | 3 | null {
  const level = /^agility_(?:hopp_)?([123])$/.exec(classKey ?? "")?.[1];
  return level === "1" ? 1 : level === "2" ? 2 : level === "3" ? 3 : null;
}

export function individualJumpLabel(size: SizeClassKey, level: 1 | 2 | 3, rules2027: boolean): string {
  const [min, max] = officialJumpRange(size, level, rules2027);
  return `${min}–${max} cm`;
}
