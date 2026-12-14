import type { Plugin } from 'vite';
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const running = new Set<string>();

async function body(req: import('node:http').IncomingMessage): Promise<{ revisionId?: string; buildJobId?: string; simulateFailure?: boolean }> {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 8192) throw new Error('request_too_large');
  }
  return JSON.parse(text || '{}');
}

/** Development-only isolated builder. No deploy hook, no Cloudflare, no email. */
export function foodPreviewPublisher(): Plugin {
  return {
    name: 'bjorli-food-preview-publisher',
    configureServer(server) {
      server.middlewares.use('/_matredaktor/publish', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') { res.statusCode = 405; res.end('{"error":"method_not_allowed"}'); return; }
        try {
          const input = await body(req);
          if (!UUID.test(input.revisionId ?? '') || !UUID.test(input.buildJobId ?? '')) {
            res.statusCode = 400; res.end('{"error":"invalid_revision"}'); return;
          }
          const auth = req.headers.authorization;
          if (!auth?.startsWith('Bearer ')) { res.statusCode = 401; res.end('{"error":"unauthorized"}'); return; }
          const access = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/can_manage_food`, {
            method: 'POST',
            headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY ?? '', Authorization: auth, 'Content-Type': 'application/json' },
            body: '{}',
          });
          const allowed = access.ok ? await access.json() : false;
          if (allowed !== true) { res.statusCode = 403; res.end('{"error":"mfa_required_or_forbidden"}'); return; }
          const key = `${input.revisionId}:${input.buildJobId}`;
          if (running.has(key)) { res.statusCode = 202; res.end('{"status":"publishing","duplicate":true}'); return; }
          running.add(key);
          const logDir = resolve(process.cwd(), '.cache/food-publish');
          mkdirSync(logDir, { recursive: true });
          const log = createWriteStream(resolve(logDir, `${input.buildJobId}.log`), { flags: 'a' });
          const args = ['tsx', 'scripts/publish-food-preview.ts', '--revision', input.revisionId!, '--job', input.buildJobId!];
          if (input.simulateFailure === true) args.push('--simulate-failure');
          const child = spawn('bunx', args, { cwd: process.cwd(), env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
          child.stdout.pipe(log); child.stderr.pipe(log);
          child.once('close', (code) => { running.delete(key); log.end(); server.config.logger.info(`[food-preview] job ${input.buildJobId} finished (${code})`); });
          res.statusCode = 202;
          res.end(JSON.stringify({ status: 'publishing', revisionId: input.revisionId, buildJobId: input.buildJobId }));
        } catch {
          res.statusCode = 400; res.end('{"error":"invalid_request"}');
        }
      });
    },
  };
}
