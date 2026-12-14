CREATE OR REPLACE FUNCTION public.can_manage_food()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT coalesce(public.has_current_editor_mfa(), false)
    AND EXISTS (
      SELECT 1 FROM public.user_roles r
      WHERE r.user_id = (select auth.uid())
        AND r.role IN ('admin'::public.app_role, 'food_editor'::public.app_role)
    )
$$;
REVOKE ALL ON FUNCTION public.can_manage_food() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_food() TO authenticated, service_role;

CREATE TABLE public.food_venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  display_order integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.food_venues TO authenticated;
GRANT ALL ON public.food_venues TO service_role;
ALTER TABLE public.food_venues ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.food_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  status text NOT NULL CHECK (status IN ('publishing','published','failed')),
  kind text NOT NULL CHECK (kind IN ('import','publish','rollback')),
  venue_slug text,
  source_revision_id uuid REFERENCES public.food_revisions(id) ON DELETE RESTRICT,
  request_key uuid UNIQUE,
  build_job_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  content_sha256 text,
  build_error text,
  created_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz
);
GRANT SELECT ON public.food_revisions TO authenticated;
GRANT ALL ON public.food_revisions TO service_role;
ALTER TABLE public.food_revisions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.food_drafts (
  venue_id uuid PRIMARY KEY REFERENCES public.food_venues(id) ON DELETE RESTRICT,
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  base_revision_id uuid NOT NULL REFERENCES public.food_revisions(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  updated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.food_drafts TO authenticated;
GRANT ALL ON public.food_drafts TO service_role;
ALTER TABLE public.food_drafts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.food_publish_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  active_revision_id uuid REFERENCES public.food_revisions(id) ON DELETE RESTRICT,
  pending_revision_id uuid REFERENCES public.food_revisions(id) ON DELETE RESTRICT,
  build_job_id uuid,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','publishing','published','failed')),
  generation integer NOT NULL DEFAULT 0,
  last_published_at timestamptz,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.food_publish_state TO authenticated;
GRANT ALL ON public.food_publish_state TO service_role;
ALTER TABLE public.food_publish_state ENABLE ROW LEVEL SECURITY;
INSERT INTO public.food_publish_state (id) VALUES (true);

CREATE TABLE public.food_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_path text NOT NULL UNIQUE,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')),
  byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 12582912),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.food_media TO authenticated;
GRANT ALL ON public.food_media TO service_role;
ALTER TABLE public.food_media ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.trg_food_revision_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'food_revision_immutable';
  END IF;
  IF NEW.content IS DISTINCT FROM OLD.content
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.source_revision_id IS DISTINCT FROM OLD.source_revision_id
     OR NEW.request_key IS DISTINCT FROM OLD.request_key
     OR NEW.build_job_id IS DISTINCT FROM OLD.build_job_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'food_revision_immutable';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.trg_food_revision_immutable() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER food_revision_immutable
BEFORE UPDATE OR DELETE ON public.food_revisions
FOR EACH ROW EXECUTE FUNCTION public.trg_food_revision_immutable();

CREATE OR REPLACE FUNCTION public.food_menu_source_text(value jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', item->'id',
    'text', item->'translations'->'no'
  ) ORDER BY item->>'id'), '[]'::jsonb)
  FROM jsonb_array_elements(coalesce(value->'menu', '[]'::jsonb)) item
