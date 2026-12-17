-- Keep old IDs and rows: favourites and published detail URLs must remain valid.
ALTER TABLE public.competitions ADD COLUMN IF NOT EXISTS source_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.hoopers_competitions ADD COLUMN IF NOT EXISTS source_active boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.competition_import_status (
  source text PRIMARY KEY CHECK (source IN ('agility', 'hoopers')),
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_success_at timestamptz,
  last_count integer,
  archived_count integer NOT NULL DEFAULT 0,
  transport text,
  last_error text
);
ALTER TABLE public.competition_import_status ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.competition_import_status FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.competition_import_status TO anon, authenticated;
GRANT ALL ON public.competition_import_status TO service_role;
CREATE POLICY "Read public competition import status" ON public.competition_import_status
  FOR SELECT TO anon, authenticated USING (true);

-- The RPC is one transaction. Validation, upserts and soft archival either all
-- succeed or all roll back. Only a trusted importer can call it.
CREATE OR REPLACE FUNCTION public.apply_competition_snapshot(
  import_source text, entries jsonb, snapshot_started_at timestamptz, import_transport text DEFAULT 'direct'
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  payload jsonb;
  a public.competitions%ROWTYPE;
  h public.hoopers_competitions%ROWTYPE;
  item_count integer;
  existing_count integer;
  previous_count integer;
  archived integer := 0;
  alias_archived integer := 0;
  alias_active_count integer := 0;
  first_date date;
  last_date date;
  official_url text;
  seen_ids text[] := ARRAY[]::text[];
  alias_ids text[];
  seen_alias_ids text[] := ARRAY[]::text[];
  old_id text;
  applied_at timestamptz := clock_timestamp();
  previous_attempt timestamptz;
  affected integer;
BEGIN
  IF import_source NOT IN ('agility', 'hoopers') OR import_source IS NULL THEN
    RAISE EXCEPTION 'Unknown competition source';
  END IF;
  IF import_transport NOT IN ('direct', 'firecrawl', 'manual-verified') OR import_transport IS NULL THEN
    RAISE EXCEPTION 'Unknown import transport';
  END IF;
  IF jsonb_typeof(entries) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Snapshot must be an array'; END IF;
  item_count := jsonb_array_length(entries);
  IF item_count < 1 OR item_count > 5000 THEN RAISE EXCEPTION 'Empty or oversized snapshot'; END IF;
  IF snapshot_started_at IS NULL OR snapshot_started_at < applied_at - interval '30 minutes'
    OR snapshot_started_at > applied_at + interval '1 minute' THEN RAISE EXCEPTION 'Expired snapshot'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('competition-import-' || import_source));
  SELECT last_attempt_at, last_count INTO previous_attempt, previous_count
    FROM public.competition_import_status WHERE source = import_source;
  IF previous_attempt > snapshot_started_at THEN RAISE EXCEPTION 'A newer snapshot has already started'; END IF;
  official_url := CASE import_source WHEN 'agility' THEN 'https://agilitydata.se/taevlingar/' ELSE 'https://shoktavling.se/?page=kalender' END;

  FOR payload IN SELECT value FROM jsonb_array_elements(entries) LOOP
    IF jsonb_typeof(payload) IS DISTINCT FROM 'object' OR payload->>'source_url' IS DISTINCT FROM official_url
      OR coalesce(length(trim(payload->>'competition_name')), 0) = 0
      OR coalesce(length(trim(payload->>'location')), 0) = 0 THEN
      RAISE EXCEPTION 'Invalid source row';
    END IF;
    IF import_source = 'agility' THEN
      SELECT * INTO a FROM jsonb_populate_record(NULL::public.competitions, payload);
      IF a.id IS NULL OR a.id !~ '^[1-9][0-9]*$' OR a.date_start IS NULL OR a.date_end IS NULL
        OR a.date_end < a.date_start THEN RAISE EXCEPTION 'Invalid Agida identity or date'; END IF;
      old_id := a.id;
      first_date := least(first_date, a.date_start);
      last_date := greatest(last_date, a.date_end);
      IF EXISTS (SELECT FROM public.competitions WHERE id = a.id AND source_url IS DISTINCT FROM official_url) THEN
        RAISE EXCEPTION 'Agida identity belongs to another source';
      END IF;
    ELSE
      SELECT * INTO h FROM jsonb_populate_record(NULL::public.hoopers_competitions, payload);
      IF h.competition_id IS NULL OR h.competition_id NOT LIKE 'hoopers\_%' ESCAPE '\' OR h.date IS NULL THEN
        RAISE EXCEPTION 'Invalid SHoK identity or date';
      END IF;
      old_id := h.competition_id;
      first_date := least(first_date, h.date);
      last_date := greatest(last_date, h.date);
      IF EXISTS (SELECT FROM public.hoopers_competitions WHERE competition_id = h.competition_id
        AND source_url IS DISTINCT FROM official_url) THEN RAISE EXCEPTION 'SHoK identity belongs to another source'; END IF;
    END IF;
    IF old_id = ANY(seen_ids) THEN RAISE EXCEPTION 'Duplicate competition identity'; END IF;
    seen_ids := array_append(seen_ids, old_id);
  END LOOP;

  -- The complete calendar normally changes gradually. A large drop needs review;
  -- it must not make an outage look like a successful import of an empty calendar.
  IF import_source = 'agility' THEN
    SELECT count(*) INTO existing_count FROM public.competitions
      WHERE source_url = official_url AND source_active AND coalesce(date_end, date_start) >= (applied_at AT TIME ZONE 'Europe/Stockholm')::date;
  ELSE
    SELECT count(*) INTO existing_count FROM public.hoopers_competitions
      WHERE source_url = official_url AND source_active AND date >= (applied_at AT TIME ZONE 'Europe/Stockholm')::date;
  END IF;
  IF greatest(coalesce(previous_count, 0), existing_count) >= 10
    AND item_count < greatest(coalesce(previous_count, 0), existing_count) * 0.6 THEN
    RAISE EXCEPTION 'Unexpected drop in source count; snapshot requires review';
  END IF;

  FOR payload IN SELECT value FROM jsonb_array_elements(entries) LOOP
    IF import_source = 'agility' THEN
      SELECT * INTO a FROM jsonb_populate_record(NULL::public.competitions, payload);
      INSERT INTO public.competitions (
        id, part_key, competition_name, club_name, location, indoor_outdoor, date_start, date_end,
        last_registration_date, classes_agility, classes_hopp, classes_other, judges,
        status, status_code, source_url, raw_lopp, sport, fetched_at, source_active
      ) VALUES (
        a.id, a.part_key, a.competition_name, a.club_name, a.location, a.indoor_outdoor, a.date_start, a.date_end,
        a.last_registration_date, a.classes_agility, a.classes_hopp, a.classes_other, a.judges,
        a.status, a.status_code, official_url, a.raw_lopp, 'agility', applied_at, true
      ) ON CONFLICT (id) DO UPDATE SET
        part_key = EXCLUDED.part_key, competition_name = EXCLUDED.competition_name,
        club_name = EXCLUDED.club_name, location = EXCLUDED.location, indoor_outdoor = EXCLUDED.indoor_outdoor,
        date_start = EXCLUDED.date_start, date_end = EXCLUDED.date_end, last_registration_date = EXCLUDED.last_registration_date,
        classes_agility = EXCLUDED.classes_agility, classes_hopp = EXCLUDED.classes_hopp, classes_other = EXCLUDED.classes_other,
        judges = EXCLUDED.judges, status = EXCLUDED.status, status_code = EXCLUDED.status_code,
        source_url = EXCLUDED.source_url, raw_lopp = EXCLUDED.raw_lopp, sport = EXCLUDED.sport,
        fetched_at = applied_at, source_active = true
      WHERE public.competitions.source_url = EXCLUDED.source_url
        AND (public.competitions.fetched_at IS NULL OR public.competitions.fetched_at <= snapshot_started_at);
      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected <> 1 THEN RAISE EXCEPTION 'Agida row changed after snapshot started'; END IF;
    ELSE
      SELECT * INTO h FROM jsonb_populate_record(NULL::public.hoopers_competitions, payload);
      SELECT coalesce(array_agg(value), ARRAY[]::text[]) INTO alias_ids
        FROM jsonb_array_elements_text(coalesce(payload->'alias_ids', '[]'::jsonb));
      IF alias_ids && seen_ids THEN RAISE EXCEPTION 'An alias is also a current competition'; END IF;
      IF alias_ids && seen_alias_ids THEN RAISE EXCEPTION 'An alias belongs to multiple competitions'; END IF;
      seen_alias_ids := seen_alias_ids || alias_ids;
      IF EXISTS (SELECT FROM public.hoopers_competitions WHERE competition_id = ANY(alias_ids)
        AND (source_url IS DISTINCT FROM official_url OR date IS DISTINCT FROM h.date)) THEN
        RAISE EXCEPTION 'Alias has a different date or source';
      END IF;
      INSERT INTO public.hoopers_competitions (
        competition_id, competition_name, date, location, county, club_name, organizer, type,
        classes, lopp_per_class, price_per_lopp, registration_opens, registration_closes,
        registration_status, contact_person, contact_email, judge, source_url, fetched_at, source_active
      ) VALUES (
        h.competition_id, h.competition_name, h.date, h.location, h.county, h.club_name, h.organizer, h.type,
        h.classes, h.lopp_per_class, h.price_per_lopp, h.registration_opens, h.registration_closes,
        h.registration_status, h.contact_person, h.contact_email, h.judge, official_url, applied_at, true
      ) ON CONFLICT (competition_id) DO UPDATE SET
        competition_name = EXCLUDED.competition_name, date = EXCLUDED.date, location = EXCLUDED.location,
        county = EXCLUDED.county, club_name = EXCLUDED.club_name, organizer = EXCLUDED.organizer,
        type = EXCLUDED.type, classes = EXCLUDED.classes, lopp_per_class = EXCLUDED.lopp_per_class,
        price_per_lopp = EXCLUDED.price_per_lopp, registration_opens = EXCLUDED.registration_opens,
        registration_closes = EXCLUDED.registration_closes, registration_status = EXCLUDED.registration_status,
        contact_person = EXCLUDED.contact_person, contact_email = EXCLUDED.contact_email, judge = EXCLUDED.judge,
        source_url = EXCLUDED.source_url, fetched_at = applied_at, source_active = true
      WHERE public.hoopers_competitions.source_url = EXCLUDED.source_url
        AND public.hoopers_competitions.fetched_at <= snapshot_started_at;
      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected <> 1 THEN RAISE EXCEPTION 'SHoK row changed after snapshot started'; END IF;
      -- A confidently matched old duplicate still serves its saved URL/favourite,
      -- with corrected fields. Its UUID and competition_id never change.
      SELECT count(*) INTO alias_active_count FROM public.hoopers_competitions
        WHERE competition_id = ANY(alias_ids) AND source_url = official_url AND date = h.date AND source_active;
      alias_archived := alias_archived + alias_active_count;
      UPDATE public.hoopers_competitions SET
        competition_name = h.competition_name, location = h.location, county = h.county,
        club_name = h.club_name, organizer = h.organizer, type = h.type, classes = h.classes,
        lopp_per_class = h.lopp_per_class, price_per_lopp = h.price_per_lopp,
        registration_opens = h.registration_opens, registration_closes = h.registration_closes,
        registration_status = h.registration_status, contact_person = h.contact_person,
        contact_email = h.contact_email, judge = h.judge, fetched_at = applied_at, source_active = false
      WHERE competition_id = ANY(alias_ids) AND source_url = official_url AND date = h.date
        AND fetched_at <= snapshot_started_at;
      GET DIAGNOSTICS affected = ROW_COUNT;
      IF affected <> cardinality(alias_ids) THEN RAISE EXCEPTION 'SHoK alias changed after snapshot started'; END IF;
    END IF;
  END LOOP;

  -- Only official-source rows inside this verified snapshot's date coverage are
  -- archived. Other sources, older history and dates outside it are untouched.
  IF import_source = 'agility' THEN
    UPDATE public.competitions SET source_active = false
      WHERE source_url = official_url AND source_active AND date_start >= first_date AND date_start <= last_date
        AND NOT (id = ANY(seen_ids)) AND (fetched_at IS NULL OR fetched_at <= snapshot_started_at);
  ELSE
    UPDATE public.hoopers_competitions SET source_active = false
      WHERE source_url = official_url AND source_active AND date >= first_date AND date <= last_date
        AND NOT (competition_id = ANY(seen_ids)) AND fetched_at <= snapshot_started_at;
  END IF;
  GET DIAGNOSTICS archived = ROW_COUNT;
  archived := archived + alias_archived;
  INSERT INTO public.competition_import_status(source, last_attempt_at, last_success_at, last_count, archived_count, transport, last_error)
    VALUES (import_source, snapshot_started_at, applied_at, item_count, archived, import_transport, NULL)
    ON CONFLICT (source) DO UPDATE SET last_attempt_at = EXCLUDED.last_attempt_at,
      last_success_at = EXCLUDED.last_success_at, last_count = EXCLUDED.last_count,
      archived_count = EXCLUDED.archived_count, transport = EXCLUDED.transport, last_error = NULL;
  RETURN jsonb_build_object('success', true, 'source', import_source, 'count', item_count, 'archived', archived,
    'coverage_start', first_date, 'coverage_end', last_date, 'updated_at', applied_at);
