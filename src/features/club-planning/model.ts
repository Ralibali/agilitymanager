import { z } from 'zod';

const uuid = z.uuid();
const named = z.object({ id: uuid, name: z.string() });
export const clubsSchema = z.array(named.extend({ can_manage_resources: z.boolean() }));
export const resourceSchema = named.extend({
  kind: z.enum(['hall', 'outdoor']), zones: z.union([z.literal(1), z.literal(2), z.literal(4)]), revision: z.number().int().positive(),
});
export const sessionSchema = z.object({
  id: uuid, resource_id: uuid, day: z.iso.date(), start_min: z.number().int(), end_min: z.number().int(),
  area_mask: z.number().int(), title: z.string(), note: z.string(), group_id: uuid.nullable(),
  saved_course_id: uuid.nullable(), revision: z.number().int().positive(), can_edit: z.boolean(),
  group_name: z.string().nullable(), course_name: z.string().nullable(),
});
export const weekSchema = z.object({
  week: z.iso.date(), can_manage_resources: z.boolean(), resources: z.array(resourceSchema),
  sessions: z.array(sessionSchema), groups: z.array(named), courses: z.array(named),
});
export type Club = z.infer<typeof clubsSchema>[number];
export type Resource = z.infer<typeof resourceSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Week = z.infer<typeof weekSchema>;
export type SessionDraft = Pick<Session, 'resource_id' | 'day' | 'start_min' | 'end_min' | 'area_mask' | 'title' | 'note' | 'group_id' | 'saved_course_id'>;
export type ResourceDraft = Pick<Resource, 'name' | 'kind' | 'zones'>;

// Port of Aurora Plan's half-open interval and intersecting-area rule. Scope is
// explicit here: one actual club resource and calendar date, not a football team.
export function conflicts(a: Pick<Session, 'id' | 'resource_id' | 'day' | 'start_min' | 'end_min' | 'area_mask'>, b: typeof a): boolean {
  return a.id !== b.id && a.resource_id === b.resource_id && a.day === b.day &&
    (a.area_mask & b.area_mask) !== 0 && a.start_min < b.end_min && a.end_min > b.start_min;
}
export function formatTime(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}
export function parseTime(time: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return NaN;
  const h = Number(match[1]), m = Number(match[2]);
  return h <= 24 && m < 60 && (h < 24 || m === 0) ? h * 60 + m : NaN;
}
// Calendar-only arithmetic avoids daylight-saving and browser-timezone drift.
export function addDays(day: string, count: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}
export function stockholmToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(k => parts.find(p => p.type === k)?.value).join('-');
}
export function mondayOf(day: string): string {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, -(weekday + 6) % 7);
}
export function dayLabel(day: string): string {
  return new Intl.DateTimeFormat('sv-SE', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
}
export function areaLabel(mask: number, zones: number): string {
  return mask === (1 << zones) - 1 ? 'Hela ytan' : `Del ${Array.from({ length: zones }, (_, i) => mask & (1 << i) ? String(i + 1) : null).filter(Boolean).join(' + ')}`;
}
export function draftError(draft: SessionDraft, resource?: Resource): string | null {
  if (!resource || resource.id !== draft.resource_id) return 'Välj en hall eller plan.';
  if (!draft.title.trim() || draft.title.trim().length > 120) return 'Ge passet en rubrik på högst 120 tecken.';
  if (!z.iso.date().safeParse(draft.day).success || draft.day < '2000-01-01' || draft.day > '2100-12-31') return 'Välj ett giltigt datum.';
  if (![draft.start_min, draft.end_min].every(n => Number.isInteger(n) && n % 5 === 0) || draft.start_min < 0 || draft.end_min > 1440 || draft.start_min >= draft.end_min || draft.end_min - draft.start_min > 720) return 'Välj start och slut samma dag, i femminuterssteg. Ett pass får vara högst 12 timmar.';
  if (!Number.isInteger(draft.area_mask) || draft.area_mask < 1 || draft.area_mask > (1 << resource.zones) - 1) return 'Välj minst en del av ytan.';
  if (draft.note.length > 1000) return 'Anteckningen får ha högst 1 000 tecken.';
  return null;
}
