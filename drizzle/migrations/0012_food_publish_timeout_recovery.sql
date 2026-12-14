CREATE OR REPLACE FUNCTION public.recover_expired_food_publish()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_state public.food_publish_state%rowtype;
  v_created timestamptz;
BEGIN
  SELECT * INTO v_state FROM public.food_publish_state WHERE id = true FOR UPDATE;
  IF v_state.status <> 'publishing' OR v_state.pending_revision_id IS NULL THEN RETURN; END IF;
  SELECT created_at INTO v_created FROM public.food_revisions WHERE id = v_state.pending_revision_id;
  IF v_created IS NULL OR v_created >= now() - interval '30 minutes' THEN RETURN; END IF;
  UPDATE public.food_revisions SET status = 'failed', build_error = 'Publiseringen overskred tidsfristen på 30 minutter.'
    WHERE id = v_state.pending_revision_id AND status = 'publishing';
  UPDATE public.food_publish_state SET pending_revision_id = NULL, build_job_id = NULL,
    status = 'failed', last_error = 'Publiseringen overskred tidsfristen på 30 minutter. Forrige versjon er fortsatt aktiv.',
    updated_at = now() WHERE id = true;
END;
$$;
REVOKE ALL ON FUNCTION public.recover_expired_food_publish() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recover_expired_food_publish() TO service_role;

CREATE OR REPLACE FUNCTION public.request_food_publish(p_venue_slug text, p_expected_version integer, p_request_key uuid)
 RETURNS TABLE(revision_id uuid, build_job_id uuid, status text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, pg_temp
AS $function$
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
  IF v_state.status = 'publishing' THEN
    PERFORM public.recover_expired_food_publish();
    SELECT * INTO v_state FROM public.food_publish_state WHERE id = true;
  END IF;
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
  FOR m IN SELECT id, mime_type FROM public.food_media LOOP
    v_text := replace(v_text, 'draft:' || m.id::text, 'food-public:revisions/' || v_new_id::text || '/' || m.id::text || CASE m.mime_type WHEN 'image/jpeg' THEN '.jpg' WHEN 'image/png' THEN '.png' WHEN 'image/webp' THEN '.webp' WHEN 'application/pdf' THEN '.pdf' ELSE '' END);
  END LOOP;
  IF position('draft:' in v_text) > 0 THEN RAISE EXCEPTION 'unknown_food_media'; END IF;
  v_snapshot := v_text::jsonb;
  INSERT INTO public.food_revisions (id, content, status, kind, venue_slug, request_key, build_job_id, created_by)
  VALUES (v_new_id, v_snapshot, 'publishing', 'publish', p_venue_slug, p_request_key, v_job_id, (select auth.uid()));
  UPDATE public.food_publish_state SET pending_revision_id = v_new_id, build_job_id = v_job_id,
    status = 'publishing', generation = generation + 1, last_error = NULL, updated_at = now() WHERE id = true;
  RETURN QUERY SELECT v_new_id, v_job_id, 'publishing'::text;
END;
$function$;
REVOKE ALL ON FUNCTION public.request_food_publish(text,integer,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_food_publish(text,integer,uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_food_rollback(p_source_revision_id uuid, p_request_key uuid)
 RETURNS TABLE(revision_id uuid, build_job_id uuid, status text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, pg_temp
AS $function$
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
  IF v_state.status = 'publishing' THEN
    PERFORM public.recover_expired_food_publish();
    SELECT * INTO v_state FROM public.food_publish_state WHERE id = true;
  END IF;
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
$function$;
REVOKE ALL ON FUNCTION public.request_food_rollback(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_food_rollback(uuid,uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.recover_expired_food_publish() IS 'Fails stale food candidates after 30 minutes without changing the active revision or drafts.';