END;
$function$;
REVOKE ALL ON FUNCTION public.apply_competition_snapshot(text, jsonb, timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_competition_snapshot(text, jsonb, timestamptz, text) TO service_role;

CREATE OR REPLACE FUNCTION public.record_competition_import_failure(import_source text, attempted_at timestamptz, error_code text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('competition-import-' || import_source));
  INSERT INTO public.competition_import_status(source, last_attempt_at, last_error)
    SELECT import_source, attempted_at, error_code
    WHERE import_source IN ('agility', 'hoopers') AND attempted_at IS NOT NULL
      AND attempted_at BETWEEN clock_timestamp() - interval '30 minutes' AND clock_timestamp() + interval '1 minute'
      AND error_code IN ('source_unavailable', 'snapshot_rejected', 'configuration_error')
    ON CONFLICT (source) DO UPDATE SET last_attempt_at = EXCLUDED.last_attempt_at, last_error = EXCLUDED.last_error
      WHERE public.competition_import_status.last_attempt_at <= EXCLUDED.last_attempt_at;
END;
$function$;
REVOKE ALL ON FUNCTION public.record_competition_import_failure(text, timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_competition_import_failure(text, timestamptz, text) TO service_role;

-- Deploy the functions before switching cron to this scoped capability. Existing
-- cron commands remain untouched by the schema migration.
CREATE OR REPLACE FUNCTION public.verify_competition_import_job(candidate text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT EXISTS (SELECT FROM vault.decrypted_secrets
    WHERE name = 'competition_import_scheduler' AND decrypted_secret = candidate AND length(candidate) BETWEEN 32 AND 128);
$function$;
REVOKE ALL ON FUNCTION public.verify_competition_import_job(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_competition_import_job(text) TO service_role;
