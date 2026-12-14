CREATE OR REPLACE FUNCTION public.request_food_rollback(p_source_revision_id uuid, p_request_key uuid)
 RETURNS TABLE(revision_id uuid, build_job_id uuid, status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
#variable_conflict use_column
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
$function$

;
