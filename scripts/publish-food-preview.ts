/** Isolated, explicit candidate build. Never calls a production deploy hook. */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { parseFoodSnapshot } from '../src/lib/food/content';
import type { FoodSnapshot } from '../src/lib/food/types';
import { LOCALES, LOCALE_PREFIX } from '../src/i18n/locales/types';
import { ROUTE_SLUGS } from '../src/i18n/routes';

const arg = (name: string) => process.argv[process.argv.indexOf(name) + 1];
const revisionId = arg('--revision');
const buildJobId = arg('--job');
const simulateFailure = process.argv.includes('--simulate-failure');
if (!revisionId || !buildJobId) throw new Error('revision and job are required');
const service = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const activePath = resolve(process.cwd(), 'src/generated/food-content.json');
const previousContent = readFileSync(activePath, 'utf8');
const work = resolve(process.cwd(), '.cache/food-builds', buildJobId);
const candidateDist = resolve(work, 'dist');
const candidateMedia = resolve(work, 'media');
const dist = resolve(process.cwd(), 'dist');
const publicMedia = resolve(process.cwd(), 'public/generated/food/revisions', revisionId);
let activated = false;
let mediaPublished = false;

const run = (command: string, args: string[], extraEnv: Record<string, string> = {}) => new Promise<void>((resolveRun, reject) => {
  console.log(`[food-publish] ${command} ${args.join(' ')}`);
  const child = spawn(command, args, { cwd: process.cwd(), env: {
    ...process.env,
    // Existing export/prerender helpers must use this draft's local backend,
    // never the viewer-authenticated preview hostname.
    VITE_SUPABASE_URL: process.env.SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
    ...extraEnv,
  }, stdio: ['ignore', 'inherit', 'inherit'] });
  child.once('close', (code) => code === 0 ? resolveRun() : reject(new Error(`${command} exited ${code}`)));
});

async function complete(success: boolean, error: string | null, hash: string | null) {
  const { data, error: completionError } = await service.rpc('complete_food_publish', {
    p_revision_id: revisionId, p_build_job_id: buildJobId, p_success: success,
    p_content_sha256: hash, p_error: error,
  });
  if (completionError || data !== true) throw new Error(completionError?.message ?? 'candidate activation was not accepted');
}

function verifyHtml(content: FoodSnapshot) {
  for (const locale of LOCALES) {
    for (const route of ['mat-og-drikke', 'apningstider'] as const) {
      const prefix = LOCALE_PREFIX[locale];
      const slug = ROUTE_SLUGS[route][locale];
      const file = resolve(candidateDist, `.${prefix}/${slug}/index.html`);
      if (!existsSync(file)) throw new Error(`missing HTML ${locale} ${route}`);
      const html = readFileSync(file, 'utf8');
      if (!html.includes(`data-food-revision="${revisionId}"`)) throw new Error(`wrong revision in ${locale} ${route}`);
      if (html.includes('data-food-revision="undefined"') || html.length < 5000) throw new Error(`empty/invalid HTML ${locale} ${route}`);
    }
  }
  const react = parseFoodSnapshot(JSON.parse(readFileSync(activePath, 'utf8')));
  if (react.revisionId !== content.revisionId) throw new Error('React snapshot differs from candidate');
  console.log(`[food-publish] verified 12 first-HTML documents + React snapshot at ${revisionId}`);
}

