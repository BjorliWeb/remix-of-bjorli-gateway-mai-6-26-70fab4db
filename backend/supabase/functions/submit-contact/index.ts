// Receives the contact form on bjorli.no. Public, protected by Cloudflare Turnstile.

import { handleSubmit } from '../_shared/contact.ts';
import { contactStore } from '../_shared/contactStore.ts';

declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void };

Deno.serve((req) =>
  handleSubmit(req, {
    store: contactStore(),
    turnstileSecret: Deno.env.get('TURNSTILE_SECRET_KEY')?.trim(),
    resendKey: Deno.env.get('RESEND_API_KEY')?.trim(),
    background: (work) => EdgeRuntime.waitUntil(work),
  }),
);
