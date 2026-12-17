import { createClient } from "npm:@supabase/supabase-js@2.109.0";
import { fetchCompetitionSnapshot, type CompetitionSource } from "./competition-fetch.ts";
import { CompetitionSourceError, SHOK_URL, type HoopersImport } from "./competition-parsers.ts";
import { reconcileHoopers, type ExistingHoopersIdentity } from "./reconcile-hoopers.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});

async function equalSecret(candidate: string, expected: string): Promise<boolean> {
  if (!candidate || !expected || candidate.length > 4096) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([candidate, expected].map(value => crypto.subtle.digest("SHA-256", encoder.encode(value))));
  const left = new Uint8Array(a), right = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}

export function competitionImportHandler(source: CompetitionSource) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ success: false, error: "Importer is not configured" }, 503);
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const jobToken = request.headers.get("x-import-job-token");
    let allowed = false;
    if (jobToken && jobToken.length >= 32 && jobToken.length <= 128) {
      const { data, error } = await db.rpc("verify_competition_import_job", { candidate: jobToken });
      if (error) return json({ success: false, error: "Job authentication unavailable" }, 503);
      allowed = data === true;
    }
    // Keep the existing cron's server credential working during the staged
    // rollout. Browser/anon keys are never accepted as scheduler credentials.
    if (!allowed) allowed = await equalSecret(request.headers.get("x-internal-secret") ?? "", serviceKey);
    if (!allowed) {
      const bearer = request.headers.get("Authorization")?.match(/^Bearer (.+)$/)?.[1];
      if (bearer) {
        const { data, error } = await db.auth.getUser(bearer);
        if (!error && data.user) {
          const role = await db.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
          allowed = !role.error && role.data === true;
        }
      }
    }
    if (!allowed) return json({ success: false, error: "Forbidden" }, 403);

    const startedAt = new Date().toISOString();
    let errorCode = "source_unavailable";
    try {
      const snapshot = await fetchCompetitionSnapshot(source, { firecrawlKey: Deno.env.get("FIRECRAWL_API_KEY") });
      errorCode = "snapshot_rejected";
      let entries = snapshot.entries;
      if (source === "hoopers") {
        const existing: ExistingHoopersIdentity[] = [];
        for (;;) {
          const { data, error, count } = await db.from("hoopers_competitions")
            .select("competition_id,competition_name,date,location,organizer,source_url,source_active", { count: "exact" })
            .eq("source_url", SHOK_URL).order("competition_id")
            .range(existing.length, existing.length + 499);
          if (error) throw new Error("Could not load the current SHoK identities");
          if (!data || (!data.length && count != null && existing.length < count)) throw new Error("Incomplete SHoK identity list");
          existing.push(...data);
          if (!data.length || (count != null && existing.length >= count)) break;
        }
        entries = reconcileHoopers(entries as HoopersImport[], existing);
      }
      const { data, error } = await db.rpc("apply_competition_snapshot", {
        import_source: source, entries, snapshot_started_at: startedAt, import_transport: snapshot.transport,
      });
      if (error) throw new Error(`Snapshot rejected: ${error.message}`);
      if (data?.success !== true) throw new Error("Snapshot did not confirm success");
      console.info("Competition import complete", { source, count: data.count, archived: data.archived, transport: snapshot.transport });
      return json({ ...data, transport: snapshot.transport });
    } catch (error) {
      console.error("Competition import failed", { source, error: error instanceof Error ? error.message : "Unknown error" });
      await db.rpc("record_competition_import_failure", { import_source: source, attempted_at: startedAt, error_code: errorCode });
      return json({ success: false, source, error: error instanceof CompetitionSourceError
        ? error.message : "Importen kunde inte slutföras. Befintliga tävlingar behålls.", code: errorCode }, 502);
    }
  };
}
