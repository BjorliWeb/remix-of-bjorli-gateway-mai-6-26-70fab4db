// Webcam 7 (right lens) archive processing — pure state transitions.
// Node/Deno-safe, no I/O: the Edge Function (after approval) downloads, hashes,
// classifies and uploads; this module only decides WHAT to process and HOW the
// webcam 7 state changes. Webcam 6 is not touched here: it keeps its own
// newest-frame-only logic and its own state row.

export interface SourceItem {
  key: string; // "yyyymmdd/hhmmss-xxxxxx" (UTC, sortable)
  url: string;
}

export interface RetryEntry extends SourceItem {
  attempts: number;
}

export interface PublishedRight {
  key: string;
  hash: string;
  path: string;
  capturedAt: string; // ISO
  timeSource: 'captured' | 'fetched';
}

export interface Cam7State {
  /** Highest key handed out for processing (global progress marker). */
  cursorKey: string | null;
  /** Keys that reached a final outcome (bounded, newest kept). */
  doneKeys: string[];
  /** Transient failures waiting for another attempt (bounded). */
  retry: RetryEntry[];
  current: PublishedRight | null;
  previous: PublishedRight | null;
}

export const LIMITS = {
  maxItemsPerRun: 6, // uploads arrive every 10 min, so 6 covers an hour of backlog per run
  maxAttempts: 3,
  maxRetryEntries: 20,
  maxDoneKeys: 300,
  /** Keys older than this are dropped from retry: webcam.io archive was observed to
   *  keep >= 7 days, but the source list is only read 3 h back. */
  retryWindowMs: 3 * 60 * 60_000,
};

export const EMPTY_STATE: Cam7State = { cursorKey: null, doneKeys: [], retry: [], current: null, previous: null };

const keyToMs = (key: string) => {
  const m = key.match(/^(\d{4})(\d{2})(\d{2})\/(\d{2})(\d{2})(\d{2})-/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : NaN;
};

/** Which source items to process this run, oldest first. */
export function planRun(list: SourceItem[], state: Cam7State, nowMs: number, lim = LIMITS): SourceItem[] {
  const done = new Set(state.doneKeys);
  const retryKeys = new Set(state.retry.map((r) => r.key));
  const fresh = list.filter(
    (it) => (state.cursorKey === null || it.key > state.cursorKey) && !done.has(it.key) && !retryKeys.has(it.key),
  );
  const retries = state.retry.filter((r) => nowMs - keyToMs(r.key) <= lim.retryWindowMs);
  const all = [...retries.map(({ key, url }) => ({ key, url })), ...fresh];
  const seen = new Set<string>();
  return all
    .filter((it) => (seen.has(it.key) ? false : (seen.add(it.key), true)))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .slice(0, lim.maxItemsPerRun);
}

export type Outcome =
  | { kind: 'transient_error'; error: string } // network / 5xx / timeout: try again later
  | { kind: 'permanent_error'; error: string } // unknown format, not a JPEG, too big
  | { kind: 'not_right'; hash: string; reason: string }
  | { kind: 'right'; hash: string; path: string; capturedAt: string; timeSource: 'captured' | 'fetched' };

export interface ApplyResult {
  state: Cam7State;
  /** 'published' only when webcam 7 shows a new image afterwards. */
  effect: 'published' | 'duplicate' | 'older_than_current' | 'rejected' | 'queued_retry' | 'dropped' | 'error';
}

/**
 * Apply one processed item. The upload of `path` must already be complete
 * before calling this with a 'right' outcome, so state never points at a
 * missing file.
 */
export function applyOutcome(state: Cam7State, item: SourceItem, out: Outcome, lim = LIMITS): ApplyResult {
  const cursorKey = state.cursorKey === null || item.key > state.cursorKey ? item.key : state.cursorKey;
  const retryWithout = state.retry.filter((r) => r.key !== item.key);
  const markDone = (s: Cam7State): Cam7State => ({
    ...s,
    cursorKey,
    retry: retryWithout,
    doneKeys: [...s.doneKeys.filter((k) => k !== item.key), item.key].slice(-lim.maxDoneKeys),
  });

  if (out.kind === 'transient_error') {
    const prev = state.retry.find((r) => r.key === item.key);
    const attempts = (prev?.attempts ?? 0) + 1;
    if (attempts >= lim.maxAttempts) return { state: markDone(state), effect: 'dropped' };
    const retry = [...retryWithout, { ...item, attempts }].slice(-lim.maxRetryEntries);
    return { state: { ...state, cursorKey, retry }, effect: 'queued_retry' };
  }
  if (out.kind === 'permanent_error') return { state: markDone(state), effect: 'error' };
  if (out.kind === 'not_right') return { state: markDone(state), effect: 'rejected' };

  const cur = state.current;
  if (cur && (out.hash === cur.hash || item.key === cur.key)) return { state: markDone(state), effect: 'duplicate' };
  if (cur && item.key < cur.key) return { state: markDone(state), effect: 'older_than_current' };
  const next: PublishedRight = {
    key: item.key,
    hash: out.hash,
    path: out.path,
    capturedAt: out.capturedAt,
    timeSource: out.timeSource,
  };
  return { state: { ...markDone(state), current: next, previous: cur }, effect: 'published' };
}

/** Run a whole batch with an injected processor (used by tests and the Edge Function). */
export async function runBatch(
  list: SourceItem[],
  state: Cam7State,
  nowMs: number,
  process: (it: SourceItem) => Promise<Outcome>,
  lim = LIMITS,
) {
  let s = state;
  const effects: { key: string; effect: ApplyResult['effect'] }[] = [];
  for (const it of planRun(list, s, nowMs, lim)) {
    let out: Outcome;
    try {
      out = await process(it);
    } catch (e) {
      out = { kind: 'transient_error', error: e instanceof Error ? e.message : 'unknown' };
    }
    const r = applyOutcome(s, it, out, lim);
    s = r.state;
    effects.push({ key: it.key, effect: r.effect });
  }
  return { state: s, effects };
}
