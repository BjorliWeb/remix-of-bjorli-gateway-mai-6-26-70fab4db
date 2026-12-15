"""Food editor from a clean install: real migrations only, disposable local PostgreSQL.

Run: python3 -I scripts/matredaktor/test_food_clean_install.py -v

Never touches Lovable Cloud. db/seed.sql is NOT used. The only object that does
not come from a tracked migration is the production MFA baseline
(docs/matredaktor/pending/editor_mfa_baseline_forslag.sql), which no tracked
migration creates; the report lists that as a deviation.

What is real here: every migration file, every database function, trigger, RLS
policy and grant, executed as the PostgREST roles with JWT claims.
What is simulated: Supabase Auth (claims are set directly; no password/TOTP
exchange), Storage objects (rows only, no bytes) and the Cloudflare build
(complete_food_publish is called the way the verifier would call it).
"""
from __future__ import annotations

import json
import sys
import threading
import time
import unittest
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from isolated_db import IsolatedDb, ROOT, migration_files  # noqa: E402

BASELINE = ROOT / 'docs/matredaktor/pending/editor_mfa_baseline_forslag.sql'
BUCKET_PROPOSAL_UP = ROOT / 'docs/matredaktor/pending/food_drafts_bucket_up.sql'
FOOD_PUBLIC_UP = ROOT / 'docs/matredaktor/pending/food_public_policy_remove_up.sql'
FOOD_PUBLIC_DOWN = ROOT / 'docs/matredaktor/pending/food_public_policy_remove_down.sql'
INITIAL_REVISION = '10000000-0000-4000-8000-000000000001'
SLUGS = ['fjellkafe', 'loftet', 'heiskroa', 'fjellbua']
LOCALES = ['no', 'en', 'de', 'nl', 'da', 'sv']

ADMIN = '00000000-0000-4000-8000-00000000a001'
FOOD = '00000000-0000-4000-8000-00000000f001'
FOOD2 = '00000000-0000-4000-8000-00000000f002'
MOD = '00000000-0000-4000-8000-00000000e001'
USER = '00000000-0000-4000-8000-00000000b001'
NOW = int(time.time())


def session(sub: str, mfa=True, age_s=60) -> dict:
    """A fresh login: new session id each call (logout + login gives a new one)."""
    amr = [{'method': 'password', 'timestamp': NOW - age_s}]
    if mfa:
        amr.append({'method': 'totp', 'timestamp': NOW - age_s})
    return {'sub': sub, 'role': 'authenticated', 'aal': 'aal2' if mfa else 'aal1',
            'session_id': str(uuid.uuid4()), 'amr': amr}


def wednesday_10_17(venue: dict) -> dict:
    """Exactly what the editor stores after «Legg inn faste åpningstider» → onsdag 10.00–17.00."""
    venue = json.loads(json.dumps(venue))
    venue['opening']['weekly'] = [d for d in venue['opening']['weekly'] if d['weekday'] != 3] + [{
        'id': 'weekly-3', 'weekday': 3, 'closed': False,
        'intervals': [{'id': 'weekly-3-1', 'open': '10:00', 'close': '17:00', 'closesNextDay': False}],
    }]
    return venue


