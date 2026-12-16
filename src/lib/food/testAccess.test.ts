import { describe, expect, it } from 'vitest';
import { createFoodTestAccessToken, verifyFoodTestAccessToken } from '../../../supabase/functions/_shared/foodTestAccess';

/**
 * Changes one character inside a base64url segment of the token. A middle
 * character carries six full data bits, so the decoded bytes always change.
 * (The last character of a 32-byte signature carries only four, so swapping it
 * left the signature unchanged about 1 in 16 runs.)
 */
const tamper = (token: string, part: 0 | 1): string => {
  const parts = token.split('.');
  const segment = parts[part];
  const index = Math.floor(segment.length / 2);
  const replacement = segment[index] === 'A' ? 'B' : 'A';
  parts[part] = `${segment.slice(0, index)}${replacement}${segment.slice(index + 1)}`;
  return parts.join('.');
};

describe('single-use food test access link', () => {
  it('round-trips a signed short-lived token and rejects tampering and wrong keys', async () => {
    const token = await createFoodTestAccessToken('synthetic-test-key', '20000000-0000-4000-8000-000000000002');
    expect(await verifyFoodTestAccessToken('synthetic-test-key', token)).toMatchObject({ sub: '20000000-0000-4000-8000-000000000002' });
    expect(await verifyFoodTestAccessToken('wrong-key', token)).toBeNull();
    expect(await verifyFoodTestAccessToken('synthetic-test-key', tamper(token, 1))).toBeNull();
    expect(await verifyFoodTestAccessToken('synthetic-test-key', tamper(token, 0))).toBeNull();
  });

  it('rejects an expired token', async () => {
    const token = await createFoodTestAccessToken('synthetic-test-key', '20000000-0000-4000-8000-000000000002', -1);
    expect(await verifyFoodTestAccessToken('synthetic-test-key', token)).toBeNull();
  });
});
