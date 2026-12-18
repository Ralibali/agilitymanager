import { SKK_AGILITY_2023 } from "./skk-agility-2023";
import type { SizeClassKey } from "../config";
import type { RuleSet } from "./types";

export const SAGIK_2027_PDF = "https://agilityklubben.se/wp-content/uploads/2026/11/Agilityregler-2027-2031-1.pdf";

const speeds = {
  agility_1: 3, agility_2: 3.6, agility_3: 4.1,
  agility_hopp_1: 3, agility_hopp_2: 3.6, agility_hopp_3: 4.1,
};

type Range = readonly [number, number];
export const SAGIK_2027_SIZES: Record<SizeClassKey, {
  jump1to2: Range; jump3: Range; tire: Range; longJump: Range; longJumpParts: Range;
}> = {
  XS: { jump1to2: [10, 15], jump3: [10, 20], tire: [10, 20], longJump: [35, 40], longJumpParts: [2, 2] },
  S: { jump1to2: [20, 25], jump3: [20, 30], tire: [20, 30], longJump: [40, 50], longJumpParts: [2, 2] },
  M: { jump1to2: [30, 35], jump3: [30, 40], tire: [30, 40], longJump: [70, 90], longJumpParts: [3, 3] },
  L: { jump1to2: [40, 45], jump3: [40, 50], tire: [40, 50], longJump: [90, 110], longJumpParts: [3, 4] },
  XL: { jump1to2: [45, 50], jump3: [50, 55], tire: [50, 55], longJump: [110, 130], longJumpParts: [4, 5] },
};

export const SKK_AGILITY_2027: RuleSet = {
  ...SKK_AGILITY_2023,
  id: "skk-agility-2027",
  name: "SAgiK/SKK Agility 2027–2031",
  version: "2027-01-01–2031-12-31",
  validFrom: "2027-01-01",
  validTo: "2031-12-31",
  sourceUrl: SAGIK_2027_PDF,
  sourceDocuments: [
    { name: "Storleksgrupper och mätning", url: SAGIK_2027_PDF + "#page=14", section: "§2.1–2.2", notes: "XL från 48 cm; L/XL valbart från 48 till under 50 cm. Inget särskilt övergångsbesked för tidigare XL-hundar under 48 cm har bekräftats." },
    { name: "Nollklass – separata anvisningar", url: "https://agilityklubben.se/agilityutovare/tavla/nollklass/", notes: "Sidan anger 50 cm för XL och den lägsta officiella höjden som tak. 45 cm för XL 2027 är preliminärt, inte uttryckligen bekräftat. Ingen tidtagning." },
    { name: "Bankonstruktion", url: SAGIK_2027_PDF + "#page=17", section: "§3.1", notes: "7–9 m rakt mellan följdhinder. Minst 6 m längs hundens väg från/till bankanten före/efter hindren." },
    { name: "Hopphöjder, långhopp och däck", url: SAGIK_2027_PDF + "#page=30", section: "§4.5, §4.7, §4.8", notes: "Måttabeller på s. 30, 34 och 36." },
    { name: "Referenstid och maxtid", url: SAGIK_2027_PDF + "#page=19", section: "§3.4", notes: "Klass 1–3: 3,0 / 3,6 / 4,1 m/s ±0,3 m/s. Domaren fastställer referenstiden. Maxtid är två gånger referenstiden." },
  ],
  safetyRules: { ...SKK_AGILITY_2023.safetyRules, minSafeM: 7 },
  courseRules: { ...SKK_AGILITY_2023.courseRules!, consecutiveMetric: "straight", maxConsecutiveM: 9 },
  timeRules: {
    ...SKK_AGILITY_2023.timeRules,
    refSpeedMsByClass: speeds,
    speedToleranceMs: 0.3,
  },
  verificationStatus: "partially_verified",
  verifiedAt: "2026-12-04",
  verifiedFields: [
    "safetyRules.minSafeM", "courseRules.consecutiveMetric", "courseRules.maxConsecutiveM",
    "courseRules.minJumpPassages", "courseRules.maxWeavePassages",
    "courseRules.startEndJumpRequired", "courseRules.minBorderClearanceM", "courseRules.minRunUpM",
    "timeRules.refSpeedMsByClass", "timeRules.speedToleranceMs", "timeRules.maxTimeFactorByClass",
  ],
  provisionalFields: [
    "sizeClasses", "classTemplates", "obstacleSpecs", "safetyRules.minComboMBySize",
    "safetyRules.contactAfterTunnelMinM", "courseRules.straightMeasurementAnchors",
  ],
};
