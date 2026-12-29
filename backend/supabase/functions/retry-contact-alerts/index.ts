// Sends alerts that failed the first time. pg_cron calls this when a message is waiting.
//
// Safe without a key: it takes no input, reveals nothing, and only sends e-mails that
// should have been sent already. The database allows one attempt per message per 10 minutes.

import { deliverAlerts } from '../_shared/contact.ts';
import { contactStore } from '../_shared/contactStore.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('{"error":"method not allowed"}', { status: 405 });
  await deliverAlerts(contactStore(), Deno.env.get('RESEND_API_KEY')?.trim());
  return new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } });
});
