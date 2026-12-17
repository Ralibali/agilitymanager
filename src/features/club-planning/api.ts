import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { supabase, isSupabaseConfigured } from '@/integrations/supabase/client';
import { parseCourseJson } from '@/features/course-planner-v2/importJson';
import { clubsSchema, weekSchema } from './model';
import type { ResourceDraft, SessionDraft } from './model';

// Narrow RPC boundary keeps this additive feature independent of the pending
// generated-type/cloud-storage PR. Every response is validated before rendering.
const rpcClient = supabase as SupabaseClient;
export class PlanningError extends Error {
  code: string;
  constructor(message: string, code: string) { super(message); this.code = code; }
}
async function rpc(name: string, args: Record<string, unknown> = {}) {
  if (!isSupabaseConfigured) throw new PlanningError('Klubbplaneringen är inte tillgänglig just nu.', 'UNAVAILABLE');
  const { data, error } = await rpcClient.rpc(name, args);
  if (error) {
    if (['PGRST202', '42883', '42P01'].includes(error.code)) throw new PlanningError('Klubbplaneringen är inte öppnad på servern ännu. Försök igen senare.', 'UNAVAILABLE');
    if (error.code === '23P01') throw new PlanningError('Tiden blev upptagen på samma yta. Hämta veckan igen och välj en ledig tid.', error.code);
    if (error.code === '40001') throw new PlanningError('Uppgifterna har ändrats av någon annan. Hämta veckan igen och öppna passet eller ytan på nytt innan du sparar.', error.code);
    if (error.code === '42501') throw new PlanningError('Du har inte längre tillgång till åtgärden. Kontrollera ditt klubbmedlemskap och logga in igen vid behov.', error.code);
    if (error.code === '22023') throw new PlanningError(error.message, error.code);
    throw new PlanningError('Det gick inte att spara eller hämta uppgifterna. Kontrollera anslutningen och försök igen.', error.code);
  }
  return data as unknown;
}
export const planningApi = {
  async exportOwn() {
    const rows: unknown[] = [];
    let after: string | null = null;
    for (;;) {
      const page = z.array(z.object({ id: z.uuid() }).passthrough()).parse(await rpc('club_planning_export', { p_after: after }));
      rows.push(...page);
      if (page.length < 200) return rows;
      after = page[page.length - 1].id;
    }
  },
  async clubs() { return clubsSchema.parse(await rpc('club_planning_clubs')); },
  async week(club: string, monday: string) { return weekSchema.parse(await rpc('club_planning_week', { p_club: club, p_monday: monday })); },
  async command(club: string, action: 'create_resource' | 'update_resource' | 'delete_resource' | 'create_session' | 'update_session' | 'delete_session', id: string, revision: number | null, data: ResourceDraft | SessionDraft | Record<string, never> = {}) {
    return z.object({ id: z.uuid(), revision: z.number().int().optional(), deleted: z.boolean().optional() }).parse(await rpc('club_planning_command', { p_club: club, p_action: action, p_id: id, p_revision: revision, p_data: data }));
  },
  async course(club: string, course: string) {
    const result = z.object({ id: z.uuid(), name: z.string(), course_data: z.unknown() }).parse(await rpc('club_planning_course', { p_club: club, p_course: course }));
    return courseCopy(result.course_data);
  },
};
export function messageOf(error: unknown): string {
  return error instanceof PlanningError ? error.message : 'Uppgifterna kunde inte hämtas. Försök igen. Inga exempeluppgifter visas.';
}
// Reuse the planner's validated import contract. Private ids are never passed
// as public /bana or ?delad identifiers. The resulting link opens a local copy.
export function courseCopy(raw: unknown) {
  const parsed = parseCourseJson(JSON.stringify(raw));
  if (!parsed.ok) throw new PlanningError(`Banan kunde inte öppnas: ${parsed.error}`, 'COURSE');
  const json = JSON.stringify({ version: 2, ...parsed.course });
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { href: encoded.length <= 60_000 ? `/banplanerare?bana=${encoded}` : null, json, warnings: parsed.warnings };
}
