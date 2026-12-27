/**
 * AgilityManagers förbyggda banor.
 *
 * Svenska tävlingsbanor här är EGNA original — inte kopior av domarkartor.
 * De är konstruerade efter SAgiK/SKK 2022–2026 §3.1 och kontrolleras i test
 * av officialCourseQuality.ts mot maskinellt verifierbara kärnregler:
 * 15–22 passager, start/slut med hopp, minst sju hoppassager, 6–8 m
 * beräknad hundväg mellan följdhinder, rak ansats till berörda hinder,
 * max ett slalom, klassbegränsningar och bankantsmarginal.
 *
 * Koordinater är meter (0,0 = övre vänstra hörnet).
 */
import type { ClassTemplateKey, ObstacleTypeV2, Sport, SizeClassKey } from "./config";

export interface PrebuiltObstacle {
  type: ObstacleTypeV2;
  x: number;
  y: number;
  rotation: number;
  number?: number;
  curveDeg?: number;
  curveSide?: "left" | "right";
  /** Tunnelns fysiska längd (m). */
  lengthM?: number;
}

export interface PrebuiltCourse {
  key: string;
  label: string;
  sport: Sport;
  classTemplate: ClassTemplateKey;
  arenaWidthM: number;
  arenaHeightM: number;
  defaultSize: SizeClassKey;
  description: string;
  focus?: string[];
  /** Visas i biblioteket; tävlingsbanor verifieras också maskinellt i CI. */
  qualityLabel?: string;
  obstacles: PrebuiltObstacle[];
}

function uid() { return Math.random().toString(36).slice(2, 10); }
export function instantiatePrebuilt(p: PrebuiltCourse) {
  return p.obstacles.map((o) => ({ ...o, id: uid() }));
}

