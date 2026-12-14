import { describe, expect, it } from 'vitest';
import { createFoodTestAccessToken, verifyFoodTestAccessToken } from '../../../supabase/functions/_shared/foodTestAccess';

describe('single-use food test access link', () => {
  it('round-trips a signed short-lived token and rejects tampering and wrong keys', async () => {
    const token = await createFoodTestAccessToken('synthetic-test-key', '20000000-0000-4000-8000-000000000002');
    expect(await verifyFoodTestAccessToken('synthetic-test-key', token)).toMatchObject({ sub: '20000000-0000-4000-8000-000000000002' });
    expect(await verifyFoodTestAccessToken('wrong-key', token)).toBeNull();
    expect(await verifyFoodTestAccessToken('synthetic-test-key', `${token.slice(0, -1)}x`)).toBeNull();
  });

  it('rejects an expired token', async () => {
    const token = await createFoodTestAccessToken('synthetic-test-key', '20000000-0000-4000-8000-000000000002', -1);
    expect(await verifyFoodTestAccessToken('synthetic-test-key', token)).toBeNull();
  });
});
