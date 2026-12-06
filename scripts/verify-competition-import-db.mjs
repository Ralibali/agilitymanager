import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const source = "https://shoktavling.se/?page=kalender";
const agida = "https://agilitydata.se/taevlingar/";
let checks = 0;
const eq = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };
const fail = async (operation, expression) => { await assert.rejects(operation, expression); checks++; };
const value = async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0])[0];
const snapshot = (entries, sport = "hoopers", started = null) => value(
  "select public.apply_competition_snapshot($1,$2,coalesce($3::timestamptz,clock_timestamp()),'manual-verified')",
  [sport, JSON.stringify(entries), started],
);
const hoopers = (id, name = "Trettondagsracet", day = "2099-01-06") => ({
  competition_id: id, competition_name: name, date: day, location: "Västerhaninge",
  county: "Stockholms län", club_name: "SHoK", organizer: "Hund AB", type: "Officiell",
  classes: ["Startklass"], lopp_per_class: { Startklass: 4 }, price_per_lopp: "100kr",
  registration_opens: "2098-11-06", registration_closes: "2098-12-23", registration_status: "Öppen",
  contact_person: "", contact_email: "", judge: "Åsa", source_url: source,
});

try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA vault;
    CREATE TABLE vault.decrypted_secrets(name text,decrypted_secret text);
    CREATE TABLE public.competitions (
      id text PRIMARY KEY, part_key text, competition_name text, club_name text, location text,
      region text, indoor_outdoor text, date_start date, date_end date, last_registration_date date,
      classes_agility text[], classes_hopp text[], classes_other text[], judges text[],
      status text, status_code text, source_url text, raw_lopp text, sport text, fetched_at timestamptz DEFAULT now()
    );
    CREATE TABLE public.hoopers_competitions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), competition_id text UNIQUE NOT NULL,
      competition_name text, date date, location text, county text, club_name text, organizer text, type text,
      classes text[], lopp_per_class jsonb, price_per_lopp text, registration_opens date, registration_closes date,
      registration_status text, contact_person text, contact_email text, judge text, source_url text,
      extra_info text, fetched_at timestamptz NOT NULL DEFAULT now()
    );
    GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
    -- Match production's existing broad table grants and authenticated-only
    -- read policy. Row security must still deny all public writes.
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.hoopers_competitions TO anon,authenticated;
    ALTER TABLE public.hoopers_competitions ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Authenticated can view hoopers competitions"
      ON public.hoopers_competitions FOR SELECT TO authenticated USING (true);
  `);
  await db.exec(readFileSync(new URL("../supabase/migrations/20261206003000_restore_competition_import.sql", import.meta.url), "utf8"));

  for (const [id, name, url, day] of [
    ["hoopers_saved", "Trettondagsracet", source, "2099-01-06"],
    ["hoopers_duplicate", "Hooperstävling Trettondagsracet", source, "2099-01-06"],
    ["hoopers_stale", "evID", source, "2099-01-06"],
    ["hoopers_manual", "Manuell tävling", "https://club.example", "2099-01-06"],
    ["hoopers_outside", "Utanför källintervallet", source, "2099-12-01"],
  ]) await db.query(`INSERT INTO public.hoopers_competitions(competition_id,competition_name,date,location,source_url,fetched_at)
    VALUES ($1,$2,$3,'Västerhaninge',$4,now()-interval '1 day')`, [id, name, day, url]);
  const savedUuid = await value("select id from hoopers_competitions where competition_id='hoopers_saved'");
  const duplicateUuid = await value("select id from hoopers_competitions where competition_id='hoopers_duplicate'");
  const entry = { ...hoopers("hoopers_saved"), alias_ids: ["hoopers_duplicate"] };
  const result = await snapshot([entry]);
  eq(result.success, true);
  eq(result.count, 1);
  eq(await value("select count(*)::int from hoopers_competitions"), 5, "no row is deleted");
  eq(await value("select id from hoopers_competitions where competition_id='hoopers_saved'"), savedUuid);
  eq(await value("select id from hoopers_competitions where competition_id='hoopers_duplicate'"), duplicateUuid);
  eq((await db.query("select competition_id,source_active from hoopers_competitions order by competition_id")).rows,
    ["duplicate", "manual", "outside", "saved", "stale"].map(name => ({ competition_id: `hoopers_${name}`, source_active: ["manual", "outside", "saved"].includes(name) })));
  eq(await value("select competition_name from hoopers_competitions where competition_id='hoopers_duplicate'"), "Trettondagsracet", "saved duplicate has corrected fields");
  await snapshot([entry]);
  eq(await value("select count(*)::int from hoopers_competitions"), 5, "repeated snapshot is idempotent");
  await snapshot([entry, hoopers("hoopers_stale", "Återfunnen tävling")]);
  eq(await value("select source_active from hoopers_competitions where competition_id='hoopers_stale'"), true, "rediscovered source rows reactivate");

  const before = await value("select to_jsonb(h) from hoopers_competitions h where competition_id='hoopers_saved'");
  await fail(() => snapshot([]), /Empty/);
  await fail(() => snapshot([entry, { ...hoopers("hoopers_bad"), source_url: "https://untrusted.example" }]), /Invalid source/);
  await fail(() => snapshot([{ ...entry, competition_name: "Should roll back" }, { ...hoopers("hoopers_new"), alias_ids: ["hoopers_saved"] }]), /alias is also/);
  eq(await value("select to_jsonb(h) from hoopers_competitions h where competition_id='hoopers_saved'"), before, "failed later upsert rolls back prior writes");
  await fail(() => snapshot([entry, entry]), /Duplicate/);
  await fail(() => snapshot([{ ...entry, alias_ids: ["hoopers_manual"] }]), /different date or source/);
  await fail(() => snapshot([entry], "hoopers", new Date(Date.now() - 3_600_000).toISOString()), /Expired/);
  await fail(async () => snapshot([entry], "hoopers", await value("select clock_timestamp()-interval '1 minute'")), /newer snapshot/);

  await db.exec("update hoopers_competitions set fetched_at=clock_timestamp()+interval '10 seconds' where competition_id='hoopers_saved'");
  await fail(() => snapshot([entry]), /row changed after snapshot/);
  await db.exec("update hoopers_competitions set fetched_at=clock_timestamp()-interval '1 second' where competition_id='hoopers_saved'");
  await db.exec("update hoopers_competitions set fetched_at=clock_timestamp()+interval '10 seconds' where competition_id='hoopers_duplicate'");
  await fail(() => snapshot([entry]), /alias changed after snapshot/);
  await db.exec("update hoopers_competitions set fetched_at=clock_timestamp()-interval '1 second' where competition_id='hoopers_duplicate'");

  await db.query("select public.record_competition_import_failure('hoopers',clock_timestamp(),'source_unavailable')");
  eq(await value("select last_error from competition_import_status where source='hoopers'"), "source_unavailable");
  eq(await value("select last_success_at is not null from competition_import_status where source='hoopers'"), true);
  await db.query("select public.record_competition_import_failure('hoopers',clock_timestamp()-interval '1 minute','snapshot_rejected')");
  eq(await value("select last_error from competition_import_status where source='hoopers'"), "source_unavailable", "old failures cannot overwrite newer status");

  const many = Array.from({ length: 12 }, (_, i) => hoopers(`hoopers_guard_${i}`, `Tävling ${i}`, "2099-01-08"));
  await snapshot(many);
  await fail(() => snapshot([hoopers("hoopers_guard_0", "Tävling 0", "2099-01-08")]), /Unexpected drop/);
  eq(await value("select count(*)::int from hoopers_competitions where source_active and date='2099-01-08'"), 12, "large drop retains existing rows");

  const a = { id: "42", part_key: "43", competition_name: "Två dagar", club_name: "Klubb", location: "Linköping", date_start: "2099-01-05", date_end: "2099-01-06", classes_agility: ["Ag1"], classes_hopp: [], classes_other: [], judges: [], source_url: agida };
  await snapshot([a], "agility");
  await snapshot([a], "agility");
  eq(await value("select count(*)::int from competitions"), 1);
  eq(await value("select source_active from competitions where id='42'"), true);
  await fail(() => snapshot([{ ...a, date_end: "2099-01-04" }], "agility"), /Invalid Agida/);

  await db.query(`INSERT INTO public.hoopers_competitions(competition_id,competition_name,date,source_url,source_active)
    VALUES ('hoopers_past','Historisk tävling','2000-01-01',$1,false),
           ('hoopers_unknown_source','Okänd källa','2099-01-06',NULL,true)`, [source]);
  const beforePublicAccess = (await db.query("select * from hoopers_competitions order by competition_id")).rows;
  await db.exec("SET ROLE anon");
  eq(await value("select count(*)::int from hoopers_competitions"), 0,
    "reproduce the silent empty public calendar before the SHoK read policy");
  await db.exec("RESET ROLE");
  await db.exec(readFileSync(new URL("../supabase/migrations/20261206004000_public_shok_calendar.sql", import.meta.url), "utf8"));

  await db.exec("SET ROLE anon");
  eq(await value(`select competition_id from hoopers_competitions
    where competition_id='hoopers_saved' and source_active and date >= current_date`), "hoopers_saved",
    "anon can read upcoming official calendar entries");
  eq(await value(`select competition_id from hoopers_competitions
    where competition_id='hoopers_past' and date < current_date and not source_active`), "hoopers_past",
    "past official detail URLs remain readable");
  eq(await value(`select id from hoopers_competitions
    where competition_id='hoopers_duplicate' and not source_active`), duplicateUuid,
    "archived official aliases retain their public saved links");
  eq((await db.query(`select competition_id from hoopers_competitions
    where competition_id in ('hoopers_manual','hoopers_unknown_source')`)).rows, [],
    "foreign and missing source URLs never become publicly readable");
  await fail(() => db.query(`INSERT INTO hoopers_competitions(competition_id,source_url)
    VALUES ('hoopers_unauthorized',$1)`, [source]), /row-level security/);
  eq((await db.query(`UPDATE hoopers_competitions SET competition_name='Unauthorized'
    WHERE competition_id='hoopers_saved' RETURNING id`)).rows, [],
    "SELECT visibility does not grant UPDATE through RLS");
  eq((await db.query(`UPDATE hoopers_competitions SET source_url=$1
    WHERE competition_id='hoopers_manual' RETURNING id`, [source])).rows, [],
    "anon cannot promote another source into the public feed");
  eq((await db.query(`DELETE FROM hoopers_competitions
    WHERE competition_id='hoopers_duplicate' RETURNING id`)).rows, [],
    "SELECT visibility does not grant DELETE through RLS");
  await db.exec("RESET ROLE");
  eq((await db.query("select * from hoopers_competitions order by competition_id")).rows, beforePublicAccess,
    "public read policy and rejected writes preserve every row and field");
  await db.exec("SET ROLE authenticated");
  eq((await db.query(`select competition_id from hoopers_competitions
    where competition_id in ('hoopers_manual','hoopers_unknown_source') order by competition_id`)).rows,
    [{ competition_id: "hoopers_manual" }, { competition_id: "hoopers_unknown_source" }],
    "the existing authenticated read policy is unchanged");
  await db.exec("RESET ROLE");

  for (const role of ["anon", "authenticated"]) {
    await db.exec(`SET ROLE ${role}`);
    await fail(() => snapshot([a], "agility"), /permission denied/);
    await fail(() => db.query("select public.verify_competition_import_job('unauthorized')"), /permission denied/);
    await fail(() => db.query("select public.record_competition_import_failure('hoopers',clock_timestamp(),'source_unavailable')"), /permission denied/);
    await fail(() => db.query("update competition_import_status set last_count=0"), /permission denied/);
    eq(await value("select count(*)::int from competition_import_status"), 2);
    await db.exec("RESET ROLE");
  }
  await db.exec("SET ROLE service_role");
  eq((await snapshot([a], "agility")).success, true);
  await db.exec("RESET ROLE");
  console.log(`Competition import database: ${checks} checks passed (atomicity, preservation, aliases, counts, idempotency, freshness, public SHoK RLS, role grants).`);
} finally {
  await db.close();
}
