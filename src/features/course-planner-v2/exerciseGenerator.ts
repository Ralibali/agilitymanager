/**
 * Banplaneraren — "Generera övningar".
 *
 * Föreslår övningar i tre nivåer — lätt, medel och svår — på hindren som redan
 * står på banan. Inget hinder flyttas: generatorn väljer bara i vilken ordning
 * hindren tas. Samma hinder får tas flera gånger, även från andra hållet.
 *
 *  1. **Graf** — för varje hinder och färdriktning räknas ut vilka hinder
 *     hunden rimligen kan ta härnäst. Hundlinjen ritas exakt som i editorn
 *     (Catmull-Rom från `dogPath.ts`), får inte passera över andra hinder,
 *     håller sig innanför banan och har ett rimligt avstånd. Ansatsen ska gå
 *     att springa: rakt mot däck, långhopp och kontaktfält, fri passage genom
 *     hoopar, inga tvärvändningar direkt efter kontaktfält och slalom.
 *  2. **Slumpvandringar** viktade efter nivå. Lätt föredrar mjuka svängar åt
 *     samma håll; svår söker skarpa svängar, sidbyten, korsande linjer och
 *     *fällor* — ett hinder rakt fram som inte ska tas.
 *  3. **Urval** — varje kandidat bedöms med samma coachanalys som banan
 *     (`analyzeCourse`) plus fällor och sidbyten. Bästa kandidaten per nivå
 *     väljs med variation mellan nivåerna, och hundlinjen kontrolleras en
 *     sista gång precis som editorn ritar den.
 *
 * Deterministisk: samma seed och uppställning ger samma övningar.
 */
import type { PlacedObstacle } from "@/lib/course";
import type { ObstacleTypeV2, Sport } from "./config";
import { getDefaultRuleSetIdForSport, getRuleSet } from "./rules";
import {
  SAMPLES_PER_AIR_SEGMENT, buildDogPath, catmullRom, getObstacleAnchors, passageInsetM,
  type DogPathObstacle, type ObstacleAnchors,
} from "./dogPath";
import { analyzeCourse } from "./courseAnalysis";
import { NON_COMPETING } from "./editorOps";
import { mulberry32, pointToSkeleton, rayToBoundary, segmentsIntersect, skeletonOf, type Skeleton } from "./generator";

import { EXERCISE_LEVELS, MIN_EXERCISE_OBSTACLES, type ExerciseLevel } from "./exerciseLevels";

export { EXERCISE_LEVELS, MIN_EXERCISE_OBSTACLES, exerciseLevelName, type ExerciseLevel } from "./exerciseLevels";

export interface ExerciseGenOptions {
  sport: Sport;
  ruleSetId?: string;
  /** Hela uppställningen — start, mål och områden ingår aldrig i övningar. */
  obstacles: PlacedObstacle[];
  arenaWidthM: number;
  arenaHeightM: number;
  seed?: number;
  /** Vilka nivåer som ska föreslås (default alla tre). */
  levels?: ExerciseLevel[];
  /** Befintliga övningars steg — exakt samma sekvens föreslås inte igen. */
  existing?: string[][];
  /** Förra förslaget ("Slumpa nya") — undviks om det finns alternativ. */
  avoid?: string[][];
  /** Skyddsnät i ms (default 900). */
  budgetMs?: number;
}

export interface GeneratedExercise {
  level: ExerciseLevel;
  /** Hinder-id i den ordning de tas (samma id kan förekomma flera gånger). */
  steps: string[];
  lengthM: number;
  difficultyScore: number;
  difficultyLabel: string;
  flowScore: number;
  /** Svängar över ~95°. */
  sharpTurns: number;
  /** Byten av svängriktning vänster ↔ höger — ofta ett förarbyte. */
  sideSwitches: number;
  /** Linjer som korsar varandra. */
  crossings: number;
  /** Hinder rakt fram efter en passage som inte ska tas. */
  traps: number;
  /** Hur många gånger ett hinder tas igen. */
  repeats: number;
}

export interface GeneratedExerciseSet {
  seed: number;
  exercises: GeneratedExercise[];
  /** Hinder som övningarna kan byggas av. */
  usableCount: number;
}