$$;
REVOKE ALL ON FUNCTION public.food_menu_source_text(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_food_draft(
  p_venue_slug text,
  p_content jsonb,
  p_base_revision_id uuid,
  p_expected_version integer
)
RETURNS TABLE(version integer, updated_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_venue_id uuid;
  v_old jsonb;
  v_active jsonb;
  v_version integer := 0;
  v_new jsonb;
  v_changed boolean;
  loc text;
  v_status jsonb;
BEGIN
  IF NOT public.can_manage_food() THEN RAISE EXCEPTION 'food_access_denied' USING errcode = '42501'; END IF;
  IF p_expected_version < 0 OR p_content IS NULL OR jsonb_typeof(p_content) <> 'object'
     OR p_content->>'slug' IS DISTINCT FROM p_venue_slug THEN
    RAISE EXCEPTION 'invalid_food_draft';
  END IF;
  SELECT id INTO v_venue_id FROM public.food_venues WHERE slug = p_venue_slug;
  IF v_venue_id IS NULL THEN RAISE EXCEPTION 'unknown_food_venue'; END IF;
  SELECT d.content, d.version INTO v_old, v_version FROM public.food_drafts d WHERE d.venue_id = v_venue_id FOR UPDATE;
  IF NOT FOUND THEN
    SELECT r.content INTO v_active
      FROM public.food_publish_state s JOIN public.food_revisions r ON r.id = s.active_revision_id
      WHERE s.id = true;
    SELECT venue INTO v_old FROM jsonb_array_elements(coalesce(v_active->'venues','[]'::jsonb)) venue
      WHERE venue->>'slug' = p_venue_slug;
    v_version := 0;
  END IF;
  IF v_version <> p_expected_version THEN RAISE EXCEPTION 'edit_conflict' USING errcode = 'P0002'; END IF;
  IF v_old IS NULL THEN RAISE EXCEPTION 'missing_food_source'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.food_revisions r WHERE r.id = p_base_revision_id AND r.status = 'published') THEN
    RAISE EXCEPTION 'invalid_base_revision';
  END IF;
  v_changed := (v_old->'translations'->'no' IS DISTINCT FROM p_content->'translations'->'no')
    OR (public.food_menu_source_text(v_old) IS DISTINCT FROM public.food_menu_source_text(p_content));
  v_new := p_content;
  IF v_changed THEN
    FOREACH loc IN ARRAY ARRAY['en','de','nl','da','sv'] LOOP
      v_status := CASE WHEN v_old->'translations'->loc IS NULL THEN '"missing"'::jsonb ELSE '"needs_review"'::jsonb END;
      v_new := jsonb_set(v_new, ARRAY['translations',loc,'status'], v_status, true);
    END LOOP;
  END IF;
  INSERT INTO public.food_drafts AS d (venue_id, content, base_revision_id, version, updated_by)
  VALUES (v_venue_id, v_new, p_base_revision_id, 1, (select auth.uid()))
  ON CONFLICT (venue_id) DO UPDATE SET content = excluded.content, base_revision_id = excluded.base_revision_id,
    version = d.version + 1, updated_by = excluded.updated_by, updated_at = now()
  RETURNING d.version, d.updated_at INTO version, updated_at;
  RETURN QUERY SELECT version, updated_at;
END;
$$;
REVOKE ALL ON FUNCTION public.save_food_draft(text,jsonb,uuid,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_food_draft(text,jsonb,uuid,integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.discard_food_draft(p_venue_slug text, p_expected_version integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE v_id uuid; v_version integer;
BEGIN
  IF NOT public.can_manage_food() THEN RAISE EXCEPTION 'food_access_denied' USING errcode = '42501'; END IF;
  SELECT d.venue_id, d.version INTO v_id, v_version FROM public.food_drafts d
    JOIN public.food_venues v ON v.id = d.venue_id WHERE v.slug = p_venue_slug FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_version <> p_expected_version THEN RAISE EXCEPTION 'edit_conflict' USING errcode = 'P0002'; END IF;
  DELETE FROM public.food_drafts WHERE venue_id = v_id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.discard_food_draft(text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.discard_food_draft(text,integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_food_publish(
  p_venue_slug text,
  p_expected_version integer,
  p_request_key uuid
)
RETURNS TABLE(revision_id uuid, build_job_id uuid, status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_existing public.food_revisions%rowtype;
  v_state public.food_publish_state%rowtype;
  v_draft public.food_drafts%rowtype;
  v_slug text;
  v_new_id uuid := gen_random_uuid();
  v_job_id uuid := gen_random_uuid();
  v_snapshot jsonb;
  v_text text;
  m record;
BEGIN
  IF NOT public.can_manage_food() THEN RAISE EXCEPTION 'food_access_denied' USING errcode = '42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('bjorli_food_publish'));
  SELECT * INTO v_existing FROM public.food_revisions WHERE request_key = p_request_key;
  IF FOUND THEN RETURN QUERY SELECT v_existing.id, v_existing.build_job_id, v_existing.status; RETURN; END IF;
  SELECT * INTO v_state FROM public.food_publish_state WHERE id = true FOR UPDATE;
  IF v_state.status = 'publishing' THEN RAISE EXCEPTION 'publish_in_progress' USING errcode = 'P0001'; END IF;
  IF v_state.active_revision_id IS NULL THEN RAISE EXCEPTION 'missing_active_food_revision'; END IF;
  SELECT d.*, v.slug INTO v_draft FROM public.food_drafts d JOIN public.food_venues v ON v.id = d.venue_id
    WHERE v.slug = p_venue_slug FOR UPDATE;
  IF NOT FOUND OR v_draft.version <> p_expected_version THEN RAISE EXCEPTION 'edit_conflict' USING errcode = 'P0002'; END IF;
  SELECT jsonb_agg(CASE WHEN venue->>'slug' = p_venue_slug THEN v_draft.content ELSE venue END ORDER BY ord)
    INTO v_snapshot
    FROM jsonb_array_elements((SELECT content->'venues' FROM public.food_revisions WHERE id = v_state.active_revision_id)) WITH ORDINALITY AS x(venue,ord);
  IF v_snapshot IS NULL OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_snapshot) x WHERE x->>'slug' = p_venue_slug) THEN
    RAISE EXCEPTION 'missing_food_source';
  END IF;
  v_snapshot := jsonb_build_object('schemaVersion', 1, 'revisionId', v_new_id, 'venues', v_snapshot);
  v_text := v_snapshot::text;
  FOR m IN SELECT id FROM public.food_media LOOP
    v_text := replace(v_text, 'draft:' || m.id::text, 'food-public:revisions/' || v_new_id::text || '/' || m.id::text);
  END LOOP;
  IF position('draft:' in v_text) > 0 THEN RAISE EXCEPTION 'unknown_food_media'; END IF;
  v_snapshot := v_text::jsonb;
  INSERT INTO public.food_revisions (id, content, status, kind, venue_slug, request_key, build_job_id, created_by)
  VALUES (v_new_id, v_snapshot, 'publishing', 'publish', p_venue_slug, p_request_key, v_job_id, (select auth.uid()));
  UPDATE public.food_publish_state SET pending_revision_id = v_new_id, build_job_id = v_job_id,
    status = 'publishing', generation = generation + 1, last_error = NULL, updated_at = now() WHERE id = true;
  RETURN QUERY SELECT v_new_id, v_job_id, 'publishing'::text;
END;
$$;
REVOKE ALL ON FUNCTION public.request_food_publish(text,integer,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_food_publish(text,integer,uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_food_rollback(p_source_revision_id uuid, p_request_key uuid)
RETURNS TABLE(revision_id uuid, build_job_id uuid, status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_existing public.food_revisions%rowtype;
  v_state public.food_publish_state%rowtype;
  v_source public.food_revisions%rowtype;
  v_new_id uuid := gen_random_uuid();
  v_job_id uuid := gen_random_uuid();
  v_snapshot jsonb;
BEGIN
  IF NOT public.can_manage_food() THEN RAISE EXCEPTION 'food_access_denied' USING errcode = '42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('bjorli_food_publish'));
  SELECT * INTO v_existing FROM public.food_revisions WHERE request_key = p_request_key;
  IF FOUND THEN RETURN QUERY SELECT v_existing.id, v_existing.build_job_id, v_existing.status; RETURN; END IF;
  SELECT * INTO v_state FROM public.food_publish_state WHERE id = true FOR UPDATE;
  IF v_state.status = 'publishing' THEN RAISE EXCEPTION 'publish_in_progress'; END IF;
  SELECT * INTO v_source FROM public.food_revisions WHERE id = p_source_revision_id AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_rollback_source'; END IF;
  v_snapshot := jsonb_set(v_source.content, '{revisionId}', to_jsonb(v_new_id::text), false);
  INSERT INTO public.food_revisions (id, content, status, kind, source_revision_id, request_key, build_job_id, created_by)
  VALUES (v_new_id, v_snapshot, 'publishing', 'rollback', p_source_revision_id, p_request_key, v_job_id, (select auth.uid()));
  UPDATE public.food_publish_state SET pending_revision_id = v_new_id, build_job_id = v_job_id,
    status = 'publishing', generation = generation + 1, last_error = NULL, updated_at = now() WHERE id = true;
  RETURN QUERY SELECT v_new_id, v_job_id, 'publishing'::text;
END;
$$;
REVOKE ALL ON FUNCTION public.request_food_rollback(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_food_rollback(uuid,uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.complete_food_publish(
  p_revision_id uuid,
  p_build_job_id uuid,
  p_success boolean,
  p_content_sha256 text,
  p_error text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_state public.food_publish_state%rowtype;
BEGIN
  SELECT * INTO v_state FROM public.food_publish_state WHERE id = true FOR UPDATE;
  IF v_state.pending_revision_id <> p_revision_id OR v_state.build_job_id <> p_build_job_id
     OR v_state.status <> 'publishing' THEN RETURN false; END IF;
  IF p_success THEN
    UPDATE public.food_revisions SET status = 'published', content_sha256 = p_content_sha256,
      activated_at = now(), build_error = NULL WHERE id = p_revision_id AND status = 'publishing';
    UPDATE public.food_publish_state SET active_revision_id = p_revision_id, pending_revision_id = NULL,
      build_job_id = NULL, status = 'published', last_published_at = now(), last_error = NULL, updated_at = now() WHERE id = true;
  ELSE
    UPDATE public.food_revisions SET status = 'failed', build_error = left(coalesce(p_error,'Ukjent byggfeil'),500)
      WHERE id = p_revision_id AND status = 'publishing';
    UPDATE public.food_publish_state SET pending_revision_id = NULL, build_job_id = NULL,
      status = 'failed', last_error = left(coalesce(p_error,'Ukjent byggfeil'),500), updated_at = now() WHERE id = true;
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_food_publish(uuid,uuid,boolean,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_food_publish(uuid,uuid,boolean,text,text) TO service_role;

CREATE POLICY "Food editors can read venues" ON public.food_venues FOR SELECT TO authenticated USING ((select public.can_manage_food()));
CREATE POLICY "Food editors can read revisions" ON public.food_revisions FOR SELECT TO authenticated USING ((select public.can_manage_food()));
CREATE POLICY "Food editors can read drafts" ON public.food_drafts FOR SELECT TO authenticated USING ((select public.can_manage_food()));
CREATE POLICY "Food editors can read publish state" ON public.food_publish_state FOR SELECT TO authenticated USING ((select public.can_manage_food()));
CREATE POLICY "Food editors can read media registry" ON public.food_media FOR SELECT TO authenticated USING ((select public.can_manage_food()));
CREATE POLICY "Food editors can read registered draft files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'food-drafts' AND (select public.can_manage_food()) AND EXISTS (SELECT 1 FROM public.food_media m WHERE m.draft_path = objects.name));
CREATE POLICY "Anyone can read published food files" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'food-public');

COMMENT ON FUNCTION public.can_manage_food() IS 'Separate food capability. Does not extend is_editor or grant event access.';
COMMENT ON TABLE public.food_revisions IS 'Immutable content snapshots; only technical publication status may change.';
COMMENT ON TABLE public.food_publish_state IS 'Single active revision and one explicit candidate build; no public draft access.';