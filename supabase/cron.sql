-- Asks Komorebi to look for new chapters every two hours. Run it in the SQL
-- editor after deploying, with the two values below replaced.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- To change a value later: Integrations > Vault.
select vault.create_secret('https://YOUR-PROJECT.vercel.app', 'komorebi_url');
select vault.create_secret('THE VALUE OF KOMOREBI_CRON_SECRET', 'komorebi_cron_secret');

select cron.schedule(
  'komorebi-new-chapters',
  '17 */2 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'komorebi_url') || '/api/cron/new-chapters',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'komorebi_cron_secret')
    ),
    timeout_milliseconds := 60000
  );
  $$
);