async function publishMedia() {
  const raw = readFileSync(activePath, 'utf8');
  const refs = Array.from(new Set(Array.from(raw.matchAll(new RegExp(`food-public:revisions/${revisionId}/([0-9a-f-]{36})\\.(jpg|png|webp|pdf)`, 'gi'))).map((match) => ({ id: match[1], extension: match[2].toLowerCase() }))));
  if (!refs.length) return;
  mkdirSync(candidateMedia, { recursive: true });
  for (const ref of refs) {
    const { data: rows, error } = await service.from('food_media').select('id,draft_path,mime_type,byte_size,sha256').eq('id', ref.id).limit(1);
    if (error || rows?.length !== 1) throw new Error(`unregistered media ${ref.id}`);
    const media = rows[0];
    const expectedExtension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[media.mime_type as string];
    if (expectedExtension !== ref.extension) throw new Error(`media extension mismatch ${ref.id}`);
    const { data: blob, error: downloadError } = await service.storage.from('food-drafts').download(media.draft_path);
    if (downloadError || !blob) throw new Error(`media download failed ${ref.id}`);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const hash = createHash('sha256').update(bytes).digest('hex');
    if (hash !== media.sha256 || bytes.length !== media.byte_size) throw new Error(`media integrity failed ${ref.id}`);
    const target = resolve(candidateMedia, 'revisions', revisionId, `${ref.id}.${ref.extension}`);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
  }
  cpSync(candidateMedia, resolve(candidateDist, 'generated/food'), { recursive: true });
}

async function main() {
  const [candidateResult, stateResult] = await Promise.all([
    service.from('food_revisions').select('content,status').eq('id', revisionId).single(),
    service.from('food_publish_state').select('pending_revision_id,build_job_id,status').eq('id', true).single(),
  ]);
  if (candidateResult.error || stateResult.error || candidateResult.data.status !== 'publishing'
    || stateResult.data.status !== 'publishing' || stateResult.data.pending_revision_id !== revisionId
    || stateResult.data.build_job_id !== buildJobId) throw new Error('candidate is not the one pending job');
  const content = parseFoodSnapshot(candidateResult.data.content);
  if (content.revisionId !== revisionId) throw new Error('candidate content has wrong revision id');
  if (simulateFailure) {
    await complete(false, 'Kontrollert testfeil: kandidaten ble ikke bygget eller aktivert.', null);
    console.log('[food-publish] controlled failure recorded; previous revision remains active');
    return;
  }
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const serialized = `${JSON.stringify(content, null, 2)}\n`;
  const hash = createHash('sha256').update(serialized).digest('hex');
  writeFileSync(activePath, serialized);
  await run('bunx', ['tsx', 'scripts/export-cms-content.ts']);
  await run('bunx', ['tsx', 'scripts/build-sitemap.ts']);
  await run('bunx', ['tsx', 'scripts/build-deploy-headers.ts']);
  await run('bunx', ['vite', 'build', '--outDir', candidateDist], { VITE_FOOD_BUILD_REVISION: revisionId });
  await publishMedia();
  await run('bunx', ['tsx', 'scripts/prerender.ts'], { BJORLI_DIST_DIR: candidateDist, VITE_FOOD_BUILD_REVISION: revisionId });
  verifyHtml(content);
  mkdirSync(dirname(publicMedia), { recursive: true });
  if (existsSync(candidateMedia)) { cpSync(candidateMedia, resolve(process.cwd(), 'public/generated/food'), { recursive: true }); mediaPublished = true; }
  const previousDist = resolve(work, 'previous-dist');
  if (existsSync(dist)) renameSync(dist, previousDist);
  renameSync(candidateDist, dist);
  activated = true;
  rmSync(previousDist, { recursive: true, force: true });
  await complete(true, null, hash);
  console.log(`[food-publish] PUBLISHED revision=${revisionId} job=${buildJobId} sha256=${hash}`);
}

main().catch(async (error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[food-publish] failed: ${message}`);
  writeFileSync(activePath, previousContent);
  if (activated) {
    const backup = resolve(work, 'previous-dist');
    if (existsSync(backup)) { rmSync(dist, { recursive: true, force: true }); renameSync(backup, dist); }
  }
  if (mediaPublished) rmSync(publicMedia, { recursive: true, force: true });
  try { await complete(false, message.slice(0, 500), null); } catch (completionError) { console.error('[food-publish] could not record failure', completionError); }
  process.exitCode = 1;
});
