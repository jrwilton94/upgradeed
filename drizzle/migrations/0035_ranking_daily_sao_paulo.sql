-- O agendador deste projeto usa GMT/UTC. 03:00 de São Paulo = 06:00 UTC.
-- As migrações pendentes 0027–0034 são aplicadas pelo migrador antes desta.
DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'module-ranking-daily',
      '0 6 * * *',
      'SELECT public.recompute_module_ranking(current_date)'
    );
  END IF;
END $cron$;