export const PREBUILT_COURSES: PrebuiltCourse[] = [
  {
    key: "sv_hopp_1_flow_01",
    label: "Hoppklass 1 — Mjukt flow",
    sport: "agility",
    classTemplate: "agility_hopp_1",
    arenaWidthM: 30,
    arenaHeightM: 40,
    defaultSize: "L",
    description: "18 passager med tydlig rytm, mjuka riktningsbyten och raka ansatser till långhopp och däck.",
    focus: ["flow", "grundhandling", "linjer"],
    qualityLabel: "Kontrollerad mot reglerna 2022–2026 och 2027–2031",
    obstacles: [
      { type: "start", x: 4.42, y: 35.21, rotation: -42 },
      { type: "jump", x: 6.80, y: 33.07, rotation: -132, number: 1 },
      { type: "jump", x: 11.74, y: 27.42, rotation: -136, number: 2 },
      { type: "wall", x: 18.39, y: 23.46, rotation: -123, number: 3 },
      { type: "jump", x: 22.58, y: 17.43, rotation: -153, number: 4 },
      { type: "longjump", x: 18.87, y: 10.39, rotation: -203, number: 5 },
      { type: "jump", x: 14.77, y: 3.56, rotation: -217, number: 6 },
      { type: "jump", x: 7.51, y: 4.21, rotation: -268, number: 7 },
      { type: "tire", x: 2.96, y: 10.38, rotation: 35, number: 8 },
      { type: "jump", x: 4.09, y: 17.83, rotation: -6, number: 9 },
      { type: "jump", x: 7.49, y: 24.26, rotation: -29, number: 10 },
      { type: "jump", x: 15.22, y: 25.38, rotation: -82, number: 11 },
      { type: "wall", x: 22.77, y: 24.45, rotation: -95, number: 12 },
      { type: "jump", x: 26.76, y: 18.28, rotation: -152, number: 13 },
      { type: "jump", x: 27.00, y: 10.95, rotation: -176, number: 14 },
      { type: "longjump", x: 21.14, y: 5.76, rotation: -230, number: 15 },
      { type: "jump", x: 13.87, y: 7.87, rotation: 74, number: 16 },
      { type: "jump", x: 11.07, y: 14.56, rotation: 20, number: 17 },
      { type: "jump", x: 15.72, y: 20.63, rotation: -34, number: 18 },
      { type: "finish", x: 17.51, y: 23.28, rotation: 56 },
    ],
  },
  {
    key: "sv_agility_1_balans_01",
    label: "Agilityklass 1 — Balans & flyt",
    sport: "agility",
    classTemplate: "agility_1",
    arenaWidthM: 30,
    arenaHeightM: 40,
    defaultSize: "L",
    description: "18 passager med tunnel, balansbom, slalom, A-hinder och gungbräda placerade för naturliga och raka ansatser.",
    focus: ["kontaktfält", "flow", "slalom"],
    qualityLabel: "Kontrollerad mot reglerna 2022–2026 och 2027–2031",
    obstacles: [
      { type: "start", x: 3.33, y: 34.04, rotation: -27 },
      { type: "jump", x: 6.18, y: 32.59, rotation: -138, number: 1 },
      { type: "jump", x: 12.57, y: 28.73, rotation: -175, number: 2 },
      { type: "tunnel", x: 21.12, y: 28.60, rotation: 20, number: 3 },
      { type: "jump", x: 22.67, y: 22.04, rotation: -258, number: 4 },
      { type: "dogwalk", x: 22.41, y: 9.60, rotation: -179, number: 5 },
      { type: "jump", x: 15.55, y: 5.47, rotation: -131, number: 6 },
      { type: "jump", x: 9.06, y: 8.61, rotation: 128, number: 7 },
      { type: "weave_12", x: 4.80, y: 17.86, rotation: 3, number: 8 },
      { type: "jump", x: 6.37, y: 28.12, rotation: 17, number: 9 },
      { type: "aframe", x: 13.44, y: 34.45, rotation: -48, number: 10 },
      { type: "jump", x: 21.45, y: 32.91, rotation: -271, number: 11 },
      { type: "tunnel", x: 25.03, y: 25.15, rotation: -77, number: 12 },
      { type: "jump", x: 24.44, y: 16.58, rotation: -97, number: 13 },
      { type: "seesaw", x: 18.36, y: 10.03, rotation: -219, number: 14 },
      { type: "jump", x: 11.55, y: 4.01, rotation: -29, number: 15 },
      { type: "wall", x: 5.42, y: 8.15, rotation: 63, number: 16 },
      { type: "jump", x: 1.77, y: 14.50, rotation: -188, number: 17 },
      { type: "jump", x: 2.43, y: 21.55, rotation: -6, number: 18 },
      { type: "finish", x: 2.49, y: 24.75, rotation: 89 },
    ],
  },
  {
    key: "sv_hopp_2_teknik_01",
    label: "Hoppklass 2 — Teknik & rytm",
    sport: "agility",
    classTemplate: "agility_hopp_2",
    arenaWidthM: 30,
    arenaHeightM: 40,
    defaultSize: "L",
    description: "19 passager med tunnel, slalom, däck, långhopp och oxer i ett snabbare men läsbart klass 2-flöde.",
    focus: ["teknik", "slalom", "tempoväxling"],
    qualityLabel: "Kontrollerad mot reglerna 2022–2026 och 2027–2031",
    obstacles: [
      { type: "start", x: 6.70, y: 36.69, rotation: -83 },
      { type: "jump", x: 7.09, y: 33.52, rotation: -173, number: 1 },
      { type: "jump", x: 8.04, y: 26.36, rotation: -173, number: 2 },
      { type: "tunnel", x: 9.69, y: 17.92, rotation: -80, number: 3 },
      { type: "jump", x: 7.20, y: 9.85, rotation: -192, number: 4 },
      { type: "combo", x: 12.15, y: 4.25, rotation: -144, number: 5 },
      { type: "jump", x: 19.47, y: 4.50, rotation: -83, number: 6 },
      { type: "weave_12", x: 24.53, y: 13.66, rotation: -31, number: 7 },
      { type: "jump", x: 22.71, y: 23.20, rotation: 11, number: 8 },
      { type: "tire", x: 20.38, y: 30.41, rotation: 20, number: 9 },
      { type: "jump", x: 14.71, y: 35.66, rotation: 46, number: 10 },
      { type: "wall", x: 7.38, y: 36.83, rotation: 85, number: 11 },
      { type: "jump", x: 2.98, y: 31.03, rotation: -220, number: 12 },
      { type: "tunnel", x: 5.03, y: 22.51, rotation: -76, number: 13 },
      { type: "jump", x: 9.08, y: 14.93, rotation: -155, number: 14 },
      { type: "longjump", x: 16.96, y: 13.24, rotation: -100, number: 15 },
      { type: "jump", x: 21.97, y: 18.81, rotation: -47, number: 16 },
      { type: "combo", x: 26.40, y: 24.77, rotation: -35, number: 17 },
      { type: "jump", x: 25.31, y: 32.00, rotation: 5, number: 18 },
      { type: "jump", x: 19.27, y: 35.79, rotation: 61, number: 19 },
      { type: "finish", x: 16.47, y: 37.34, rotation: 151 },
    ],
  },
  {
    key: "sv_agility_2_handling_01",
    label: "Agilityklass 2 — Handling & kontakt",
    sport: "agility",
    classTemplate: "agility_2",
    arenaWidthM: 30,
    arenaHeightM: 40,
    defaultSize: "L",
    description: "19 passager med två tunnlar, balansbom, slalom, A-hinder, gungbräda, oxer och långhopp.",
    focus: ["handling", "kontaktfält", "teknik"],
    qualityLabel: "Kontrollerad mot reglerna 2022–2026 och 2027–2031",
    obstacles: [
      { type: "start", x: 4.90, y: 34.15, rotation: 0 },
      { type: "jump", x: 8.10, y: 34.15, rotation: -50, number: 1 },
      { type: "jump", x: 13.21, y: 29.24, rotation: -105, number: 2 },
      { type: "tunnel", x: 21.66, y: 30.76, rotation: 28, number: 3 },
      { type: "jump", x: 23.89, y: 24.43, rotation: -131, number: 4 },
      { type: "dogwalk", x: 15.70, y: 15.02, rotation: -229, number: 5 },
      { type: "jump", x: 16.02, y: 5.78, rotation: -247, number: 6 },
      { type: "combo", x: 9.64, y: 9.61, rotation: -294, number: 7 },
      { type: "jump", x: 2.14, y: 10.87, rotation: 30, number: 8 },
      { type: "weave_12", x: 2.81, y: 21.21, rotation: 2, number: 9 },
      { type: "jump", x: 8.81, y: 28.44, rotation: 69, number: 10 },
      { type: "aframe", x: 17.96, y: 27.49, rotation: -102, number: 11 },
      { type: "jump", x: 26.24, y: 23.65, rotation: 16, number: 12 },
      { type: "tunnel", x: 27.56, y: 15.45, rotation: -48, number: 13 },
      { type: "jump", x: 28.51, y: 7.25, rotation: -111, number: 14 },
      { type: "seesaw", x: 20.20, y: 3.98, rotation: -249, number: 15 },
      { type: "wall", x: 11.15, y: 3.25, rotation: -292, number: 16 },
      { type: "jump", x: 6.79, y: 9.10, rotation: 148, number: 17 },
      { type: "longjump", x: 5.59, y: 17.04, rotation: 9, number: 18 },
      { type: "jump", x: 9.62, y: 23.56, rotation: -223, number: 19 },
      { type: "finish", x: 10.97, y: 26.46, rotation: 65 },
    ],
  },
  {
    key: "sv_hopp_3_fart_01",
    label: "Hoppklass 3 — Fart & linjeval",
    sport: "agility",
    classTemplate: "agility_hopp_3",
    arenaWidthM: 30,
    arenaHeightM: 40,
    defaultSize: "L",
    description: "20 passager med högre fart, två däckpassager, tunnel, slalom, oxrar och långhopp med säkra ansatser.",
    focus: ["fart", "linjeval", "avancerad handling"],
    qualityLabel: "Kontrollerad mot reglerna 2022–2026 och 2027–2031",
    obstacles: [
      { type: "start", x: 3.39, y: 32.52, rotation: 15 },
      { type: "jump", x: 6.48, y: 33.35, rotation: -75, number: 1 },
      { type: "tire", x: 14.03, y: 34.71, rotation: -76, number: 2 },
      { type: "jump", x: 21.53, y: 35.86, rotation: -86, number: 3 },
      { type: "tunnel", x: 27.26, y: 29.42, rotation: -53, number: 4 },
      { type: "jump", x: 26.51, y: 21.22, rotation: -179, number: 5 },
      { type: "combo", x: 25.56, y: 13.84, rotation: -188, number: 6 },
      { type: "jump", x: 21.26, y: 7.79, rotation: -218, number: 7 },
      { type: "weave_12", x: 10.88, y: 7.97, rotation: -268, number: 8 },
      { type: "jump", x: 3.20, y: 13.89, rotation: 50, number: 9 },
      { type: "longjump", x: 3.92, y: 21.88, rotation: -7, number: 10 },
      { type: "jump", x: 4.50, y: 29.69, rotation: -6, number: 11 },
      { type: "tunnel", x: 10.47, y: 35.99, rotation: 45, number: 12 },
      { type: "wall", x: 18.52, y: 34.14, rotation: -100, number: 13 },
      { type: "jump", x: 23.90, y: 29.01, rotation: -140, number: 14 },
      { type: "combo", x: 21.52, y: 21.97, rotation: -196, number: 15 },
      { type: "jump", x: 26.28, y: 16.44, rotation: -138, number: 16 },
      { type: "jump", x: 26.35, y: 9.30, rotation: -180, number: 17 },
      { type: "tire", x: 21.51, y: 3.19, rotation: -221, number: 18 },
      { type: "jump", x: 14.23, y: 4.31, rotation: 90, number: 19 },
      { type: "jump", x: 7.06, y: 5.26, rotation: 86, number: 20 },
      { type: "finish", x: 3.87, y: 5.48, rotation: 176 },
    ],
  },
  {
    key: "sv_agility_3_master_01",
    label: "Agilityklass 3 — Mästerskapsflow",
    sport: "agility",
    classTemplate: "agility_3",
    arenaWidthM: 30,
    arenaHeightM: 40,
    defaultSize: "L",
    description: "20 passager med varierad fart, kontaktfält, slalom, långhopp, tunnlar och oxrar i ett avancerat men säkerhetsorienterat flöde.",
    focus: ["avancerad handling", "kontaktfält", "fart"],
    qualityLabel: "Kontrollerad mot reglerna 2022–2026 och 2027–2031",
    obstacles: [
      { type: "start", x: 7.42, y: 35.34, rotation: -78 },
      { type: "jump", x: 8.09, y: 32.21, rotation: -245, number: 1 },
      { type: "tire", x: 13.73, y: 27.09, rotation: -139, number: 2 },
      { type: "jump", x: 15.66, y: 19.81, rotation: -11, number: 3 },
      { type: "tunnel", x: 23.87, y: 18.38, rotation: 21, number: 4 },
      { type: "dogwalk", x: 23.14, y: 6.60, rotation: -182, number: 5 },
      { type: "jump", x: 16.30, y: 3.87, rotation: -133, number: 6 },
      { type: "combo", x: 8.99, y: 5.23, rotation: 77, number: 7 },
      { type: "jump", x: 2.20, y: 8.96, rotation: 49, number: 8 },
      { type: "weave_12", x: 7.18, y: 18.60, rotation: -33, number: 9 },
      { type: "jump", x: 4.76, y: 27.12, rotation: -28, number: 10 },
      { type: "aframe", x: 12.43, y: 32.53, rotation: -48, number: 11 },
      { type: "longjump", x: 21.82, y: 33.72, rotation: -81, number: 12 },
      { type: "jump", x: 26.23, y: 27.64, rotation: -203, number: 13 },
      { type: "tunnel", x: 27.39, y: 19.09, rotation: -101, number: 14 },
      { type: "seesaw", x: 25.53, y: 8.72, rotation: -195, number: 15 },
      { type: "jump", x: 19.47, y: 2.54, rotation: -218, number: 16 },
      { type: "wall", x: 12.20, y: 3.65, rotation: 101, number: 17 },
      { type: "combo", x: 5.61, y: 7.36, rotation: 46, number: 18 },
      { type: "jump", x: 4.48, y: 14.61, rotation: -32, number: 19 },
      { type: "jump", x: 2.07, y: 21.27, rotation: -31, number: 20 },
      { type: "finish", x: 1.51, y: 24.42, rotation: 100 },
    ],
  },
  {
    key: "hoopers_1_basic",
    label: "Hoopers startklass — Grund",
    sport: "hoopers",
    classTemplate: "hoopers_1",
    arenaWidthM: 30,
    arenaHeightM: 30,
    defaultSize: "L",
    description: "Mjuk hoopers-bana med hoopar, tunna och tunnel. Hoopers kvalitetssäkras mot sitt separata regelverk.",
    focus: ["grundlinjer", "distans"],
    qualityLabel: "Hoopers — separat regelprofil",
    obstacles: [
      { type: "start", x: 3.67, y: 24.19, rotation: 0 },
      { type: "handler_zone", x: 15.00, y: 15.00, rotation: 0 },
      { type: "hoop", x: 7.67, y: 20.19, rotation: -32, number: 1 },
      { type: "hoop", x: 12.84, y: 22.36, rotation: 78, number: 2 },
      { type: "hoop", x: 18.06, y: 22.80, rotation: 4, number: 3 },
      { type: "tunnel", x: 21.41, y: 17.98, rotation: -23, number: 4 },
      { type: "hoop", x: 21.75, y: 12.56, rotation: 81, number: 5 },
      { type: "barrel", x: 16.69, y: 8.73, rotation: 41, number: 6 },
      { type: "hoop", x: 10.07, y: 7.71, rotation: -117, number: 7 },
      { type: "hoop", x: 8.01, y: 13.82, rotation: 39, number: 8 },
      { type: "tunnel", x: 12.29, y: 8.88, rotation: -284, number: 9 },
      { type: "hoop", x: 15.54, y: 4.03, rotation: -48, number: 10 },
      { type: "finish", x: 23.54, y: 4.03, rotation: 0 },
    ],
  },
];

export function getPrebuiltsBySport(sport: Sport): PrebuiltCourse[] {
  return PREBUILT_COURSES.filter((p) => p.sport === sport);
}
