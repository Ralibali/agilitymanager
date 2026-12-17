// Read-only source check. This script never connects to or writes a database.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fetchCompetitionSnapshot } from "../supabase/functions/_shared/competition-fetch.ts";
import { reconcileHoopers } from "../supabase/functions/_shared/reconcile-hoopers.ts";

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index < 0 ? null : args[index + 1];
};
const output = option("--output-dir");
const existingFile = option("--existing-hoopers");
const existing = existingFile ? JSON.parse(await readFile(resolve(existingFile), "utf8")) : null;
const startedAt = new Date().toISOString();
const report = { snapshot_started_at: startedAt, sources: {} };
for (const source of ["agility", "hoopers"]) {
  const snapshot = await fetchCompetitionSnapshot(source);
  const entries = source === "hoopers" && existing ? reconcileHoopers(snapshot.entries, existing) : snapshot.entries;
  const dates = entries.map(row => row.date_start ?? row.date).sort();
  const summary = {
    count: entries.length, transport: snapshot.transport,
    coverage_start: dates[0], coverage_end: dates.at(-1),
  };
  if (source === "hoopers" && existing) {
    const oldIds = new Set(existing.map(row => row.competition_id));
    summary.reused_ids = entries.filter(row => oldIds.has(row.competition_id)).length;
    summary.new_events = entries.filter(row => !oldIds.has(row.competition_id))
      .map(row => ({ date: row.date, name: row.competition_name, location: row.location }));
    summary.duplicate_aliases = entries.flatMap(row => row.alias_ids).length;
  }
  report.sources[source] = summary;
  if (output) {
    await mkdir(resolve(output), { recursive: true });
    await writeFile(join(resolve(output), `${source}-snapshot.json`), JSON.stringify({
      import_source: source, entries, snapshot_started_at: startedAt, import_transport: "manual-verified",
    }, null, 2));
  }
}
if (output) await writeFile(join(resolve(output), "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
