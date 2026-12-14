/** One complete six-language build. Candidate activation happens only after deployed HTML is verified. */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { prepareFoodBuild, recordFoodBuildFailure, verifyFoodBuildOutput, type FoodBuildContext } from './lib/foodBuild';

const root = process.cwd();
const generated = resolve(root, 'src/generated/food-content.json');
const previousContent = readFileSync(generated, 'utf8');
let context: FoodBuildContext | null = null;

const run = (command: string, args: string[], revisionId?: string) => new Promise<void>((resolveRun, reject) => {
  console.log(`[site-build] ${command} ${args.join(' ')}`);
  const child = spawn(command, args, {
    cwd: root,
    env: { ...process.env, ...(revisionId ? { VITE_FOOD_BUILD_REVISION: revisionId } : {}) },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  child.once('close', (code) => code === 0 ? resolveRun() : reject(new Error(`${command} exited ${code}`)));
  child.once('error', reject);
});

async function main() {
  context = await prepareFoodBuild({ root });
  if (process.env.FOOD_SIMULATE_BUILD_FAILURE === '1') throw new Error('Kontrollert testfeil før kandidatbygg');
  const revisionId = context?.revisionId;
  await run('bunx', ['tsx', 'scripts/export-cms-content.ts'], revisionId);
  await run('bunx', ['tsx', 'scripts/build-sitemap.ts'], revisionId);
  await run('bunx', ['tsx', 'scripts/build-deploy-headers.ts'], revisionId);
  await run('bunx', ['vite', 'build'], revisionId);
  await run('bunx', ['tsx', 'scripts/prerender.ts'], revisionId);
  if (context) {
    verifyFoodBuildOutput(root, resolve(root, 'dist'), context);
    console.log(context.candidate
      ? `[site-build] candidate ${context.revisionId} verified in 12 documents; awaiting deployed-HTML verification before activation`
      : `[site-build] ordinary code build contains active food revision ${context.revisionId}`);
  }
}

main().catch(async (error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[site-build] failed: ${message}`);
  if (context) {
    try { await recordFoodBuildFailure(root, context, message); }
    catch (completionError) { console.error(completionError); }
  }
  process.exitCode = 1;
}).finally(() => {
  // The database, not this generated file, is authoritative after first import.
  writeFileSync(generated, previousContent);
});
