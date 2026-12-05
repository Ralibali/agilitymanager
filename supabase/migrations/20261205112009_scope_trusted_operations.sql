-- The scheduled request reads its capability at execution time. No secret is stored in the job command.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'competition_push_scheduler') THEN
    PERFORM vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text,
      'competition_push_scheduler', 'Daily competition reminder job');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.verify_competition_push_job(candidate text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT FROM vault.decrypted_secrets
    WHERE name = 'competition_push_scheduler' AND decrypted_secret = candidate
  );
$$;
REVOKE ALL ON FUNCTION public.verify_competition_push_job(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_competition_push_job(text) TO service_role;

DO $migration$
DECLARE current_job bigint;
BEGIN
  SELECT jobid INTO STRICT current_job FROM cron.job WHERE jobname = 'send-competition-push-daily';
  PERFORM cron.alter_job(current_job, command := $job$
    SELECT net.http_post(
      url := 'https://rcubbmnosawdtaupixnm.supabase.co/functions/v1/send-competition-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-job-token',
        (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'competition_push_scheduler')),
      body := '{}'::jsonb
    )
  $job$);
END $migration$;
