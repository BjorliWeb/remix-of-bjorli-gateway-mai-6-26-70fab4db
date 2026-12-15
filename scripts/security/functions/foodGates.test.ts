/**
 * The two outbound gates of the food editor, each tested on its own through the
 * real edge functions with a fake Supabase client. No network: global fetch is a
 * recording stub, so even the "production" case reaches only the simulated endpoint.
 * Run: npx vitest run --config scripts/security/functions/vitest.config.ts
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const PROD = 'https://bbcondnkfxkylfmlektf.supabase.co';
const env: Record<string, string | undefined> = {};
const calls = { fetch: [] as string[], invite: [] as string[], generateLink: [] as string[], roleUpserts: [] as string[] };

/** Chainable PostgREST stand-in: every query resolves to the table's canned answer. */
function table(name: string) {
  const answer = (): { data: unknown; error: null } => {
    if (name === 'user_roles') return { data: [{ role: 'admin', id: 'r1' }], error: null };
    if (name === 'food_publish_state') return { data: { status: 'publishing', pending_revision_id: REV, build_job_id: JOB }, error: null };
    if (name === 'site_rebuild_state') return { data: [{ id: true }], error: null };
    return { data: null, error: null };
  };
  const builder: Record<string, unknown> = {};
  let columns = '';
  for (const method of ['eq', 'in', 'or', 'update', 'delete', 'order']) builder[method] = () => builder;
  builder.select = (cols = '') => { columns = cols; return builder; };
  builder.upsert = (row: { user_id: string }) => { calls.roleUpserts.push(row.user_id); return builder; };
  builder.single = async () => answer();
  builder.maybeSingle = async () => ({ data: { pending: false, failed_attempts: 0 }, error: null });
  // hasFoodRole (select 'id') sees only roles granted during this test; the caller is an admin.
  builder.then = (resolve: (v: unknown) => unknown) => resolve(name === 'user_roles' && columns === 'id'
    ? { data: calls.roleUpserts.map((id) => ({ id })), error: null } : answer());
  return builder;
}
const REV = '11111111-1111-4111-8111-111111111111';
const JOB = '22222222-2222-4222-8222-222222222222';
const fakeUser = (email: string) => ({ id: '33333333-3333-4333-8333-333333333333', email, email_confirmed_at: null, invited_at: new Date().toISOString() });

(globalThis as Record<string, unknown>).__fakeClient = () => ({
  auth: {
    getClaims: async () => ({ data: { claims: { sub: '44444444-4444-4444-8444-444444444444' } }, error: null }),
    admin: {
      listUsers: async () => ({ data: { users: [] }, error: null }),
      inviteUserByEmail: async (email: string) => { calls.invite.push(email); return { data: { user: fakeUser(email) }, error: null }; },
      generateLink: async ({ email }: { email: string }) => { calls.generateLink.push(email); return { data: { user: fakeUser(email), properties: { action_link: 'secret' } }, error: null }; },
      mfa: { listFactors: async () => ({ data: { factors: [] }, error: null }) },
    },
  },
  rpc: async () => ({ data: true, error: null }),
  from: (name: string) => table(name),
});

const handlers: Array<(req: Request) => Promise<Response>> = [];
(globalThis as Record<string, unknown>).Deno = {
  serve: (h: (req: Request) => Promise<Response>) => { handlers.push(h); },
  env: { get: (key: string) => env[key] },
};
vi.stubGlobal('fetch', vi.fn(async (url: string) => { calls.fetch.push(String(url)); return new Response(null, { status: 204 }); }));
vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'error').mockImplementation(() => {});
await import('../../../supabase/functions/trigger-site-rebuild/index.ts');
await import('../../../supabase/functions/food-editor-access/index.ts');
const [rebuild, access] = handlers;

const post = (handler: (r: Request) => Promise<Response>, body: unknown) => handler(new Request('http://edge.local/fn', {
  method: 'POST', headers: { Authorization: 'Bearer test.jwt.value', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}));

const ENVIRONMENTS: Array<[string, string | undefined, boolean]> = [
  ['identified production project', PROD, true],
  ['isolated local draft', 'http://127.0.0.1:54321', false],
  ['another hosted project (remix/draft)', 'https://abcdefghijklmnopqrst.supabase.co', false],
  ['unidentifiable (missing SUPABASE_URL)', undefined, false],
];

beforeEach(() => {
  for (const key of Object.keys(calls) as Array<keyof typeof calls>) calls[key].length = 0;
  for (const key of Object.keys(env)) delete env[key];
  Object.assign(env, { SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
    CLOUDFLARE_DEPLOY_HOOK_URL: 'https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/simulated' });
});

describe('Cloudflare build gate (trigger-site-rebuild), tested alone', () => {
  it.each(ENVIRONMENTS)('%s', async (_label, url, live) => {
    env.SUPABASE_URL = url;
    const res = await post(rebuild, { reason: 'food_publish', revisionId: REV, buildJobId: JOB });
    const body = await res.json();
    expect(calls.invite).toEqual([]);
    expect(calls.generateLink).toEqual([]);
    if (live) {
      expect(body).toEqual({ status: 'triggered' });
      expect(calls.fetch).toEqual([env.CLOUDFLARE_DEPLOY_HOOK_URL]);
    } else {
      expect(body).toEqual({ status: 'simulated', pending: true });
      expect(calls.fetch).toEqual([]);
    }
  });
});

describe('invitation email gate (food-editor-access), tested alone', () => {
  it.each(ENVIRONMENTS)('%s', async (_label, url, live) => {
    env.SUPABASE_URL = url;
    const res = await post(access, { action: 'invite', email: 'Test.Redaktor@example.test' });
    const body = await res.json();
    expect(res.status).toBe(201);
    expect(calls.fetch).toEqual([]);
    if (live) {
      expect(body).toMatchObject({ outcome: 'invited', delivery: 'email' });
      expect(calls.invite).toEqual(['test.redaktor@example.test']);
      expect(calls.generateLink).toEqual([]);
    } else {
      expect(body).toMatchObject({ outcome: 'invited', delivery: 'simulated' });
      expect(calls.invite).toEqual([]);
      expect(calls.generateLink).toEqual(['test.redaktor@example.test']);
      expect(JSON.stringify(body)).not.toContain('secret');
    }
  });
});
