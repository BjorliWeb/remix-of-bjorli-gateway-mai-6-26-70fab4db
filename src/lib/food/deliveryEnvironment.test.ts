import { describe, expect, it } from 'vitest';
import { deliveryMode, PRODUCTION_SUPABASE_HOST } from '../../../supabase/functions/_shared/deliveryEnvironment';

describe('fail-closed delivery environment', () => {
  it('is live only for the identified production project over https', () => {
    expect(deliveryMode(`https://${PRODUCTION_SUPABASE_HOST}`)).toBe('live');
    expect(deliveryMode(`https://${PRODUCTION_SUPABASE_HOST}/`)).toBe('live');
  });
  it.each([
    undefined, null, '', 'not a url', 'http://127.0.0.1:54321', 'http://localhost:8001', 'http://kong:8000',
    `http://${PRODUCTION_SUPABASE_HOST}`, `https://${PRODUCTION_SUPABASE_HOST}:8443`,
    `https://${PRODUCTION_SUPABASE_HOST}.evil.example`, `https://x.${PRODUCTION_SUPABASE_HOST}`,
    'https://abcdefghijklmnopqrst.supabase.co', `https://user:pw@${PRODUCTION_SUPABASE_HOST}`,
  ])('simulates for %s', (value) => {
    expect(deliveryMode(value)).toBe('simulated');
  });
});