class FoodCleanInstall(unittest.TestCase):
    db: IsolatedDb
    port = 55471

    @classmethod
    def setUpClass(cls):
        cls.db = IsolatedDb(cls.port)
        cls.addClassCleanup(cls.db.stop)
        cls.db.apply_platform()
        cls.applied = []
        for path in migration_files():
            if path.name.startswith('0003'):
                cls.db.apply_file(BASELINE)
            if path.name.startswith('0014'):
                cls.migration_0014 = path
                break  # applied in test_02 after reproducing the production fault
            cls.db.apply_file(path)
            cls.applied.append(path.name)
        # Synthetic test accounts (example.test, never real people).
        cls.db.sql(f"""
          INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
            ('{ADMIN}', 'admin@example.test', now()), ('{FOOD}', 'mat@example.test', now()),
            ('{FOOD2}', 'mat2@example.test', now()), ('{MOD}', 'arrangement@example.test', now()),
            ('{USER}', 'vanlig@example.test', now());
          INSERT INTO public.user_roles (user_id, role) VALUES
            ('{ADMIN}', 'admin'), ('{FOOD}', 'food_editor'), ('{FOOD2}', 'food_editor'), ('{MOD}', 'moderator');
          UPDATE public.editor_privilege_state SET roles_changed_at = now() - interval '60 days';
          INSERT INTO public.services (name, slug) VALUES ('SYNTEST', 'syntest');
          INSERT INTO public.event_submissions (id,title,summary,description,organizer,contact_name,email,
            start_date,location,category,categories,image_urls,language,consent_rights,consent_editing,status) VALUES
            ('30000000-0000-4000-8000-000000000001','SYNTEST','x','x','x','x','x@example.test','2027-06-01','x','other',
             ARRAY['other'],'{{}}','no',true,true,'pending');
        """)
        # Sanity: the rows exist, so «0 rows» below means «denied», not «empty».
        assert cls.db.value('SELECT count(*) FROM public.event_submissions') == '1'
        assert cls.db.value('SELECT count(*) FROM public.services') == '1'

    # ---------- helpers ----------
    def call(self, claims, query, role='authenticated'):
        return self.db.as_user_commit(query, claims, role)

    def save(self, claims, slug, content, version):
        return self.call(claims, "SELECT version FROM public.save_food_draft("
                         f"'{slug}', $j${json.dumps(content)}$j$::jsonb, '{self.active_id()}', {version})")

    def active_id(self):
        return self.db.value('SELECT active_revision_id FROM public.food_publish_state')

    def venue(self, slug, revision=None):
        rev = revision or self.active_id()
        return json.loads(self.db.value(
            f"SELECT v FROM public.food_revisions r, jsonb_array_elements(r.content->'venues') v "
            f"WHERE r.id = '{rev}' AND v->>'slug' = '{slug}'"))

    def read_draft(self, claims, slug):
        """Reads through RLS exactly like the editor (PostgREST select on food_drafts)."""
        r = self.db.as_user(
            "SELECT json_build_object('content', d.content, 'version', d.version) FROM public.food_drafts d "
            f"JOIN public.food_venues v ON v.id = d.venue_id WHERE v.slug = '{slug}'", claims)
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout.strip()) if r.stdout.strip() else None

    def state_fingerprint(self):
        return self.db.value(
            "SELECT json_build_object('state', (SELECT row_to_json(s) FROM public.food_publish_state s),"
            " 'revisions', (SELECT json_agg(json_build_object('id', id, 'status', status, 'sha', md5(content::text)) ORDER BY created_at) FROM public.food_revisions),"
            " 'rebuild', (SELECT row_to_json(x) FROM public.site_rebuild_state x))")

    def complete(self, revision, success=True, error=None):
        job = self.db.value(f"SELECT build_job_id FROM public.food_publish_state WHERE pending_revision_id = '{revision}'")
        err = 'NULL' if error is None else f"'{error}'"
        r = self.call({'role': 'service_role'}, f"SELECT public.complete_food_publish('{revision}', '{job}', "
                      f"{'true' if success else 'false'}, {'md5(random()::text)' if success else 'NULL'}, {err})", role='service_role')
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(r.stdout.strip(), 't')

    # ---------- tests (run in order) ----------
    def test_01_reproduces_unknown_food_venue_before_0014(self):
        self.assertEqual(self.db.value('SELECT count(*) FROM public.food_venues'), '0')
        self.assertEqual(self.active_id(), INITIAL_REVISION, 'first import must be active after 0009')
        before = self.state_fingerprint()
        r = self.save(session(ADMIN), 'fjellkafe', wednesday_10_17(self.venue('fjellkafe')), 0)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('unknown_food_venue', r.stderr)
        self.assertEqual(self.state_fingerprint(), before)

    def test_02_migration_0014_restores_venues_without_side_effects(self):
        before = self.state_fingerprint()
        triggers = self.db.value("SELECT count(*) FROM pg_trigger WHERE tgrelid = 'public.food_venues'::regclass AND NOT tgisinternal")
        self.assertEqual(triggers, '0', 'food_venues must have no triggers that could start a build')
        self.db.apply_file(self.migration_0014)
        rows = self.db.value("SELECT string_agg(slug || ':' || display_order, ',' ORDER BY display_order) FROM public.food_venues")
        self.assertEqual(rows, 'fjellkafe:1,loftet:2,heiskroa:3,fjellbua:4')
        published = self.db.value(
            "SELECT string_agg(v->>'slug', ',' ORDER BY o) FROM public.food_revisions r, "
            "jsonb_array_elements(r.content->'venues') WITH ORDINALITY AS x(v, o) WHERE r.id = "
            "(SELECT active_revision_id FROM public.food_publish_state)")
        self.assertEqual(published, ','.join(SLUGS), 'venue order must match the active revision')
        ids = self.db.value('SELECT string_agg(id::text, \',\' ORDER BY slug) FROM public.food_venues')
        self.db.apply_file(self.migration_0014)  # idempotent re-run
        self.assertEqual(self.db.value('SELECT string_agg(id::text, \',\' ORDER BY slug) FROM public.food_venues'), ids)
        self.assertEqual(self.state_fingerprint(), before, 'no revision, publish state or rebuild queue change')
        self.assertEqual(self.db.value('SELECT count(*) FROM public.food_drafts'), '0')

    def test_03_admin_first_save_relogin_and_reopen(self):
        before = self.state_fingerprint()
        draft = wednesday_10_17(self.venue('fjellkafe'))
        first = session(ADMIN)
        self.assertIsNone(self.read_draft(first, 'fjellkafe'))
        r = self.save(first, 'fjellkafe', draft, 0)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(r.stdout.strip(), '1')
        relogin = session(ADMIN)  # logout + login: new session id, new TOTP
        reopened = self.read_draft(relogin, 'fjellkafe')
        self.assertEqual(reopened['version'], 1)
        wed = [d for d in reopened['content']['opening']['weekly'] if d['weekday'] == 3]
        self.assertEqual(wed[0]['intervals'][0]['open'], '10:00')
        self.assertEqual(wed[0]['intervals'][0]['close'], '17:00')
        self.assertEqual(sorted(reopened['content']['translations']), sorted(LOCALES))
        self.assertEqual(self.state_fingerprint(), before, 'saving a draft must not publish or queue a build')
        # Clean up so the food editor also gets a first save without an existing draft.
        r = self.call(session(ADMIN), "SELECT public.discard_food_draft('fjellkafe', 1)")
        self.assertEqual(r.stdout.strip(), 't', r.stderr)

    def test_04_food_editor_first_save_edit_resave_and_relogin(self):
        before = self.state_fingerprint()
        draft = wednesday_10_17(self.venue('fjellkafe'))
        r = self.save(session(FOOD), 'fjellkafe', draft, 0)
        self.assertEqual(r.stdout.strip(), '1', r.stderr)
        reopened = self.read_draft(session(FOOD), 'fjellkafe')
        self.assertEqual(reopened['version'], 1)
        edited = reopened['content']
        edited['opening']['weekly'][-1]['intervals'][0]['close'] = '17:30'
        r = self.save(session(FOOD), 'fjellkafe', edited, 1)
        self.assertEqual(r.stdout.strip(), '2', r.stderr)
        again = self.read_draft(session(FOOD), 'fjellkafe')
        self.assertEqual(again['version'], 2)
        self.assertEqual(again['content']['opening']['weekly'][-1]['intervals'][0]['close'], '17:30')
        # Admin sees the same draft (shared per venue).
        self.assertEqual(self.read_draft(session(ADMIN), 'fjellkafe')['version'], 2)
        self.assertEqual(self.state_fingerprint(), before)

    def test_05_all_four_venues_save(self):
        for slug in SLUGS[1:]:
            r = self.save(session(FOOD), slug, wednesday_10_17(self.venue(slug)), 0)
            self.assertEqual(r.stdout.strip(), '1', f'{slug}: {r.stderr}')
            self.assertEqual(self.read_draft(session(ADMIN), slug)['version'], 1)

    def test_06_concurrent_sessions_never_overwrite(self):
        start = self.read_draft(session(FOOD), 'loftet')['version']
        results = {}

        def worker(name, sub, close):
            venue = wednesday_10_17(self.venue('loftet'))
            venue['opening']['weekly'][-1]['intervals'][0]['close'] = close
            results[name] = self.save(session(sub), 'loftet', venue, start)

        threads = [threading.Thread(target=worker, args=('a', FOOD, '16:00')),
                   threading.Thread(target=worker, args=('b', FOOD2, '18:00'))]
        for t in threads: t.start()
        for t in threads: t.join()
        ok = [k for k, r in results.items() if r.returncode == 0]
        conflict = [k for k, r in results.items() if r.returncode != 0]
        self.assertEqual(len(ok), 1, {k: r.stderr for k, r in results.items()})
        self.assertIn('edit_conflict', results[conflict[0]].stderr)
        stored = self.read_draft(session(ADMIN), 'loftet')
        self.assertEqual(stored['version'], start + 1)
        winner_close = '16:00' if ok[0] == 'a' else '18:00'
        self.assertEqual(stored['content']['opening']['weekly'][-1]['intervals'][0]['close'], winner_close)

    def test_07_unauthorised_access_is_rejected(self):
        draft = wednesday_10_17(self.venue('heiskroa'))
        cases = {
            'food editor without MFA': session(FOOD, mfa=False),
            'food editor with MFA older than 30 days': session(FOOD, age_s=31 * 86400),
            'event moderator with MFA': session(MOD),
            'ordinary user with MFA': session(USER),
        }
        for label, claims in cases.items():
            r = self.save(claims, 'heiskroa', draft, 1)
            self.assertNotEqual(r.returncode, 0, label)
            self.assertIn('food_access_denied', r.stderr, label)
            self.assertIsNone(self.read_draft(claims, 'heiskroa'), f'{label} must not read drafts')
        r = self.db.as_user(f"SELECT public.save_food_draft('heiskroa', '{{}}'::jsonb, '{INITIAL_REVISION}', 0)", {'role': 'anon'}, role='anon')
        self.assertIn('permission denied', r.stderr)
        # Food capability does not extend to events or the rest of the site.
        r = self.db.as_user('SELECT count(*) FROM public.event_submissions', session(FOOD))
        self.assertEqual(r.stdout.strip(), '0')
        r = self.db.as_user("SELECT public.is_editor('moderator') OR public.is_editor('admin')", session(FOOD))
        self.assertEqual(r.stdout.strip(), 'f')
        r = self.db.as_user("UPDATE public.services SET name = name RETURNING 1", session(FOOD))
        self.assertEqual(r.stdout.strip(), '')
        r = self.db.as_user("UPDATE public.services SET name = name RETURNING 1", session(ADMIN))
        self.assertEqual(r.stdout.strip(), '1', 'control: admin can, so the empty result above is a denial')

    def test_08_event_editor_unchanged(self):
        self.assertEqual(self.db.as_user('SELECT count(*) FROM public.event_submissions', session(MOD)).stdout.strip(), '1')
        r = self.db.as_user("UPDATE public.event_submissions SET status = 'approved' RETURNING 1", session(MOD))
        self.assertEqual(r.stdout.strip(), '1', r.stderr)
        self.assertEqual(self.db.as_user('SELECT count(*) FROM public.event_submissions', session(MOD, mfa=False)).stdout.strip(), '0')
        # Moderators keep no food capability.
        self.assertEqual(self.db.as_user('SELECT public.can_manage_food()', session(MOD)).stdout.strip(), 'f')

    def test_09_food_drafts_bucket_on_clean_install(self):
        """Finding: no tracked migration creates the private food-drafts bucket."""
        self.assertEqual(self.db.value("SELECT count(*) FROM storage.buckets WHERE id = 'food-drafts'"), '0')
        self.assertEqual(self.db.value("SELECT count(*) FROM storage.buckets WHERE id = 'food-public'"), '0')
        self.db.apply_file(BUCKET_PROPOSAL_UP)
        self.db.apply_file(BUCKET_PROPOSAL_UP)  # idempotent
        self.assertEqual(self.db.value("SELECT public::text FROM storage.buckets WHERE id = 'food-drafts'"), 'false')

    def _publish_with_media(self, slug):
        image, pdf = str(uuid.uuid4()), str(uuid.uuid4())
        self.db.sql(f"""INSERT INTO public.food_media (id, draft_path, mime_type, byte_size, sha256, created_by) VALUES
          ('{image}', 'drafts/{image}.jpg', 'image/jpeg', 1000, repeat('a', 64), '{FOOD}'),
          ('{pdf}', 'drafts/{pdf}.pdf', 'application/pdf', 2000, repeat('b', 64), '{FOOD}');
          INSERT INTO storage.objects (bucket_id, name) VALUES ('food-drafts', 'drafts/{image}.jpg'), ('food-drafts', 'drafts/{pdf}.pdf');""")
        current = self.read_draft(session(FOOD), slug)
        content = current['content']
        content['images'] = [{'id': 'img-test', 'source': f'draft:{image}', 'alt': {l: 'Testbilde' for l in LOCALES}, 'hidden': False}] + content['images']
        content['menuPdf'] = f'draft:{pdf}'
        r = self.save(session(FOOD), slug, content, current['version'])
        self.assertEqual(r.returncode, 0, r.stderr)
        version = int(r.stdout.strip())
        r = self.call(session(FOOD), f"SELECT revision_id FROM public.request_food_publish('{slug}', {version}, '{uuid.uuid4()}')")
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout.strip(), image, pdf

    def test_10_publish_media_and_rollback(self):
        initial = self.active_id()
        rebuild_before = self.db.value('SELECT row_to_json(x) FROM public.site_rebuild_state x')
        revision, image, pdf = self._publish_with_media('fjellkafe')
        self.assertEqual(self.active_id(), initial, 'candidate is not active before the build is verified')
        self.assertEqual(self.db.value('SELECT row_to_json(x) FROM public.site_rebuild_state x'), rebuild_before,
                         'the database never queues a Cloudflare build by itself')
        text = self.db.value(f"SELECT content::text FROM public.food_revisions WHERE id = '{revision}'")
        self.assertIn(f'food-public:revisions/{revision}/{image}.jpg', text)
        self.assertIn(f'food-public:revisions/{revision}/{pdf}.pdf', text)
        self.assertNotIn('draft:', text)
        self.complete(revision)
        self.assertEqual(self.active_id(), revision)
        published = self.venue('fjellkafe')
        self.assertEqual([d['weekday'] for d in published['opening']['weekly']], [3])
        for locale in LOCALES:
            self.assertTrue(published['translations'][locale]['name'], locale)
        for slug in SLUGS[1:]:
            self.assertEqual(self.venue(slug, revision), self.venue(slug, initial), f'{slug} untouched by fjellkafe publish')
        # Rollback to the first import.
        r = self.call(session(ADMIN), f"SELECT revision_id FROM public.request_food_rollback('{initial}', '{uuid.uuid4()}')")
        self.assertEqual(r.returncode, 0, r.stderr)
        back = r.stdout.strip()
        self.complete(back)
        self.assertEqual(self.active_id(), back)
        self.assertEqual(self.venue('fjellkafe', back), self.venue('fjellkafe', initial))
        # Roll forward again to the media revision (older revision paths are kept).
        r = self.call(session(FOOD), f"SELECT revision_id FROM public.request_food_rollback('{revision}', '{uuid.uuid4()}')")
        forward = r.stdout.strip()
        self.complete(forward)
        self.assertIn(f'food-public:revisions/{revision}/{image}.jpg', self.db.value(
            f"SELECT content::text FROM public.food_revisions WHERE id = '{forward}'"))

    def test_11_failed_build_keeps_active_revision_and_draft(self):
        active = self.active_id()
        draft = self.read_draft(session(FOOD), 'heiskroa')
        r = self.call(session(FOOD), f"SELECT revision_id FROM public.request_food_publish('heiskroa', {draft['version']}, '{uuid.uuid4()}')")
        revision = r.stdout.strip()
        self.complete(revision, success=False, error='simulert byggfeil')
        self.assertEqual(self.active_id(), active)
        self.assertEqual(self.read_draft(session(FOOD), 'heiskroa')['version'], draft['version'])
        self.assertEqual(self.db.value('SELECT status FROM public.food_publish_state'), 'failed')

    def test_12_food_public_policy_removal_is_isolated_and_reversible(self):
        policy = "SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Anyone can read published food files'"
        self.assertEqual(self.db.value(policy), '1')
        # Security-scan equivalent: a storage policy readable by anon for a bucket.
        scan = ("SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' "
                "AND 'anon' = ANY(roles) AND qual LIKE '%food-public%'")
        self.assertEqual(self.db.value(scan), '1')
        self.db.apply_file(FOOD_PUBLIC_UP)
        self.assertEqual(self.db.value(policy), '0')
        self.assertEqual(self.db.value(scan), '0')
        # Publish (image + PDF) and rollback still work without the rule.
        revision, image, _ = self._publish_with_media('fjellbua')
        self.complete(revision)
        self.assertEqual(self.active_id(), revision)
        r = self.call(session(ADMIN), f"SELECT revision_id FROM public.request_food_rollback('{INITIAL_REVISION}', '{uuid.uuid4()}')")
        self.complete(r.stdout.strip())
        # Editors keep reading their registered draft files.
        r = self.db.as_user(f"SELECT count(*) FROM storage.objects WHERE name = 'drafts/{image}.jpg'", session(FOOD))
        self.assertEqual(r.stdout.strip(), '1')
        r = self.db.as_user(f"SELECT count(*) FROM storage.objects WHERE name = 'drafts/{image}.jpg'", {'role': 'anon'}, role='anon')
        self.assertEqual(r.stdout.strip(), '0')
        # Reversible.
        self.db.apply_file(FOOD_PUBLIC_DOWN)
        self.assertEqual(self.db.value(policy), '1')
        self.db.apply_file(FOOD_PUBLIC_UP)
        self.db.apply_file(FOOD_PUBLIC_UP)  # idempotent
        self.assertEqual(self.db.value(policy), '0')


if __name__ == '__main__':
    unittest.main()
