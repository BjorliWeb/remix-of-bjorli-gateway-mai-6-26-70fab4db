-- A message is ready again 10 minutes after the last attempt. Checking every 10 minutes
-- missed that by a fraction of a second, so the next attempt came after 20 minutes.
select cron.schedule('retry-contact-alerts', '*/3 * * * *', 'select private.retry_contact_alerts()');
