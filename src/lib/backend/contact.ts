import { functionUrl } from './config';

export interface ContactForm {
  name: string;
  email: string;
  phone: string | null;
  message: string;
  turnstileToken: string;
}

/** Sends the contact form. 'robot-check' means the visitor has to confirm again. */
export async function sendContactForm(form: ContactForm): Promise<'sent' | 'robot-check' | 'failed'> {
  try {
    const res = await fetch(functionUrl('submit-contact'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) return 'sent';
    return (await res.json()).error === 'turnstile-failed' ? 'robot-check' : 'failed';
  } catch {
    return 'failed';
  }
}
