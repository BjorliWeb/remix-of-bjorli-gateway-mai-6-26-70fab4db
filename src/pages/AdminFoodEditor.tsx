import { isLovablePreviewHost } from '@/lib/food/previewHost';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { canAccessEditor, canAccessFood, isFullAdmin, type AppRole } from '@/lib/auth/roles';
import { hasCurrentEditorMfa } from '@/lib/auth/mfa';
import { markFoodTranslationsForReview, parseFoodSnapshot, sameContent, venueFromSnapshot } from '@/lib/food/content';
import type { FoodDraftRow, FoodPublishStateRow, FoodRevisionRow, FoodSnapshot, FoodVenueContent, TranslationStatus } from '@/lib/food/types';
import { FOOD_LOCALES } from '@/lib/food/types';
import type { Locale } from '@/i18n/locales/types';
import { representativeImage } from '@/lib/food/editorAssets';
import { venueStatusAt } from '@/lib/food/editorTools';
import { formatOpeningDay, nextException, osloLocalDateTime, resolveOpeningDay, validateOpeningHours } from '@/lib/food/openingHours';
import { classifyFoodError, foodErrorMessage, type FoodAction, type FoodErrorKind } from '@/lib/food/editorErrors';
import { revealQuickTarget, type QuickTarget } from '@/lib/food/revealTarget';
import { removedOpeningHours } from '@/lib/food/openingCheck';
import { EDITOR_STATUS, inviteMessage, type EditorStatus } from '@/lib/food/inviteText';
import { osloToday } from '@/lib/openingHours/season';
import { FoodOpeningEditor } from '@/components/admin/food/FoodOpeningEditor';
import { FoodMenuEditor } from '@/components/admin/food/FoodMenuEditor';
import { FoodMediaEditor } from '@/components/admin/food/FoodMediaEditor';
import { FoodPreview } from '@/components/admin/food/FoodPreview';
import { AlertTriangle, ArrowLeft, Clock, Eye, FileText, History, ImagePlus, Loader2, LogOut, Pencil, RotateCcw, Save, Send, Trash2, UserPlus, XCircle } from 'lucide-react';

type Tab = 'about' | 'hours' | 'menu' | 'media' | 'languages' | 'preview' | 'history';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'about', label: 'Om stedet' }, { id: 'hours', label: 'Åpningstider' }, { id: 'menu', label: 'Meny og priser' },
  { id: 'media', label: 'Bilder og dokumenter' }, { id: 'languages', label: 'Språk' },
  { id: 'preview', label: 'Forhåndsvisning' }, { id: 'history', label: 'Versjonshistorikk' },
];
const LANGUAGE: Record<Locale, string> = { no: 'Norsk bokmål', en: 'Engelsk', de: 'Tysk', nl: 'Nederlandsk', da: 'Dansk', sv: 'Svensk' };
const STATUS: Record<TranslationStatus, string> = { approved: 'Godkjent', updated: 'Oppdatert', needs_review: 'Trenger gjennomgang', missing: 'Mangler oversettelse' };
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
/** Real test environments (local dev server, Lovable preview) stay clearly marked. */
const TEST_ENVIRONMENT = import.meta.env.DEV || isLovablePreviewHost();
const QUICK_TAB: Record<QuickTarget, Tab> = { hours: 'hours', menu: 'menu', pdf: 'media', image: 'media', preview: 'preview' };

/** Unsaved work survives a failed save, an expired login or a reload in this browser. */
interface UnsavedBackup { content: FoodVenueContent; version: number; at: string }
const backupKey = (slug: string) => `bjorli-food-unsaved:${slug}`;
const writeBackup = (slug: string, content: FoodVenueContent, version: number) => {
  try { window.localStorage.setItem(backupKey(slug), JSON.stringify({ content, version, at: new Date().toISOString() })); } catch { /* storage full or blocked */ }
};
const readBackup = (slug: string): UnsavedBackup | null => {
  try { const raw = window.localStorage.getItem(backupKey(slug)); return raw ? JSON.parse(raw) as UnsavedBackup : null; } catch { return null; }
};
const clearBackup = (slug: string) => { try { window.localStorage.removeItem(backupKey(slug)); } catch { /* ignore */ } };
/** Key-order-insensitive: database drafts and published content order their fields differently. */
const same = sameContent;

