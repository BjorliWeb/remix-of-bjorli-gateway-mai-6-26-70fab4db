import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});
const TYPES = {
  'image/jpeg': { extension: '.jpg', max: 8 * 1024 * 1024 },
  'image/png': { extension: '.png', max: 8 * 1024 * 1024 },
  'image/webp': { extension: '.webp', max: 8 * 1024 * 1024 },
  'application/pdf': { extension: '.pdf', max: 12 * 1024 * 1024 },
} as const;
type Mime = keyof typeof TYPES;

function validContent(bytes: Uint8Array, mime: Mime): boolean {
  if (mime === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === 'image/png') return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => bytes[i] === v);
  if (mime === 'image/webp') return new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP';
  return new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claims, error: claimsError } = await userClient.auth.getClaims(authHeader.slice(7));
  if (claimsError || !claims?.claims?.sub) return json({ error: 'unauthorized' }, 401);
  const { data: allowed, error: accessError } = await userClient.rpc('can_manage_food');
  if (accessError || allowed !== true) return json({ error: 'mfa_required_or_forbidden' }, 403);

  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: 'invalid_multipart' }, 400); }
  const file = form.get('file');
  if (!(file instanceof File)) return json({ error: 'file_required' }, 400);
  const mime = file.type as Mime;
  if (!(mime in TYPES)) return json({ error: 'unsupported_file_type' }, 400);
  if (file.size <= 0 || file.size > TYPES[mime].max) return json({ error: 'invalid_file_size' }, 400);
  const filename = file.name.normalize('NFKC').replace(/[^\p{L}\p{N}._-]/gu, '-').slice(-120);
  if (!filename.toLowerCase().endsWith(TYPES[mime].extension)) return json({ error: 'filename_extension_mismatch' }, 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!validContent(bytes, mime)) return json({ error: 'file_content_mismatch' }, 400);

  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const id = crypto.randomUUID();
  const draftPath = `food/${claims.claims.sub}/${id}${TYPES[mime].extension}`;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const sha256 = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
  const { error: registryError } = await service.from('food_media').insert({
    id, draft_path: draftPath, mime_type: mime, byte_size: bytes.length, sha256, created_by: claims.claims.sub,
  });
  if (registryError) return json({ error: 'media_registry_failed' }, 500);
  const { error: uploadError } = await service.storage.from('food-drafts').upload(draftPath, bytes, {
    contentType: mime, upsert: false,
  });
  if (uploadError) {
    await service.from('food_media').delete().eq('id', id);
    return json({ error: 'upload_failed' }, 500);
  }
  const { data: signed } = await service.storage.from('food-drafts').createSignedUrl(draftPath, 600);
  return json({ id, source: `draft:${id}`, path: draftPath, mimeType: mime, byteSize: bytes.length, previewUrl: signed?.signedUrl ?? null }, 201);
});
