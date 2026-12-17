-- Run only AFTER the schema migration and both restored Edge Functions deploy.
-- Uses a dedicated capability, never an anon key or a copied service-role key.
DO $setup$
DECLARE item record;
BEGIN
  IF NOT EXISTS (SELECT FROM vault.secrets WHERE name = 'competition_import_scheduler') THEN
    PERFORM vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text,
      'competition_import_scheduler', 'Scheduled Agida and SHoK imports');
  END IF;
  FOR item IN SELECT * FROM (VALUES
    ('scrape-competitions-daily', '0 5 * * *', 'scrape-competitions'),
    ('scrape-hoopers-competitions-daily', '30 5 * * *', 'scrape-hoopers-competitions')
  ) AS jobs(job_name, cron_schedule, function_name) LOOP
    PERFORM cron.schedule(item.job_name, item.cron_schedule, format($command$
      SELECT net.http_post(
        url := %L,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-import-job-token',
          (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'competition_import_scheduler')),
        body := '{}'::jsonb,
        timeout_milliseconds := 90000
      );
    $command$, 'https://rcubbmnosawdtaupixnm.supabase.co/functions/v1/' || item.function_name));
  END LOOP;
END;
$setup$;
