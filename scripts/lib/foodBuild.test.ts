import { describe, expect, it } from 'vitest';
import raw from '../../src/generated/food-content.json';
import { parseFoodSnapshot } from '../../src/lib/food/content';
import { collectFoodMediaReferences, prepareFoodBuild, serializeFoodSnapshot } from './foodBuild';

const snapshot = parseFoodSnapshot(structuredClone(raw));

describe('production food build preparation', () => {
  it('collects media from both the candidate and older revisions so rollback works in a clean build', () => {
    const copy = structuredClone(snapshot);
    copy.venues[0].images[0].source = 'food-public:revisions/10000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.jpg';
    copy.venues[0].menuPdf = 'food-public:revisions/30000000-0000-4000-8000-000000000003/40000000-0000-4000-8000-000000000004.pdf';
    expect(collectFoodMediaReferences(copy)).toEqual([
      { revisionId: '10000000-0000-4000-8000-000000000001', mediaId: '20000000-0000-4000-8000-000000000001', extension: 'jpg' },
      { revisionId: '30000000-0000-4000-8000-000000000003', mediaId: '40000000-0000-4000-8000-000000000004', extension: 'pdf' },
    ]);
  });

  it('refuses private draft references and duplicate aliases are materialized once', () => {
    const copy = structuredClone(snapshot);
    copy.venues[0].images[0].source = 'draft:20000000-0000-4000-8000-000000000001';
    expect(() => collectFoodMediaReferences(copy)).toThrow('candidate_contains_private_draft_reference');
    const published = structuredClone(snapshot);
    published.venues[0].images[0].source = 'food-public:revisions/10000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.jpg';
    published.venues[0].images[1].source = published.venues[0].images[0].source;
    expect(collectFoodMediaReferences(published)).toHaveLength(1);
  });

  it('hashes the exact serialized candidate used by React and prerender', () => {
    const first = serializeFoodSnapshot(snapshot);
    const second = serializeFoodSnapshot(structuredClone(snapshot));
    expect(first.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.hash).toBe(second.hash);
    expect(JSON.parse(first.serialized).revisionId).toBe(snapshot.revisionId);
  });
});

describe('Cloudflare fallback guard', () => {
  it('refuses the committed snapshot on Cloudflare without database configuration', async () => {
    await expect(prepareFoodBuild({ root: '/nonexistent', env: { CF_PAGES: '1' } })).rejects.toThrow('food_build_requires_database_on_cloudflare');
  });
  it('allows the committed snapshot only with explicit opt-in or outside Cloudflare', async () => {
    await expect(prepareFoodBuild({ root: '/nonexistent', env: { CF_PAGES: '1', FOOD_ALLOW_GIT_SNAPSHOT: '1' } })).resolves.toBeNull();
    await expect(prepareFoodBuild({ root: '/nonexistent', env: {} })).resolves.toBeNull();
  });
  it('fails when database mode is on but neither token source nor service key is configured', async () => {
    await expect(prepareFoodBuild({ root: '/nonexistent', env: { CF_PAGES: '1', FOOD_BUILD_FROM_DATABASE: '1' } })).rejects.toThrow('food_build_backend_not_configured');
  });
});
