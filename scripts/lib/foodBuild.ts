import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { parseFoodSnapshot } from '../../src/lib/food/content';
import type { FoodSnapshot } from '../../src/lib/food/types';
import { foodDeploymentPaths } from '../../supabase/functions/_shared/foodDeployment';

export interface FoodMediaReference {
  revisionId: string;
  mediaId: string;
  extension: 'jpg' | 'png' | 'webp' | 'pdf';
}

export interface FoodBuildContext {
  revisionId: string;
  buildJobId: string | null;
  candidate: boolean;
  contentSha256: string;
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const MEDIA_PATTERN = new RegExp(`food-public:revisions/(${UUID})/(${UUID})\\.(jpg|png|webp|pdf)`, 'gi');

/** Rollbacks deliberately collect older revision paths too; only the new revision id changes. */
export function collectFoodMediaReferences(snapshot: FoodSnapshot): FoodMediaReference[] {
  const serialized = JSON.stringify(snapshot);
  const refs = new Map<string, FoodMediaReference>();
  for (const match of serialized.matchAll(MEDIA_PATTERN)) {
    const ref = { revisionId: match[1], mediaId: match[2], extension: match[3].toLowerCase() } as FoodMediaReference;
    refs.set(`${ref.revisionId}/${ref.mediaId}.${ref.extension}`, ref);
  }
  if (serialized.includes('draft:')) throw new Error('candidate_contains_private_draft_reference');
  return [...refs.values()];
}

export function serializeFoodSnapshot(snapshot: FoodSnapshot): { serialized: string; hash: string } {
  const serialized = `${JSON.stringify(snapshot, null, 2)}\n`;
  return { serialized, hash: createHash('sha256').update(serialized).digest('hex') };
}

function writeWithoutOverwrite(path: string, bytes: Uint8Array) {
  if (existsSync(path)) {
    const current = readFileSync(path);
    if (!current.equals(bytes)) throw new Error(`published_media_collision: ${path}`);
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes, { flag: 'wx' });
}

async function materializeMedia(service: SupabaseClient, root: string, snapshot: FoodSnapshot) {
  const refs = collectFoodMediaReferences(snapshot);
  if (!refs.length) return;
  const { data: mediaRows, error } = await service.from('food_media')
    .select('id,draft_path,mime_type,byte_size,sha256')
    .in('id', refs.map((ref) => ref.mediaId));
  if (error) throw new Error(`media_registry_read_failed: ${error.message}`);
  const byId = new Map((mediaRows ?? []).map((row) => [row.id as string, row]));
  for (const ref of refs) {
    const media = byId.get(ref.mediaId);
    if (!media) throw new Error(`unregistered_media: ${ref.mediaId}`);
    const expectedExtension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[media.mime_type as string];
    if (expectedExtension !== ref.extension) throw new Error(`media_extension_mismatch: ${ref.mediaId}`);
    const { data: blob, error: downloadError } = await service.storage.from('food-drafts').download(media.draft_path as string);
    if (downloadError || !blob) throw new Error(`media_download_failed: ${ref.mediaId}`);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (digest !== media.sha256 || bytes.length !== media.byte_size) throw new Error(`media_integrity_failed: ${ref.mediaId}`);
    writeWithoutOverwrite(resolve(root, 'public/generated/food/revisions', ref.revisionId, `${ref.mediaId}.${ref.extension}`), bytes);
  }
}

/** Ordinary production builds use the active DB revision; candidate builds use only the pending candidate. */
export async function prepareFoodBuild(options: {
  root: string;
  env?: NodeJS.ProcessEnv;
}): Promise<FoodBuildContext | null> {
  const env = options.env ?? process.env;
  if (env.FOOD_BUILD_FROM_DATABASE !== '1') return null;
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('food_build_backend_not_configured');
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  let { data: state, error: stateError } = await service.from('food_publish_state').select('*').eq('id', true).single();
  if (stateError || !state) throw new Error(`food_state_read_failed: ${stateError?.message ?? 'missing'}`);
  if (state.status === 'publishing' && state.pending_revision_id) {
    const { data: pending } = await service.from('food_revisions').select('created_at').eq('id', state.pending_revision_id).single();
    if (!pending || Date.now() - new Date(pending.created_at).getTime() > 30 * 60 * 1000) {
      await service.rpc('recover_expired_food_publish');
      const refreshed = await service.from('food_publish_state').select('*').eq('id', true).single();
      state = refreshed.data;
      if (refreshed.error || !state) throw new Error('food_state_refresh_failed');
    }
  }
  const candidate = state.status === 'publishing' && !!state.pending_revision_id;
  const revisionId = candidate ? state.pending_revision_id : state.active_revision_id;
  if (!revisionId) throw new Error('missing_food_revision_for_build');
  const { data: revision, error: revisionError } = await service.from('food_revisions')
    .select('id,content,status,build_job_id').eq('id', revisionId).single();
  if (revisionError || !revision) throw new Error(`food_revision_read_failed: ${revisionError?.message ?? revisionId}`);
  if (revision.status !== (candidate ? 'publishing' : 'published')) throw new Error('food_revision_status_changed');
  const snapshot = parseFoodSnapshot(revision.content);
  if (snapshot.revisionId !== revisionId) throw new Error('food_revision_id_mismatch');
  await materializeMedia(service, options.root, snapshot);
  const { serialized, hash } = serializeFoodSnapshot(snapshot);
  const generated = resolve(options.root, 'src/generated/food-content.json');
  const temporary = `${generated}.building`;
  writeFileSync(temporary, serialized);
  renameSync(temporary, generated);
  const context: FoodBuildContext = {
    revisionId, candidate, buildJobId: candidate ? revision.build_job_id : null, contentSha256: hash,
  };
  const contextPath = resolve(options.root, '.cache/food-build.json');
  mkdirSync(dirname(contextPath), { recursive: true });
  writeFileSync(contextPath, JSON.stringify(context, null, 2));
  return context;
}

export function verifyFoodBuildOutput(root: string, distDir: string, context: FoodBuildContext) {
  for (const target of foodDeploymentPaths()) {
    const file = resolve(distDir, `.${target.path}index.html`);
    if (!existsSync(file)) throw new Error(`missing_food_html: ${target.path}`);
    const html = readFileSync(file, 'utf8');
    if (html.length < 5000 || html.includes('data-food-revision="undefined"')) throw new Error(`invalid_food_html: ${target.path}`);
    if (!html.includes(`data-food-revision="${context.revisionId}"`)) throw new Error(`wrong_food_revision_in_html: ${target.path}`);
  }
  const react = parseFoodSnapshot(JSON.parse(readFileSync(resolve(root, 'src/generated/food-content.json'), 'utf8')));
  if (react.revisionId !== context.revisionId) throw new Error('react_snapshot_differs_from_build_candidate');
}

export async function recordFoodBuildFailure(root: string, context: FoodBuildContext, message: string) {
  if (!context.candidate || !context.buildJobId) return;
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const service = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data, error } = await service.rpc('complete_food_publish', {
    p_revision_id: context.revisionId, p_build_job_id: context.buildJobId, p_success: false,
    p_content_sha256: null, p_error: message.slice(0, 500),
  });
  if (error || data !== true) throw new Error(`could_not_record_food_build_failure: ${error?.message ?? 'state_changed'}`);
}