export default function AdminFoodEditor() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [authChecked, setAuthChecked] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [userId, setUserId] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<FoodSnapshot | null>(null);
  const [revisions, setRevisions] = useState<FoodRevisionRow[]>([]);
  const [publishState, setPublishState] = useState<FoodPublishStateRow | null>(null);
  const [drafts, setDrafts] = useState<Record<string, FoodDraftRow>>({});
  const [selectedSlug, setSelectedSlug] = useState('fjellkafe');
  const [content, setContent] = useState<FoodVenueContent | null>(null);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<Tab>('about');
  const [language, setLanguage] = useState<Locale>('en');
  const [signedDrafts, setSignedDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [publishConfirm, setPublishConfirm] = useState(false);
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const [rollbackId, setRollbackId] = useState<string | null>(null);
  const [historyPreview, setHistoryPreview] = useState<FoodRevisionRow | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [returnTab, setReturnTab] = useState<{ tab: Tab; scroll: number } | null>(null);
  const [typing, setTyping] = useState(false);
  const [editors, setEditors] = useState<Array<{ userId: string; email: string | null; status?: EditorStatus; mfa?: boolean }>>([]);
  const [inviteDelivery, setInviteDelivery] = useState<'live' | 'simulated' | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<{ userId: string; email: string | null } | null>(null);
  const [lastError, setLastError] = useState<{ title: string; description: string; kind: FoodErrorKind } | null>(null);
  const [removalNotice, setRemovalNotice] = useState<string[] | null>(null);
  const [backup, setBackup] = useState<UnsavedBackup | null>(null);
  const [reveal, setReveal] = useState<{ target: QuickTarget; n: number } | null>(null);

  const readContent = useCallback(async () => {
    const [stateResult, revisionResult, draftResult, mediaResult] = await Promise.all([
      supabase.from('food_publish_state').select('*').eq('id', true).single(),
      supabase.from('food_revisions').select('*').order('created_at', { ascending: false }),
      supabase.from('food_drafts').select('*'),
      supabase.from('food_media').select('id,draft_path'),
    ]);
    if (stateResult.error || revisionResult.error || draftResult.error) throw new Error('food_load_failed');
    const state = stateResult.data as FoodPublishStateRow;
    const rows = revisionResult.data as unknown as FoodRevisionRow[];
    const active = rows.find((row) => row.id === state.active_revision_id);
    if (!active) throw new Error('missing_active_revision');
    const nextSnapshot = parseFoodSnapshot(active.content);
    const nextDrafts = Object.fromEntries((draftResult.data as unknown as FoodDraftRow[]).map((row) => {
      const venue = nextSnapshot.venues.find((item) => item.slug === (row.content as FoodVenueContent).slug);
      return venue ? [venue.slug, row] : [];
    }).filter((entry) => entry.length)) as Record<string, FoodDraftRow>;
    setPublishState(state);
    setRevisions(rows);
    setSnapshot(nextSnapshot);
    setDrafts(nextDrafts);
    const signed: Record<string, string> = {};
    for (const media of mediaResult.data ?? []) {
      const source = `draft:${media.id}`;
      if (Object.values(nextDrafts).some((row) => JSON.stringify(row.content).includes(source))) {
        const { data } = await supabase.storage.from('food-drafts').createSignedUrl(media.draft_path, 600);
        if (data?.signedUrl) signed[source] = data.signedUrl;
      }
    }
    setSignedDrafts(signed);
    return { nextSnapshot, nextDrafts };
  }, []);

  const loadEditors = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke('food-editor-access', { body: { action: 'list' } });
    if (!error && data?.editors) setEditors(data.editors);
    if (!error && (data?.delivery === 'live' || data?.delivery === 'simulated')) setInviteDelivery(data.delivery);
  }, []);

  const bootstrap = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) { navigate('/admin/login', { replace: true }); return; }
    const { data: roleRows } = await supabase.from('user_roles').select('role').eq('user_id', data.session.user.id);
    const assigned = roleRows?.map((row) => row.role) ?? [];
    setRoles(assigned);
    setUserId(data.session.user.id);
    setUserEmail(data.session.user.email ?? '');
    if (!canAccessFood(assigned)) { setAllowed(false); setAuthChecked(true); setLoading(false); return; }
    if (!(await hasCurrentEditorMfa())) { navigate('/admin/mfa', { replace: true }); return; }
    setAllowed(true);
    try {
      const { nextSnapshot, nextDrafts } = await readContent();
      const draft = nextDrafts[selectedSlug];
      const loaded = draft?.content ?? venueFromSnapshot(nextSnapshot, selectedSlug);
      setContent(clone(loaded));
      setVersion(draft?.version ?? 0);
      setDirty(false);
      const saved = readBackup(selectedSlug);
      setBackup(saved && !same(saved.content, loaded) ? saved : null);
      if (isFullAdmin(assigned)) await loadEditors();
    } catch {
      toast({ title: 'Kunne ikke åpne Mat og drikke', description: 'Siden kunne ikke lastes. Sjekk nettforbindelsen og prøv igjen.', variant: 'destructive' });
    } finally { setAuthChecked(true); setLoading(false); }
  }, [loadEditors, navigate, readContent, selectedSlug, toast]);

  useEffect(() => { void bootstrap(); }, []); // initial authenticated load only
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // A source-file update can reload the development preview while a candidate builds.
  // Resume from the durable job state instead of losing progress after that reload.
  useEffect(() => {
    const pending = publishState?.pending_revision_id;
    if (busy !== null || publishState?.status !== 'publishing' || !pending) return;
    let stopped = false;
    const check = async () => {
      const { data } = await supabase.from('food_publish_state').select('*').eq('id', true).single();
      if (stopped || !data) return;
      if (!import.meta.env.DEV && data.status === 'publishing' && data.pending_revision_id === pending && data.build_job_id) {
        await supabase.functions.invoke('food-deploy-verify', { body: { revisionId: pending, buildJobId: data.build_job_id } });
        return;
      }
      if (data.pending_revision_id === pending) return;
      const state = data as FoodPublishStateRow;
      setPublishState(state);
      if (state.status === 'published' && state.active_revision_id === pending) {
        const { nextSnapshot, nextDrafts } = await readContent();
        setContent(clone(nextDrafts[selectedSlug]?.content ?? venueFromSnapshot(nextSnapshot, selectedSlug)));
        setVersion(nextDrafts[selectedSlug]?.version ?? 0);
        setDirty(false);
        toast({ title: TEST_ENVIRONMENT ? 'Publisert i testmiljøet' : 'Publisert', description: 'Endringene vises nå på alle seks språk.' });
      } else if (state.status === 'failed') {
        toast({ title: 'Publisering feilet', description: 'Forrige versjon vises fortsatt, og kladden er bevart. Prøv igjen.', variant: 'destructive' });
      }
    };
    const timer = window.setInterval(() => void check(), 2000);
    void check();
    return () => { stopped = true; window.clearInterval(timer); };
  }, [busy, publishState?.pending_revision_id, publishState?.status, readContent, selectedSlug, toast]);

  const activeVenue = snapshot ? venueFromSnapshot(snapshot, selectedSlug) : null;
  const updateContent = (next: FoodVenueContent) => { setContent(next); setDirty(true); setHistoryPreview(null); };
  const selectVenue = (slug: string, nextTab?: Tab): boolean => {
    if (!snapshot || slug === selectedSlug) { if (nextTab) selectTab(nextTab); return !!snapshot; }
    if (dirty && !window.confirm('Du har ulagrede endringer. Vil du forkaste dem og bytte serveringssted?')) return false;
    const draft = drafts[slug];
    const loaded = draft?.content ?? venueFromSnapshot(snapshot, slug);
    setSelectedSlug(slug);
    setContent(clone(loaded));
    setVersion(draft?.version ?? 0);
    setDirty(false);
    setHistoryPreview(null);
    setLastError(null);
    const saved = readBackup(slug);
    setBackup(saved && !same(saved.content, loaded) ? saved : null);
    if (nextTab) setTab(nextTab);
    return true;
  };
  /** Shortcut buttons: always move scroll and focus, also when venue and tab are already open. */
  const quick = (slug: string, target: QuickTarget) => {
    if (target === 'preview' && tab !== 'preview' && slug === selectedSlug) setReturnTab({ tab, scroll: window.scrollY });
    if (!selectVenue(slug, QUICK_TAB[target])) return;
    setReveal({ target, n: Date.now() });
  };
  useEffect(() => {
    if (!reveal) return;
    let frame = 0; let tries = 0;
    const run = () => {
      if (revealQuickTarget(reveal.target) || tries++ > 20) return;
      frame = window.requestAnimationFrame(run);
    };
    frame = window.requestAnimationFrame(run);
    return () => window.cancelAnimationFrame(frame);
  }, [reveal]);
  const restoreBackup = () => {
    if (!backup) return;
    // Keep the version the copy was based on: if someone saved since, saving reports a conflict instead of overwriting.
    setContent(clone(backup.content)); setVersion(backup.version); setDirty(true); setBackup(null);
  };
  const dropBackup = () => { clearBackup(selectedSlug); setBackup(null); };

  /** Shows a specific, plain-language error. Unsaved work is never touched here. */
  const reportFoodError = async (error: unknown, action: FoodAction) => {
    let kind = classifyFoodError(error);
    if (kind === 'access') {
      const { data } = await supabase.auth.getSession();
      kind = !data.session ? 'session' : (await hasCurrentEditorMfa().catch(() => false)) ? 'forbidden' : 'session';
    }
    const message = foodErrorMessage(kind, action);
    setLastError({ ...message, kind });
    toast({ ...message, variant: 'destructive' });
  };
  const openPreview = () => {
    if (tab !== 'preview') setReturnTab({ tab, scroll: window.scrollY });
    selectTab('preview');
  };
  const backToEditing = () => {
    if (!returnTab) return;
    const { tab: back, scroll } = returnTab;
    setReturnTab(null); setTab(back);
    window.requestAnimationFrame(() => window.scrollTo({ top: scroll }));
  };
  const selectTab = (next: Tab) => {
    if (next !== 'history') setHistoryPreview(null);
    setTab(next);
  };

  const saveDraft = async (confirmedRemoval = false): Promise<boolean> => {
    if (!content || !snapshot) return false;
    const issues = validateOpeningHours(content.opening);
    if (issues.length || content.menu.some((item) => !Number.isInteger(item.priceNok) || item.priceNok < 0)) {
      const message = { title: 'Kladden kan ikke lagres ennå', description: `${issues[0] ?? 'Priser må være hele kronebeløp på 0 eller mer.'} Endringene dine står fortsatt i skjemaet.` };
      setLastError({ ...message, kind: 'invalid' });
      toast({ ...message, variant: 'destructive' });
      return false;
    }
    const baseline = drafts[selectedSlug]?.content ?? activeVenue;
    const removed = baseline ? removedOpeningHours(baseline.opening, content.opening, osloToday()) : [];
    if (removed.length && !confirmedRemoval) { setRemovalNotice(removed); return false; }
    setRemovalNotice(null);
    setBusy('save');
    const toSave = markFoodTranslationsForReview(drafts[selectedSlug]?.content ?? activeVenue ?? content, content);
    let data: Array<{ version: number; updated_at: string }> | null = null;
    let error: unknown = null;
    try {
      const result = await supabase.rpc('save_food_draft', {
        p_venue_slug: selectedSlug, p_content: toSave as never, p_base_revision_id: snapshot.revisionId, p_expected_version: version,
      });
      data = result.data as typeof data; error = result.error;
    } catch (caught) { error = caught; }
    setBusy(null);
    if (error || !data?.[0]) {
      writeBackup(selectedSlug, content, version);
      await reportFoodError(error, 'save');
      return false;
    }
    clearBackup(selectedSlug);
    setLastError(null);
    const nextVersion = data[0].version;
    const row: FoodDraftRow = { venue_id: '', content: clone(toSave), base_revision_id: snapshot.revisionId, version: nextVersion, updated_by: userId, updated_at: data[0].updated_at };
    setVersion(nextVersion);
    setContent(clone(toSave));
    setDrafts((current) => ({ ...current, [selectedSlug]: row }));
    setDirty(false);
    toast({ title: 'Kladd lagret', description: 'Besøkende ser fortsatt den publiserte versjonen til du publiserer.' });
    return true;
  };

  const waitForBuild = async (revisionId: string) => {
    for (let attempt = 0; attempt < 180; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const { data } = await supabase.from('food_publish_state').select('*').eq('id', true).single();
      if (!data) continue;
      if (!import.meta.env.DEV && data.status === 'publishing' && data.pending_revision_id === revisionId && data.build_job_id) {
        await supabase.functions.invoke('food-deploy-verify', {
          body: { revisionId, buildJobId: data.build_job_id },
        });
        continue;
      }
      if (data.pending_revision_id === revisionId) continue;
      const state = data as FoodPublishStateRow;
      setPublishState(state);
      if (state.status === 'published' && state.active_revision_id === revisionId) return true;
      if (state.status === 'failed') throw new Error('Publiseringen ble ikke fullført.');
    }
    throw new Error('Publiseringen tar fortsatt på. Kladden er bevart; last siden på nytt for oppdatert status.');
  };
  const runLocalBuilder = async (revisionId: string, buildJobId: string, simulateFailure = false, rollback = false) => {
    if (!import.meta.env.DEV && isLovablePreviewHost()) {
      // Preview hosts must never reach the real deploy hook.
      throw new Error('Publisering er sperret i Lovable-forhåndsvisningen.');
    }
    if (!import.meta.env.DEV) {
      const { data, error } = await supabase.functions.invoke('trigger-site-rebuild', {
        body: { reason: rollback ? 'food_rollback' : 'food_publish', revisionId, buildJobId },
      });
      if (error) throw new Error('Byggingen av nettsiden kunne ikke startes.');
      if (data?.status === 'not_configured') throw new Error('Byggetjenesten er ikke satt opp.');
      // Backend refused to call Cloudflare because it could not identify itself as production.
      if (data?.status === 'simulated') throw new Error('Byggingen ble ikke startet fordi dette er et testmiljø.');
      return;
    }
    const { data } = await supabase.auth.getSession();
    const response = await fetch('/_matredaktor/publish', {
      method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ revisionId, buildJobId, simulateFailure }),
    });
    if (!response.ok) throw new Error('Den lokale testbyggingen kunne ikke startes.');
  };
  const publish = async () => {
    if (!content || !snapshot || version === 0 || dirty) return;
    setBusy('publish'); setPublishConfirm(false);
    try {
      const { data, error } = await supabase.rpc('request_food_publish', { p_venue_slug: selectedSlug, p_expected_version: version, p_request_key: crypto.randomUUID() });
      if (error || !data?.[0]) { await reportFoodError(error, 'publish'); return; }
      const { revision_id: revisionId, build_job_id: jobId } = data[0];
      setPublishState((current) => current ? { ...current, status: 'publishing', pending_revision_id: revisionId, build_job_id: jobId } : current);
      await runLocalBuilder(revisionId, jobId);
      await waitForBuild(revisionId);
      const { nextSnapshot, nextDrafts } = await readContent();
      setContent(clone(nextDrafts[selectedSlug]?.content ?? venueFromSnapshot(nextSnapshot, selectedSlug)));
      setVersion(nextDrafts[selectedSlug]?.version ?? 0);
      setDirty(false);
      setLastError(null);
      toast({ title: TEST_ENVIRONMENT ? 'Publisert i testmiljøet' : 'Publisert', description: 'Endringene vises nå på alle seks språk.' });
    } catch (error) {
      await readContent().catch(() => undefined);
      const message = { title: 'Publiseringen ble ikke fullført', description: `${error instanceof Error ? error.message : 'Ukjent feil.'} Den publiserte versjonen er uendret, og kladden er bevart. Prøv igjen senere.` };
      setLastError({ ...message, kind: 'technical' });
      toast({ ...message, variant: 'destructive' });
    } finally { setBusy(null); }
  };
  const rollback = async () => {
    if (!rollbackId) return;
    setBusy('rollback');
    try {
      const { data, error } = await supabase.rpc('request_food_rollback', { p_source_revision_id: rollbackId, p_request_key: crypto.randomUUID() });
      if (error || !data?.[0]) { await reportFoodError(error, 'rollback'); return; }
      const { revision_id: revisionId, build_job_id: jobId } = data[0];
      await runLocalBuilder(revisionId, jobId, false, true);
      await waitForBuild(revisionId);
      const { nextSnapshot, nextDrafts } = await readContent();
      setContent(clone(nextDrafts[selectedSlug]?.content ?? venueFromSnapshot(nextSnapshot, selectedSlug)));
      setDirty(false);
      toast({ title: 'Tidligere matversjon er gjenopprettet', description: 'Alle språk ble bygget samlet, og hele historikken er bevart.' });
    } catch (error) {
      toast({ title: 'Tilbakeføringen ble ikke fullført', description: `${error instanceof Error ? error.message : 'Ukjent feil.'} Den publiserte versjonen er uendret. Prøv igjen senere.`, variant: 'destructive' });
    } finally { setBusy(null); setRollbackId(null); }
  };
  const discard = async () => {
    if (!snapshot) return;
    setBusy('discard');
    const { error } = await supabase.rpc('discard_food_draft', { p_venue_slug: selectedSlug, p_expected_version: version });
    if (error && version > 0) {
      await reportFoodError(error, 'discard');
    } else {
      clearBackup(selectedSlug); setBackup(null); setLastError(null);
      setDrafts((current) => { const next = { ...current }; delete next[selectedSlug]; return next; });
      setContent(clone(venueFromSnapshot(snapshot, selectedSlug))); setVersion(0); setDirty(false);
      toast({ title: 'Endringene er forkastet' });
    }
    setBusy(null); setDiscardConfirm(false);
  };

  const updateTranslation = (locale: Locale, field: keyof FoodVenueContent['translations'][Locale], value: string) => {
    if (!content) return;
    const next = clone(content);
    next.translations[locale] = { ...next.translations[locale], [field]: value, ...(field === 'status' ? {} : { status: locale === 'no' ? 'approved' : 'updated' }) };
    if (locale === 'no' && field !== 'status') for (const other of FOOD_LOCALES.filter((item) => item !== 'no')) next.translations[other].status = next.translations[other].name ? 'needs_review' : 'missing';
    updateContent(next);
  };
  const invite = async (email: string, resend = false) => {
    setBusy(resend ? `resend-${email}` : 'invite');
    const { data, error } = await supabase.functions.invoke('food-editor-access', { body: { action: 'invite', email, resend } });
    let body = data as { outcome?: string; delivery?: string } | null;
    if (error) {
      // Non-2xx answers still carry the outcome (for example delivery_failed).
      try { body = await (error as { context?: Response }).context?.json() ?? null; } catch { body = null; }
    }
    setBusy(null);
    const message = inviteMessage(body?.outcome, body?.delivery);
    toast({ title: message.title, description: message.description, variant: message.ok ? undefined : 'destructive' });
    if (message.ok && !resend) setInviteEmail('');
    await loadEditors();
  };
  const revoke = async (id: string) => {
    setRevokeTarget(null);
    setBusy(`revoke-${id}`);
    const { error } = await supabase.functions.invoke('food-editor-access', { body: { action: 'revoke', userId: id } });
    setBusy(null);
    if (error) toast({ title: 'Tilgangen kunne ikke fjernes', variant: 'destructive' });
    else { toast({ title: 'Matredaktørtilgang fjernet', description: 'Andre roller er beholdt. Neste beskyttede kall avvises også i en åpen økt.' }); await loadEditors(); }
  };
  const signOut = async () => { await supabase.auth.signOut(); navigate('/admin/login', { replace: true }); };

  // On phones the on-screen keyboard shrinks the viewport; let the bar scroll away while typing.
  useEffect(() => {
    const small = () => window.matchMedia('(max-width: 767px)').matches;
    const isField = (el: EventTarget | null) => el instanceof HTMLElement && el.matches('input:not([type=checkbox]):not([type=file]), textarea, select');
    const onIn = (e: FocusEvent) => { if (small() && isField(e.target)) setTyping(true); };
    const onOut = () => setTyping(false);
    document.addEventListener('focusin', onIn); document.addEventListener('focusout', onOut);
    return () => { document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut); };
  }, []);
  const validationIssues = useMemo(() => content ? validateOpeningHours(content.opening) : [], [content]);
  const lastSaved = drafts[selectedSlug]?.updated_at ?? null;

  const changes = useMemo(() => {
    if (!content || !activeVenue) return [] as string[];
    const list: string[] = [];
    if (!same(content.opening, activeVenue.opening) || !same(content.openingText, activeVenue.openingText)) list.push('Åpningstider eller datounntak er endret.');
    const oldPrices = new Map(activeVenue.menu.map((item) => [item.id, item.priceNok]));
    const priceChanges = content.menu.filter((item) => oldPrices.get(item.id) !== item.priceNok).length;
    if (priceChanges) list.push(`${priceChanges} menypunkt har endret pris. Prisen gjelder alle seks språk.`);
    if (!same(content.translations, activeVenue.translations)) list.push('Tekst eller oversettelser er endret.');
    if (!same(content.images, activeVenue.images)) list.push('Bilder eller bildetekster er endret.');
    if (content.menuPdf !== activeVenue.menuPdf) list.push('Meny-PDF erstattes med en ny, versjonert fil.');
    const review = FOOD_LOCALES.filter((locale) => locale !== 'no' && content.translations[locale].status === 'needs_review').length;
    if (review) list.push(`${review} språk trenger gjennomgang. Siste godkjente tekst beholdes offentlig.`);
    return list.length ? list : ['Ingen innholdsendring funnet i denne kladden.'];
  }, [activeVenue, content]);

  if (!authChecked || loading) return <div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="animate-spin" aria-label="Laster Mat og drikke" /></div>;
  if (!allowed) return <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center"><XCircle className="mb-4 text-destructive" /><h1 className="font-display text-2xl mb-2">Ingen tilgang</h1><p className="text-muted-foreground mb-6">Kontoen har ikke matredaktørtilgang. Ingen matdata eller arrangementsdata er hentet.</p><Button onClick={signOut}>Logg ut</Button></div>;
  if (!snapshot || !content || !activeVenue) return <div className="container max-w-3xl py-16"><h1 className="font-display text-2xl">Mat og drikke kunne ikke åpnes</h1><Button className="mt-4" onClick={() => void bootstrap()}>Prøv igjen</Button></div>;

  const today = osloToday();
  const now = osloLocalDateTime();
  const statusText = publishState?.status === 'publishing' ? 'Publisering pågår' : publishState?.status === 'failed' ? 'Publisering feilet' : 'Publisert';
  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 md:py-10">
      <header className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div><h1 className="font-display text-3xl font-semibold">Mat og drikke</h1><p className="text-sm text-muted-foreground mt-1">Rediger serveringsstedene på bjorli.no. Besøkende ser endringene først når du publiserer.</p>{TEST_ENVIRONMENT && <p className="mt-2 inline-block rounded-md border border-secondary/50 bg-secondary/10 px-2 py-1 text-xs font-semibold" data-test-environment>Testmiljø – endringer her påvirker ikke bjorli.no.</p>}</div>
        <div className="flex flex-wrap gap-2">{canAccessEditor(roles) && <Button variant="outline" asChild><Link to="/admin/innsendinger">Innsendinger</Link></Button>}<Button variant="outline" onClick={signOut}><LogOut /> Logg ut</Button></div>
      </header>

      <section aria-label="Publiseringsstatus" className="mb-8 rounded-lg border border-border bg-card p-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <strong data-publish-status={publishState?.status}>{statusText}</strong>
        {publishState?.last_published_at && <span>Sist publisert: {new Date(publishState.last_published_at).toLocaleString('nb-NO')}</span>}
        <span className="text-muted-foreground" data-active-revision={snapshot.revisionId}>Versjon {snapshot.revisionId.slice(0, 8)}</span>
        {publishState?.status === 'failed' && <span role="alert" className="text-destructive">Siste publisering ble ikke fullført. Forrige versjon vises fortsatt, og kladden er bevart.</span>}
      </section>

      <section aria-labelledby="food-venues-heading" className="mb-10">
        <h2 id="food-venues-heading" className="font-display text-2xl font-semibold mb-4">Serveringssteder</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {snapshot.venues.map((venue) => {
            const draft = drafts[venue.slug];
            const shown = draft?.content ?? venue;
            const name = shown.translations.no.name;
            const image = representativeImage(shown.images, signedDrafts);
            const unpublished = draft && !same(draft.content, venue);
            const review = FOOD_LOCALES.filter((locale) => locale !== 'no' && shown.translations[locale].status === 'needs_review').length;
            const status = venueStatusAt(shown.opening, now);
            const upcoming = nextException(shown.opening, today);
            const statusTone = status.kind === 'open' ? 'bg-emerald-700 text-white' : status.kind === 'unspecified' ? 'bg-muted text-foreground' : 'bg-secondary/15 text-foreground';
            return (
              <article key={venue.slug} data-venue-card={venue.slug} className={`rounded-xl border bg-card p-5 ${selectedSlug === venue.slug ? 'border-secondary' : 'border-border'}`}>
                <div className="flex gap-4">
                  <div className="h-24 w-24 shrink-0 rounded-lg bg-muted overflow-hidden flex items-center justify-center">{image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <button type="button" className="h-full w-full flex flex-col items-center justify-center gap-1 text-xs text-muted-foreground hover:bg-muted/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => quick(venue.slug, 'image')}><ImagePlus aria-hidden="true" /> Legg til bilde</button>}</div>
                  <div className="min-w-0 flex-1"><h3 className="font-display text-xl font-semibold">{name}</h3><p className="mt-1"><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${statusTone}`} data-venue-status={status.kind}>{status.text}</span></p><p className="text-sm text-muted-foreground mt-1">I dag: {formatOpeningDay('no', resolveOpeningDay(shown.opening, today))}</p>{upcoming && <p className="text-xs text-muted-foreground mt-1">Neste unntak: {new Intl.DateTimeFormat('nb-NO', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${upcoming.startDate}T12:00:00Z`))} · {formatOpeningDay('no', resolveOpeningDay(shown.opening, upcoming.startDate))}</p>}<p className="text-xs mt-2">{unpublished ? 'Upubliserte endringer' : 'Ingen upubliserte endringer'}{review ? ` · ${review} språk trenger gjennomgang` : ''}</p><p className="text-xs text-muted-foreground mt-1">Sist oppdatert: {new Date(draft?.updated_at ?? revisions.find((r) => r.id === snapshot.revisionId)?.created_at ?? '').toLocaleString('nb-NO')}</p></div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2"><Button size="sm" variant="outline" onClick={() => quick(venue.slug, 'hours')}><Clock /> Rediger åpningstider</Button><Button size="sm" variant="outline" onClick={() => quick(venue.slug, 'menu')}><Pencil /> Rediger meny</Button><Button size="sm" variant="outline" onClick={() => quick(venue.slug, 'pdf')}><FileText /> Oppdater meny-PDF</Button><Button size="sm" variant="outline" onClick={() => quick(venue.slug, 'preview')}><Eye /> Forhåndsvis</Button></div>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="food-edit-heading" className="rounded-xl border border-border bg-card p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5"><div><h2 id="food-edit-heading" className="font-display text-2xl font-semibold">{content.translations.no.name}</h2><p className="text-sm text-muted-foreground">{version ? `Kladd versjon ${version}` : 'Publisert versjon åpnet'}</p></div></div>
        {backup && <div role="status" className="mb-5 rounded-lg border border-secondary/50 bg-secondary/10 p-4 text-sm flex flex-wrap items-center gap-3" data-unsaved-backup><RotateCcw aria-hidden="true" /><p className="flex-1 min-w-[14rem]">Ulagrede endringer fra {new Date(backup.at).toLocaleString('nb-NO', { dateStyle: 'short', timeStyle: 'short' })} er tatt vare på i denne nettleseren.</p><Button size="sm" onClick={restoreBackup}>Hent tilbake endringene</Button><Button size="sm" variant="outline" onClick={dropBackup}>Forkast kopien</Button></div>}
        <div className="mb-6"><div className="sm:hidden"><Label htmlFor="food-tab-select">Redigeringsområde</Label><Select value={tab} onValueChange={(value) => selectTab(value as Tab)}><SelectTrigger id="food-tab-select"><SelectValue /></SelectTrigger><SelectContent>{TABS.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent></Select></div><div className="hidden sm:flex sm:flex-wrap gap-2" role="tablist" aria-label="Rediger serveringssted">{TABS.map((item) => <Button key={item.id} type="button" role="tab" aria-selected={tab === item.id} size="sm" variant={tab === item.id ? 'default' : 'outline'} onClick={() => selectTab(item.id)}>{item.label}</Button>)}</div></div>
        <div role="tabpanel" className="[&_input]:scroll-mb-32 [&_textarea]:scroll-mb-32 [&_button]:scroll-mb-32">
          {tab === 'about' && <div className="space-y-4 max-w-3xl"><div><Label htmlFor="food-name">Navn</Label><Input id="food-name" value={content.translations.no.name} onChange={(e) => updateTranslation('no', 'name', e.target.value)} /></div><div><Label htmlFor="food-short">Kort beskrivelse</Label><Textarea id="food-short" rows={3} value={content.translations.no.shortDescription} onChange={(e) => updateTranslation('no', 'shortDescription', e.target.value)} /></div><div><Label htmlFor="food-description">Utfyllende beskrivelse</Label><Textarea id="food-description" rows={7} value={content.translations.no.description} onChange={(e) => updateTranslation('no', 'description', e.target.value)} /></div><div><Label htmlFor="food-practical">Praktisk informasjon</Label><Textarea id="food-practical" rows={4} value={content.translations.no.practicalInfo} onChange={(e) => updateTranslation('no', 'practicalInfo', e.target.value)} /></div><div><Label htmlFor="food-location">Beliggenhet og kontaktinformasjon</Label><Input id="food-location" value={content.translations.no.location} onChange={(e) => updateTranslation('no', 'location', e.target.value)} /></div><label className="flex min-h-11 items-center gap-2"><Checkbox checked={content.visible} onCheckedChange={(checked) => updateContent({ ...content, visible: checked === true })} /> Synlig i matinnholdet</label></div>}
          {tab === 'hours' && <FoodOpeningEditor venue={content} onChange={updateContent} />}
          {tab === 'menu' && <FoodMenuEditor venue={content} onChange={updateContent} />}
          {tab === 'media' && <FoodMediaEditor venue={content} onChange={updateContent} signedDrafts={signedDrafts} setSignedDraft={(source, url) => setSignedDrafts((current) => ({ ...current, [source]: url }))} />}
          {tab === 'languages' && <div className="space-y-6"><div className="flex flex-wrap gap-2">{FOOD_LOCALES.map((locale) => <Button key={locale} type="button" size="sm" variant={language === locale ? 'default' : 'outline'} onClick={() => setLanguage(locale)}>{LANGUAGE[locale]}</Button>)}</div><div className="max-w-xs"><Label htmlFor="translation-status">Oversettelsesstatus</Label><Select value={content.translations[language].status} onValueChange={(value) => updateTranslation(language, 'status', value)}><SelectTrigger id="translation-status"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(STATUS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div><div className="space-y-4 max-w-3xl"><div><Label htmlFor="translated-name">Navn</Label><Input id="translated-name" value={content.translations[language].name} onChange={(e) => updateTranslation(language, 'name', e.target.value)} /></div><div><Label htmlFor="translated-short">Kort beskrivelse</Label><Textarea id="translated-short" rows={3} value={content.translations[language].shortDescription} onChange={(e) => updateTranslation(language, 'shortDescription', e.target.value)} /></div><div><Label htmlFor="translated-description">Utfyllende beskrivelse</Label><Textarea id="translated-description" rows={6} value={content.translations[language].description} onChange={(e) => updateTranslation(language, 'description', e.target.value)} /></div><div><Label htmlFor="translated-practical">Praktisk informasjon</Label><Textarea id="translated-practical" rows={4} value={content.translations[language].practicalInfo} onChange={(e) => updateTranslation(language, 'practicalInfo', e.target.value)} /></div></div>{content.menu.length > 0 && <section><h3 className="font-display text-xl mb-4">Menytekster – {LANGUAGE[language]}</h3><div className="space-y-4">{content.menu.map((item) => <div key={item.id} className="rounded-lg border border-border p-4 grid md:grid-cols-2 gap-4"><div><Label htmlFor={`${item.id}-${language}-name`}>Navn</Label><Input id={`${item.id}-${language}-name`} value={item.translations[language].name} onChange={(e) => updateContent({ ...content, menu: content.menu.map((entry) => entry.id === item.id ? { ...entry, translations: { ...entry.translations, [language]: { ...entry.translations[language], name: e.target.value } } } : entry) })} /></div><div><Label htmlFor={`${item.id}-${language}-description`}>Beskrivelse</Label><Textarea id={`${item.id}-${language}-description`} value={item.translations[language].description} onChange={(e) => updateContent({ ...content, menu: content.menu.map((entry) => entry.id === item.id ? { ...entry, translations: { ...entry.translations, [language]: { ...entry.translations[language], description: e.target.value } } } : entry) })} /></div></div>)}</div></section>}</div>}
          {tab === 'preview' && <div className="space-y-3">{returnTab && returnTab.tab !== 'preview' && <Button type="button" variant="outline" size="sm" onClick={backToEditing}><ArrowLeft /> Tilbake til {TABS.find((t) => t.id === returnTab.tab)?.label.toLowerCase()}</Button>}<FoodPreview mode={historyPreview ? 'history' : dirty ? 'unsaved' : version ? 'draft' : 'published'} snapshot={historyPreview?.content ?? snapshot} venue={historyPreview ? venueFromSnapshot(historyPreview.content, selectedSlug) : content} /></div>}
          {tab === 'history' && <div className="space-y-3"><p className="text-sm text-muted-foreground">Publiserte versjoner er uforanderlige. Gjenoppretter du en eldre versjon, lagres den som en ny versjon og vises på alle språk.</p>{revisions.map((revision) => <article key={revision.id} className="rounded-lg border border-border p-4 flex flex-wrap items-center gap-3" data-revision-id={revision.id}><History className="text-muted-foreground" /><div className="min-w-0 flex-1"><h3 className="font-semibold">{revision.kind === 'import' ? 'Første import' : revision.kind === 'rollback' ? 'Tilbakeføring' : `Publisering av ${snapshot.venues.find((v) => v.slug === revision.venue_slug)?.translations.no.name ?? 'serveringssted'}`}</h3><p className="text-sm text-muted-foreground">{new Date(revision.created_at).toLocaleString('nb-NO')} · {revision.created_by === userId ? userEmail : revision.created_by ? 'Annen matredaktør' : 'Systemimport'}</p><p className="text-xs mt-1">{revision.id === snapshot.revisionId ? 'Gjeldende publiserte versjon' : revision.status === 'failed' ? 'Publiseringen ble ikke fullført – denne versjonen ble aldri synlig' : revision.status === 'publishing' ? 'Publisering pågår' : 'Tidligere publisert versjon'}</p></div><Button size="sm" variant="outline" onClick={() => { setHistoryPreview(revision); setTab('preview'); }}><Eye /> Forhåndsvis</Button>{revision.status === 'published' && revision.id !== snapshot.revisionId && <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setRollbackId(revision.id)}>Gjenopprett</Button>}</article>)}</div>}
        </div>
        <div data-sticky-actions className={`${typing ? 'static' : 'sticky bottom-0'} z-30 -mx-4 md:-mx-6 mt-8 -mb-4 md:-mb-6 rounded-b-xl border-t border-border bg-card/95 backdrop-blur px-4 md:px-6 py-3`} role="region" aria-label="Handlinger for kladden">
          {lastError && <div role="alert" className="mb-3 flex items-start gap-2 rounded-md border border-destructive/60 bg-destructive/10 p-3 text-sm" data-food-error={lastError.kind}><AlertTriangle className="mt-0.5 shrink-0 text-destructive" aria-hidden="true" /><div className="flex-1"><strong className="block">{lastError.title}</strong>{lastError.description}{lastError.kind === 'session' && <> <a className="underline underline-offset-4 font-semibold" href="/admin/login/" target="_blank" rel="noopener">Logg inn på nytt i en ny fane</a></>}</div><Button type="button" size="sm" variant="ghost" onClick={() => setLastError(null)} aria-label="Lukk feilmeldingen"><XCircle /></Button></div>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="flex-1 min-w-[12rem] text-xs leading-5" aria-live="polite">
              <strong className={dirty ? 'text-destructive' : ''}>{dirty ? 'Ulagrede endringer' : version ? 'Kladd lagret' : 'Ingen endringer'}</strong>
              {lastSaved && <span className="text-muted-foreground"> · Sist lagret {new Date(lastSaved).toLocaleString('nb-NO', { dateStyle: 'short', timeStyle: 'short' })}</span>}
              <span className="text-muted-foreground"> · {statusText}</span>
              {validationIssues.length > 0 && <span className="block text-destructive">{validationIssues.length === 1 ? '1 feil i åpningstidene' : `${validationIssues.length} feil i åpningstidene`} – se fanen Åpningstider</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy !== null || (!dirty && version === 0)} onClick={() => setDiscardConfirm(true)}><Trash2 /> Forkast endringer</Button>
              <Button size="sm" variant="outline" disabled={busy !== null || (!dirty && version === 0)} onClick={() => void saveDraft()}><Save /> Lagre kladd</Button>
              <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => openPreview()}><Eye /> Forhåndsvis</Button>
              <Button size="sm" disabled={busy !== null || dirty || version === 0 || publishState?.status === 'publishing'} title={dirty ? 'Lagre kladden før du publiserer' : version === 0 ? 'Det er ingen kladd å publisere' : undefined} onClick={() => setPublishConfirm(true)}>Publiser</Button>
            </div>
          </div>
        </div>
      </section>

      {isFullAdmin(roles) && <section aria-labelledby="food-access-heading" className="mt-10 rounded-xl border border-border bg-card p-5">
        <h2 id="food-access-heading" className="font-display text-2xl font-semibold">Matredaktørtilgang</h2>
        <p className="text-sm text-muted-foreground mt-1">Kun administratorer ser dette. En matredaktør kan bare redigere Mat og drikke – ikke arrangementer eller resten av nettstedet.</p>
        <p className="text-sm mt-2">Personen får en personlig e-post med en lenke som varer i 24 timer, velger eget passord, setter opp tofaktor og logger inn på /admin/login/. Finnes kontoen allerede, sendes ingen lenke; rollen legges bare til.</p>
        {inviteDelivery === 'simulated' && <p className="mt-2 inline-block rounded-md border border-secondary/50 bg-secondary/10 px-2 py-1 text-xs font-semibold" data-invite-simulated>Testmiljø: invitasjoner registreres, men ingen e-post sendes.</p>}
        <div className="mt-4 flex flex-wrap items-end gap-3"><div className="min-w-[min(100%,280px)] flex-1"><Label htmlFor="invite-email">Personlig e-postadresse</Label><Input id="invite-email" type="email" autoComplete="off" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} /></div><Button disabled={busy !== null || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())} onClick={() => void invite(inviteEmail.trim())}><UserPlus /> Send invitasjon</Button></div>
        <ul className="mt-5 space-y-2">{editors.map((editor) => <li key={editor.userId} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3" data-editor-status={editor.status}><div className="flex-1 min-w-[12rem]"><span className="block">{editor.email ?? 'Ukjent konto'}</span><span className="text-xs text-muted-foreground">{editor.status ? EDITOR_STATUS[editor.status] : 'Status ukjent'}{editor.status === 'active' || editor.status === 'confirmed_never_signed_in' ? ` · ${editor.mfa ? 'Tofaktor registrert' : 'Tofaktor ikke registrert'}` : ''}</span></div>{(editor.status === 'invited' || editor.status === 'invitation_expired') && editor.email && <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void invite(editor.email!, true)}><Send /> Send ny invitasjon</Button>}<Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setRevokeTarget(editor)}>Fjern matredaktørtilgang</Button></li>)}</ul>
        {editors.length === 0 && <p className="mt-4 text-sm text-muted-foreground">Ingen matredaktører er registrert.</p>}
      </section>}

      <AlertDialog open={publishConfirm} onOpenChange={setPublishConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{TEST_ENVIRONMENT ? 'Publiser endringene i testmiljøet?' : 'Publiser endringene på bjorli.no?'}</AlertDialogTitle><AlertDialogDescription asChild><div><p className="mb-3">Én samlet jobb bygger Mat og drikke og Åpningstider på alle seks språk fra samme versjon.</p><ul className="list-disc pl-5 space-y-1">{changes.map((change) => <li key={change}>{change}</li>)}</ul></div></AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Avbryt</AlertDialogCancel><AlertDialogAction onClick={() => void publish()}>Bekreft publisering</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      <AlertDialog open={discardConfirm} onOpenChange={setDiscardConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Forkast endringene?</AlertDialogTitle><AlertDialogDescription>Kladden for dette serveringsstedet fjernes. Publisert innhold og andre steders kladder påvirkes ikke.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Avbryt</AlertDialogCancel><AlertDialogAction onClick={() => void discard()}>Forkast kladd</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      <AlertDialog open={rollbackId !== null} onOpenChange={(open) => { if (!open) setRollbackId(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Gjenopprette denne matversjonen?</AlertDialogTitle><AlertDialogDescription>Priser, åpningstider, tekster, bilder og PDF-referanser fra valgt versjon bygges som en ny versjon på alle språk. Historikken og andre sider påvirkes ikke.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Avbryt</AlertDialogCancel><AlertDialogAction onClick={() => void rollback()}>Bekreft tilbakeføring</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      <AlertDialog open={removalNotice !== null} onOpenChange={(open) => { if (!open) setRemovalNotice(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Kontroller åpningstidene før du lagrer</AlertDialogTitle><AlertDialogDescription asChild><div><p className="mb-3">Endringen gjør at disse tidligere registrerte åpningstidene ikke lenger gjelder:</p><ul className="list-disc pl-5 space-y-1">{(removalNotice ?? []).map((line) => <li key={line}>{line}</li>)}</ul><p className="mt-3">Det lagres bare som kladd. Besøkende ser ingenting før du publiserer.</p></div></AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Gå tilbake og endre</AlertDialogCancel><AlertDialogAction onClick={() => void saveDraft(true)}>Lagre kladden likevel</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      <AlertDialog open={revokeTarget !== null} onOpenChange={(open) => { if (!open) setRevokeTarget(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Fjerne matredaktørtilgang?</AlertDialogTitle><AlertDialogDescription>{revokeTarget?.email ?? 'Kontoen'} mister tilgangen til Mat og drikke ved neste handling, også i en åpen økt. Kontoen og eventuelle andre roller beholdes.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Avbryt</AlertDialogCancel><AlertDialogAction onClick={() => revokeTarget && void revoke(revokeTarget.userId)}>Fjern tilgangen</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      {busy === 'publish' || busy === 'rollback' ? <div className="fixed bottom-4 right-4 rounded-lg bg-primary text-primary-foreground p-4 shadow-lg" role="status"><Loader2 className="animate-spin inline mr-2" /> Publisering pågår …</div> : null}
    </div>
  );
}