/* ───────────── Vektorer ───────────── */

interface V { x: number; y: number }
type Rng = () => number;

const RAD = 180 / Math.PI;
const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: V, k: number): V => ({ x: a.x * k, y: a.y * k });
const len = (a: V) => Math.hypot(a.x, a.y);
const dist = (a: V, b: V) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (a: V): V => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l }; };
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const neg = (a: V): V => ({ x: -a.x, y: -a.y });

function angleDeg(a: V, b: V): number {
  return Math.acos(clamp(dot(unit(a), unit(b)), -1, 1)) * RAD;
}

/** Signerad sväng −180..180 (samma tecken som `analyzeCourse`). */
function signedDeg(a: V, b: V): number {
  const ua = unit(a), ub = unit(b);
  return Math.atan2(ua.x * ub.y - ua.y * ub.x, clamp(dot(ua, ub), -1, 1)) * RAD;
}

function weightedPick<T extends { w: number }>(rng: Rng, items: T[]): T | null {
  const total = items.reduce((s, it) => s + it.w, 0);
  if (!(total > 0)) return null;
  let r = rng() * total;
  for (const it of items) {
    r -= it.w;
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

/* ───────────── Hinder och tillstånd ───────────── */

const CONTACTS = new Set<ObstacleTypeV2>(["aframe", "dogwalk", "seesaw"]);
const AXIS_TYPES = new Set<ObstacleTypeV2>([
  "jump", "wall", "longjump", "tire", "combo", "tunnel",
  "weave_8", "weave_10", "weave_12", "aframe", "dogwalk", "seesaw",
]);
/** Står på banan men tas aldrig — hundlinjen ska gå runt dem. */
const BLOCKERS = new Set<ObstacleTypeV2>(["fence", "handler_zone"]);
const isWeave = (t: ObstacleTypeV2) => t === "weave_8" || t === "weave_10" || t === "weave_12";

type Kind = "axis" | "hoop" | "free";

/** Ett hinder taget i en bestämd riktning. */
interface State {
  key: number;
  ob: number;
  entry: V;
  exit: V;
  /** Färdriktning in/ut — saknas för tunnor och bord (hunden kan komma från alla håll). */
  entryDir: V | null;
  exitDir: V | null;
  inner: V[];
}

interface ObInfo {
  ob: PlacedObstacle;
  type: ObstacleTypeV2;
  kind: Kind;
  center: V;
  skel: Skeleton;
  /** Hoopens passageaxel (vinkelrät mot bågen). */
  axis: V | null;
  states: State[];
}

interface Edge {
  from: State;
  to: State;
  /** Hundlinjen mellan hindren, exakt som editorn ritar den. */
  air: V[];
  /** Avstånd i regelkontrollens mått: längs hundlinjen (agility), mitt–mitt (hoopers). */
  pathM: number;
  /** Riktning från exit till nästa entry. */
  chord: V;
  /** Sväng direkt efter hindret, relativt färdriktningen ut (grader). */
  outTurn: number | null;
  /** Ansatsvinkel mot nästa hinders axel (grader). */
  inDev: number | null;
}

function toDogOb(ob: PlacedObstacle): DogPathObstacle {
  return {
    id: ob.id, type: ob.type as ObstacleTypeV2, x: ob.x, y: ob.y, rotation: ob.rotation,
    number: ob.number ?? null, curveDeg: ob.curveDeg, curveSide: ob.curveSide, lengthM: ob.lengthM,
  };
}

function flip(a: ObstacleAnchors): ObstacleAnchors {
  return {
    ...a, entry: a.exit, exit: a.entry, innerPoints: [...a.innerPoints].reverse(),
    entryDir: neg(a.exitDir), exitDir: neg(a.entryDir),
  };
}

interface GraphConfig {
  sport: Sport;
  w: number;
  h: number;
  /** Minsta fria avstånd mellan hundlinjen och hinder som inte ingår i passagen. */
  clearM: number;
  minPathM: number;
  maxPathM: number;
  contactAfterTunnelMinM: number;
}

class ExerciseGraph {
  readonly infos: ObInfo[] = [];
  readonly blockers: Skeleton[] = [];
  private stateCount = 0;
  private edges = new Map<number, Edge | null>();
  private inviting = new Map<number, number[]>();

  readonly cfg: GraphConfig;

  constructor(obstacles: PlacedObstacle[], cfg: GraphConfig) {
    this.cfg = cfg;
    for (const ob of obstacles) {
      const type = ob.type as ObstacleTypeV2;
      if (BLOCKERS.has(type)) { this.blockers.push(skeletonOf(ob)); continue; }
      if (NON_COMPETING.has(type)) continue;
      const kind: Kind = AXIS_TYPES.has(type) ? "axis" : type === "hoop" ? "hoop" : "free";
      const center = { x: ob.x, y: ob.y };
      const info: ObInfo = { ob, type, kind, center, skel: skeletonOf(ob), axis: null, states: [] };
      const index = this.infos.length;
      if (kind === "axis") {
        const a = getObstacleAnchors(toDogOb(ob));
        for (const an of [a, flip(a)]) {
          info.states.push({
            key: this.stateCount++, ob: index, entry: an.entry, exit: an.exit,
            entryDir: an.entryDir, exitDir: an.exitDir, inner: an.innerPoints,
          });
        }
      } else if (kind === "hoop") {
        // Samma axel som generatorn använder: hindrets lokala y-axel.
        const r = (ob.rotation * Math.PI) / 180;
        info.axis = { x: -Math.sin(r), y: Math.cos(r) };
        for (const dir of [info.axis, neg(info.axis)]) {
          info.states.push({ key: this.stateCount++, ob: index, entry: center, exit: center, entryDir: dir, exitDir: dir, inner: [center] });
        }
      } else {
        info.states.push({ key: this.stateCount++, ob: index, entry: center, exit: center, entryDir: null, exitDir: null, inner: [center] });
      }
      this.infos.push(info);
    }
  }

  /**
   * Riktning genom första hindret — samma regel som `orientAnchorsToCourse`:
   * utgången som ligger närmast nästa hinders mitt.
   */
  firstState(obIndex: number, nextOb: number): State {
    const info = this.infos[obIndex];
    const target = this.infos[nextOb].center;
    if (info.kind === "axis") {
      const [a, b] = info.states;
      return dist(a.exit, target) <= dist(b.exit, target) ? a : b;
    }
    if (info.kind === "hoop" && info.axis) {
      return dot(sub(target, info.center), info.axis) >= 0 ? info.states[0] : info.states[1];
    }
    return info.states[0];
  }

  /** Räcker ansatsen före första hindret? */
  startOk(s: State): boolean {
    if (!s.entryDir) return true;
    const back = neg(s.entryDir);
    if (rayToBoundary(s.entry, back, this.cfg.w, this.cfg.h) < 2.0) return false;
    for (const d of [1, 2]) {
      const p = add(s.entry, mul(back, d));
      for (let k = 0; k < this.infos.length; k++) {
        if (k === s.ob) continue;
        if (pointToSkeleton(p, this.infos[k].skel) < 0.4) return false;
      }
    }
    return true;
  }

  /** Nästa hinders riktning — samma regel som `orientAnchorsToCourse`. */
  private nextState(from: State, toOb: number): State | null {
    const info = this.infos[toOb];
    if (info.kind === "axis") {
      const [a, b] = info.states;
      return dist(from.exit, a.entry) <= dist(from.exit, b.entry) ? a : b;
    }
    if (info.kind === "hoop" && info.axis) {
      const d = unit(sub(info.center, from.exit));
      const c = dot(d, info.axis);
      // Nästan parallellt med bågen — hunden kan inte passera hoopen.
      if (Math.abs(c) < Math.cos(68 / RAD)) return null;
      return c >= 0 ? info.states[0] : info.states[1];
    }
    return info.states[0];
  }

  /** Geometriskt möjlig passage från `from` till hinder `toOb` (nivåoberoende). */
  edge(from: State, toOb: number): Edge | null {
    const key = from.key * 4096 + toOb;
    const cached = this.edges.get(key);
    if (cached !== undefined) return cached;
    const e = this.computeEdge(from, toOb);
    this.edges.set(key, e);
    return e;
  }

  private computeEdge(from: State, toOb: number): Edge | null {
    if (toOb === from.ob) return null;
    const to = this.nextState(from, toOb);
    if (!to) return null;
    const { w, h, clearM } = this.cfg;
    const chordVec = sub(to.entry, from.exit);
    if (len(chordVec) < 0.3) return null;

    const p1 = from.exit;
    const p2 = to.entry;
    const p0 = from.inner.length >= 2 ? from.inner[from.inner.length - 2] : p1;
    const p3 = to.inner.length >= 2 ? to.inner[1] : p2;
    const air: V[] = [p1];
    for (let s = 1; s <= SAMPLES_PER_AIR_SEGMENT; s++) {
      air.push(s === SAMPLES_PER_AIR_SEGMENT ? p2 : catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_AIR_SEGMENT));
    }

    let airLen = 0;
    const along: number[] = [0];
    for (let i = 1; i < air.length; i++) { airLen += dist(air[i], air[i - 1]); along.push(airLen); }

    const fromInfo = this.infos[from.ob];
    const toInfo = this.infos[toOb];
    for (let i = 1; i < air.length - 1; i++) {
      const p = air[i];
      if (p.x < 0.3 || p.y < 0.3 || p.x > w - 0.3 || p.y > h - 0.3) return null;
      for (let k = 0; k < this.infos.length; k++) {
        if (k === from.ob || k === toOb) continue;
        if (pointToSkeleton(p, this.infos[k].skel) < clearM) return null;
      }
      for (const b of this.blockers) if (pointToSkeleton(p, b) < 0.2) return null;
      // Linjen får inte vända tillbaka genom hindret den just lämnat eller
      // springa genom nästa hinder innan hunden når ingången.
      if (along[i] > 1.2 && pointToSkeleton(p, fromInfo.skel) < 0.2) return null;
      if (airLen - along[i] > 1.2 && pointToSkeleton(p, toInfo.skel) < 0.2) return null;
    }

    const pathM = this.cfg.sport === "hoopers"
      ? dist(fromInfo.center, toInfo.center)
      : airLen + passageInsetM(toDogOb(fromInfo.ob)) + passageInsetM(toDogOb(toInfo.ob));
    if (pathM < this.cfg.minPathM || pathM > this.cfg.maxPathM) return null;
    if (fromInfo.type === "tunnel" && CONTACTS.has(toInfo.type) && pathM < this.cfg.contactAfterTunnelMinM) return null;

    const chord = unit(chordVec);
    return {
      from, to, air, pathM, chord,
      outTurn: from.exitDir ? angleDeg(from.exitDir, chord) : null,
      inDev: to.entryDir ? angleDeg(chord, to.entryDir) : null,
    };
  }

  /**
   * Hinder som ligger rakt fram efter `from` och är lätta att ta — hunden
   * drar dit om föraren inte styr om.
   */
  invitingFrom(from: State): number[] {
    const cached = this.inviting.get(from.key);
    if (cached) return cached;
    const out: number[] = [];
    if (from.exitDir) {
      for (let j = 0; j < this.infos.length; j++) {
        if (j === from.ob) continue;
        const e = this.edge(from, j);
        if (!e || e.pathM > 8.5) continue;
        if (angleDeg(from.exitDir, e.chord) > 25) continue;
        if (e.inDev != null && e.inDev > 35) continue;
        out.push(j);
      }
    }
    this.inviting.set(from.key, out);
    return out;
  }
}

/* ───────────── Nivåer ───────────── */

interface LevelParams {
  len: [number, number];
  /** Hur många gånger samma hinder får tas. */
  maxVisits: number;
  /** Totalt antal omtag i övningen. */
  maxRepeats: number;
  /** A → B → A (samma hinder tillbaka direkt). */
  allowPingPong: boolean;
  maxCrossings: number;
  turnWeight: (absTurnDeg: number) => number;
  switchFactor: number;
  crossFactor: number;
  trapFactor: number;
  repeatFactor: number;
}

function levelParams(level: ExerciseLevel, n: number): LevelParams {
  if (level === "easy") {
    return {
      len: [Math.min(4, n), Math.min(6, n)],
      maxVisits: 1, maxRepeats: 0, allowPingPong: false, maxCrossings: 0,
      turnWeight: (t) => (t <= 35 ? 3 : t <= 65 ? 1.8 : t <= 95 ? 0.45 : 0.04),
      switchFactor: 0.35, crossFactor: 0.03, trapFactor: 0.35, repeatFactor: 0,
    };
  }
  if (level === "medium") {
    return {
      len: [Math.min(6, n + 1), Math.min(8, n + 2)],
      maxVisits: 2, maxRepeats: 1, allowPingPong: false, maxCrossings: 1,
      turnWeight: (t) => (t <= 30 ? 1 : t <= 95 ? 2 : t <= 140 ? 1.5 : 0.35),
      switchFactor: 1.3, crossFactor: 0.5, trapFactor: 1, repeatFactor: 0.5,
    };
  }
  return {
    len: [Math.min(8, n + 2), Math.min(11, n + 4)],
    maxVisits: 2, maxRepeats: 2, allowPingPong: true, maxCrossings: 3,
    turnWeight: (t) => (t <= 30 ? 0.5 : t <= 90 ? 1.2 : t <= 150 ? 2.3 : 1.4),
    switchFactor: 1.7, crossFactor: 1.4, trapFactor: 1.8, repeatFactor: 1.1,
  };
}

/** Största tillåtna ansatsvinkel mot hindrets axel (grader), `null` = fri. */
function maxInDeg(type: ObstacleTypeV2, level: ExerciseLevel): number | null {
  if (type === "tire" || type === "longjump" || CONTACTS.has(type)) return 25;
  if (type === "combo") return 30;
  if (type === "wall") return 40;
  if (isWeave(type)) return level === "easy" ? 30 : level === "medium" ? 50 : 65;
  if (type === "tunnel") return level === "easy" ? 60 : level === "medium" ? 85 : 105;
  if (type === "jump") return level === "easy" ? 45 : level === "medium" ? 60 : 70;
  if (type === "hoop") return 65;
  return null;
}

/**
 * Största sväng direkt efter hindret (grader), `null` = fri. Efter
 * kontaktfält räknas med stoppad kontakt (2on2off) — då kan hunden vända
 * tvärt i medel och svår.
 */
function maxOutDeg(type: ObstacleTypeV2, level: ExerciseLevel): number | null {
  const pick = (easy: number, medium: number, hard: number) => (level === "easy" ? easy : level === "medium" ? medium : hard);
  if (CONTACTS.has(type)) return pick(60, 110, 140);
  if (isWeave(type)) return pick(70, 120, 150);
  if (type === "tunnel") return pick(90, 130, 155);
  if (type === "tire" || type === "longjump") return pick(70, 100, 120);
  if (type === "hoop") return pick(70, 100, 130);
  if (type === "jump" || type === "wall" || type === "combo") return pick(100, 150, 175);
  return null;
}

function startWeight(type: ObstacleTypeV2): number {
  if (type === "jump" || type === "hoop") return 3;
  if (type === "tunnel") return 1.2;
  if (type === "wall" || type === "combo" || type === "tire") return 1;
  if (type === "longjump") return 0.6;
  if (type === "barrel") return 0.4;
  if (isWeave(type) || CONTACTS.has(type)) return 0.35;
  return 0.3;
}

/* ───────────── Slumpvandring ───────────── */

interface Walk {
  steps: number[];
  sideSwitches: number;
  traps: number;
  crossings: number;
  repeats: number;
}

interface Step {
  edge: Edge;
  sign: number;
  trap: boolean;
  cross: number;
  repeat: boolean;
  switched: boolean;
  lastSignBefore: number;
}

interface Option { w: number; edge: Edge; sign: number; trap: boolean; cross: number }

/**
 * En slumpvandring med backning: når den en återvändsgränd innan övningen
 * är lång nog backar den ett steg och provar ett annat hinder.
 */
function walk(g: ExerciseGraph, level: ExerciseLevel, lp: LevelParams, rng: Rng): Walk | null {
  const n = g.infos.length;
  const target = lp.len[0] + Math.floor(rng() * (lp.len[1] - lp.len[0] + 1));
  const startPick = weightedPick(rng, g.infos.map((info, i) => ({ i, w: startWeight(info.type) })));
  if (!startPick) return null;
  const steps = [startPick.i];
  const visits = new Array<number>(n).fill(0);
  visits[startPick.i] = 1;
  const taken: Step[] = [];
  /** Hinder som redan provats (och backats från) per position. */
  const banned: Array<Set<number>> = [];
  let lastSign = 0;
  let sideSwitches = 0, traps = 0, crossings = 0, repeats = 0;
  let backtracks = 0;

  const options = (): Option[] => {
    const curOb = steps[steps.length - 1];
    const current = taken.length ? taken[taken.length - 1].edge.to : null;
    const prevEdge = taken.length ? taken[taken.length - 1].edge : null;
    const skip = banned[steps.length];
    const out: Option[] = [];
    for (let j = 0; j < n; j++) {
      if (j === curOb || skip?.has(j)) continue;
      if (visits[j] >= lp.maxVisits) continue;
      if (visits[j] > 0 && repeats >= lp.maxRepeats) continue;
      if (!lp.allowPingPong && steps.length >= 2 && steps[steps.length - 2] === j) continue;
      const from = current ?? g.firstState(curOb, j);
      if (!current && !g.startOk(from)) continue;
      const e = g.edge(from, j);
      if (!e) continue;
      const outCap = maxOutDeg(g.infos[curOb].type, level);
      if (outCap != null && e.outTurn != null && e.outTurn > outCap) continue;
      const inCap = maxInDeg(g.infos[j].type, level);
      if (inCap != null && e.inDev != null && e.inDev > inCap) continue;

      let w = e.pathM >= 5 && e.pathM <= 8.5 ? 1 : 0.55;
      let sign = 0;
      if (prevEdge) {
        const t = signedDeg(prevEdge.chord, e.chord);
        w *= lp.turnWeight(Math.abs(t));
        if (Math.abs(t) >= 30) {
          sign = Math.sign(t);
          if (lastSign !== 0 && sign !== lastSign) w *= lp.switchFactor;
        }
      }
      if (visits[j] > 0) w *= lp.repeatFactor;
      // Korsningar räknas på raka linjer mellan hindren — samma mått som analysen.
      let cross = 0;
      for (let k = 0; k < taken.length - 1; k++) {
        const ek = taken[k].edge;
        if (segmentsIntersect(ek.from.exit, ek.to.entry, e.from.exit, e.to.entry)) cross++;
      }
      if (cross > 0) {
        if (crossings + cross > lp.maxCrossings) continue;
        w *= lp.crossFactor;
      }
      const inviting = g.invitingFrom(from);
      const trap = !!from.exitDir && inviting.some((k) => k !== j)
        && !inviting.includes(j) && angleDeg(from.exitDir, e.chord) >= 45;
      if (trap) w *= lp.trapFactor;
      if (w > 0) out.push({ w, edge: e, sign, trap, cross });
    }
    return out;
  };

  while (steps.length < target) {
    const choice = weightedPick(rng, options());
    if (!choice) {
      // Lång nog redan? Annars backa.
      if (steps.length >= lp.len[0] || taken.length === 0 || backtracks >= 10) break;
      backtracks++;
      const last = taken.pop()!;
      const ob = steps.pop()!;
      visits[ob]--;
      if (last.repeat) repeats--;
      if (last.trap) traps--;
      if (last.switched) sideSwitches--;
      crossings -= last.cross;
      lastSign = last.lastSignBefore;
      banned.length = steps.length + 1;
      (banned[steps.length] ??= new Set()).add(ob);
      continue;
    }
    const j = choice.edge.to.ob;
    const repeat = visits[j] > 0;
    if (repeat) repeats++;
    visits[j]++;
    const lastSignBefore = lastSign;
    let switched = false;
    if (choice.sign !== 0) {
      if (lastSign !== 0 && choice.sign !== lastSign) { sideSwitches++; switched = true; }
      lastSign = choice.sign;
    }
    if (choice.trap) traps++;
    crossings += choice.cross;
    taken.push({ edge: choice.edge, sign: choice.sign, trap: choice.trap, cross: choice.cross, repeat, switched, lastSignBefore });
    steps.push(j);
    banned.length = steps.length;
  }
  if (steps.length < lp.len[0] || steps.length < 2) return null;
  return { steps, sideSwitches, traps, crossings, repeats };
}

/* ───────────── Bedömning och urval ───────────── */

interface Candidate extends Walk {
  key: string;
  pairs: Set<string>;
  lengthM: number;
  difficultyScore: number;
  difficultyLabel: string;
  flowScore: number;
  sharpTurns: number;
  /** Korsningar enligt analysen. */
  analysisCrossings: number;
  fit: number;
}

function sequenceObstacles(g: ExerciseGraph, steps: number[]) {
  return steps.map((i, k) => ({ ...g.infos[i].ob, id: `${g.infos[i].ob.id}~${k + 1}`, number: k + 1 }));
}

function fitFor(level: ExerciseLevel, c: Omit<Candidate, "fit">, lp: LevelParams): number {
  const short = Math.max(0, lp.len[0] - c.steps.length) * 12;
  const crossings = Math.max(c.crossings, c.analysisCrossings);
  if (level === "easy") {
    return c.flowScore - 1.5 * c.difficultyScore - 14 * crossings - 9 * c.traps - 6 * c.sharpTurns
      - 5 * Math.max(0, c.sideSwitches - 1) - 10 * c.repeats - short;
  }
  if (level === "medium") {
    return -1.1 * Math.abs(c.difficultyScore - 40) + 0.35 * c.flowScore + 5 * Math.min(c.sharpTurns, 2)
      + 5 * Math.min(c.sideSwitches, 2) + 3 * Math.min(c.traps, 1) - 9 * Math.max(0, crossings - 1) - short;
  }
  return c.difficultyScore + 0.2 * c.flowScore + 7 * Math.min(c.traps, 3) + 4 * Math.min(c.sideSwitches, 4)
    + 4 * Math.min(c.sharpTurns, 4) + 3 * Math.min(crossings, 2) + 2 * Math.min(c.repeats, 2)
    - (c.flowScore < 30 ? 15 : 0) - short;
}

/** Följer hundlinjen — så som editorn faktiskt ritar den — fri väg hela vägen? */
function verifyPath(g: ExerciseGraph, steps: number[]): boolean {
  const path = buildDogPath(sequenceObstacles(g, steps).map(toDogOb));
  const ranges = path.airRanges ?? [];
  if (ranges.length !== steps.length - 1) return false;
  const { w, h, clearM } = g.cfg;
  for (let r = 0; r < ranges.length; r++) {
    const a = steps[r];
    const b = steps[r + 1];
    for (let i = ranges[r].startIdx + 1; i < ranges[r].endIdx; i++) {
      const p = path.points[i];
      if (p.x < 0.25 || p.y < 0.25 || p.x > w - 0.25 || p.y > h - 0.25) return false;
      for (let k = 0; k < g.infos.length; k++) {
        if (k === a || k === b) continue;
        if (pointToSkeleton(p, g.infos[k].skel) < clearM - 0.05) return false;
      }
      for (const bl of g.blockers) if (pointToSkeleton(p, bl) < 0.15) return false;
    }
  }
  return true;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 1;
  let common = 0;
  for (const x of a) if (b.has(x)) common++;
  return common / (a.size + b.size - common);
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

export function generateExercises(opts: ExerciseGenOptions): GeneratedExerciseSet {
  const seed = Math.floor(opts.seed ?? Date.now()) >>> 0;
  const rng = mulberry32(seed);
  const rs = getRuleSet(opts.ruleSetId ?? getDefaultRuleSetIdForSport(opts.sport))
    ?? getRuleSet(getDefaultRuleSetIdForSport(opts.sport));
  const hoopers = opts.sport === "hoopers";
  const g = new ExerciseGraph(opts.obstacles, {
    sport: opts.sport,
    w: opts.arenaWidthM,
    h: opts.arenaHeightM,
    // Fritt avstånd från hindrens kant — hunden springer gärna nära ett
    // hinder, men aldrig över det.
    clearM: hoopers ? 0.7 : 0.5,
    // Träning: kortare avstånd än tävlingens 6 m är vanligt, men minst ett
    // galoppsprång mellan hindren.
    minPathM: hoopers ? 3.5 : 4.0,
    maxPathM: hoopers ? 11 : 11.5,
    contactAfterTunnelMinM: rs?.safetyRules.contactAfterTunnelMinM ?? 5,
  });
  const usableCount = g.infos.length;
  if (usableCount < MIN_EXERCISE_OBSTACLES) return { seed, exercises: [], usableCount };

  const levels = (opts.levels?.length ? opts.levels : EXERCISE_LEVELS.map((l) => l.key))
    .filter((l, i, arr) => arr.indexOf(l) === i);
  const params = new Map(levels.map((l) => [l, levelParams(l, usableCount)] as const));
  const existing = new Set((opts.existing ?? []).map((s) => s.join(">")));
  const avoid = new Set((opts.avoid ?? []).map((s) => s.join(">")));
  const pools = new Map<ExerciseLevel, Map<string, Candidate>>(levels.map((l) => [l, new Map()]));
  const budget = opts.budgetMs ?? 900;
  const deadline = now() + budget;

  // Turvis per nivå så att ett avbrutet skyddsnät drabbar alla nivåer lika.
  const ROUNDS = 140;
  for (let round = 0; round < ROUNDS; round++) {
    for (const level of levels) {
      const lp = params.get(level)!;
      const wlk = walk(g, level, lp, rng);
      if (!wlk) continue;
      const ids = wlk.steps.map((i) => g.infos[i].ob.id);
      const key = ids.join(">");
      const pool = pools.get(level)!;
      if (pool.has(key) || existing.has(key)) continue;
      const a = analyzeCourse(sequenceObstacles(g, wlk.steps));
      const pairs = new Set<string>();
      for (let i = 1; i < ids.length; i++) pairs.add(`${ids[i - 1]}>${ids[i]}`);
      const base = {
        ...wlk, key, pairs,
        lengthM: buildDogPath(sequenceObstacles(g, wlk.steps).map(toDogOb)).total,
        difficultyScore: a.difficultyScore,
        difficultyLabel: a.difficultyLabel,
        flowScore: a.flowScore,
        sharpTurns: a.sharpTurns,
        analysisCrossings: a.sideChanges,
      };
      pool.set(key, { ...base, fit: fitFor(level, base, lp) });
    }
    if (round >= 24 && now() > deadline) break;
  }

  const chosen: Array<{ level: ExerciseLevel; c: Candidate }> = [];
  for (const level of EXERCISE_LEVELS.map((l) => l.key)) {
    const pool = pools.get(level);
    if (!pool || pool.size === 0) continue;
    const ranked = [...pool.values()].map((c) => {
      let score = c.fit;
      if (avoid.has(c.key)) score -= 40;
      for (const prev of chosen) {
        if (prev.c.key === c.key) score -= 1000;
        if (prev.c.steps[0] === c.steps[0]) score -= 5;
        score -= 18 * jaccard(prev.c.pairs, c.pairs);
        // Nivåerna ska kännas stigande.
        if (c.difficultyScore <= prev.c.difficultyScore) score -= 20;
      }
      return { c, score };
    }).sort((x, y) => y.score - x.score);
    // Slumpa bland de bästa (inom några poäng) så att "Slumpa nya" ger nya
    // förslag även när uppställningen bara rymmer ett fåtal bra sekvenser.
    const verified = ranked.slice(0, 16).filter((r) => r.score > -900 && verifyPath(g, r.c.steps));
    if (verified.length === 0) continue;
    const best = verified[0].score;
    const pick = weightedPick(rng, verified.slice(0, 5)
      .filter((r) => r.score >= best - 10)
      .map((r) => ({ ...r, w: Math.exp((r.score - best) / 4) })));
    if (pick) chosen.push({ level, c: pick.c });
  }

  return {
    seed,
    usableCount,
    exercises: chosen.map(({ level, c }) => ({
      level,
      steps: c.steps.map((i) => g.infos[i].ob.id),
      lengthM: Math.round(c.lengthM * 10) / 10,
      difficultyScore: c.difficultyScore,
      difficultyLabel: c.difficultyLabel,
      flowScore: c.flowScore,
      sharpTurns: c.sharpTurns,
      sideSwitches: c.sideSwitches,
      crossings: Math.max(c.crossings, c.analysisCrossings),
      traps: c.traps,
      repeats: c.repeats,
    })),
  };
}
