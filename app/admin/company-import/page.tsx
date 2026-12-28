'use client';
// app/admin/company-import/page.tsx
// Paste up to 25,000 career page URLs at once → auto-detects ATS → pulls all jobs.
// The page is engineered to handle 10k+ URLs without melting the browser:
//   - concurrent worker pool (8 in-flight at a time) instead of a serial loop
//   - batched setState (per-entry patches flushed every 250ms) so 10k results
//     don't trigger 10k full re-renders
//   - memoised filtered list + stats (cuts O(n) scans on every keystroke)
//   - render cap on the table (only the first MAX_RENDERED_ROWS show) so the
//     DOM stays small; filter/search the list to drill in
//   - localStorage persistence so a browser refresh resumes the scrape
import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Zap, CheckCircle, XCircle, RefreshCw,
  Download, Trash2, Play, Pause, ChevronDown, ChevronRight,
  Database, History, Clock, Layers,
  CloudUpload,
} from 'lucide-react';
import { Badge, Container, EmptyState, PageHeader } from '@/components/ui/primitives';
import { Button, Spinner } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { DocumentArt, SearchArt } from '@/components/brand/Illustrations';
import {
  Count, SearchInput, SectionCard, Segmented, SegmentedButton, StatTile, TableCard, ToolbarSelect,
} from '../_components/admin-ui';
// Import from the client-safe detection module — lib/ats-engine pulls in
// puppeteer-core / @sparticuz/chromium for its server-side render fallback,
// which would bloat the admin bundle and break webpack on the browser.
import { detectATSFromUrl, type ATSPlatform } from '@/lib/ats-detect';
import { useUIStore } from '@/lib/store';

type DetectStatus = 'pending' | 'detecting' | 'ready' | 'fetching' | 'done' | 'error' | 'skipped';

interface CompanyEntry {
  id: string;
  url: string;
  name?: string;
  platform: ATSPlatform | 'unknown';
  slug: string;
  apiEndpoint: string | null;
  confidence: 'high' | 'medium' | 'low' | null;
  status: DetectStatus;
  jobCount: number;
  error?: string;
  expanded: boolean;
  jobs?: any[];       // all jobs (full list, not sliced)
  jobsPreview?: any[]; // first 10 for display
}

interface ScrapeHistoryEntry {
  id: string;
  date: string;
  totalCompanies: number;
  totalJobs: number;
  inserted: number;
  skipped: number;
  platforms: Record<string, number>;
}

const HISTORY_KEY = 'rj44-scrape-history';
// Throttled snapshot of the current import session — lets the user refresh
// the browser without losing their place. We strip the heavy `jobs` arrays
// before persisting (a finished 10k-company scrape would be tens of MB
// otherwise and exceed the localStorage quota).
const IMPORT_STATE_KEY = 'rj44-scrape-state-v1';

// Tunables. Higher concurrency = faster scrape but more memory + more risk
// of getting rate-limited by individual ATSes. 8 has been a comfortable
// ceiling in practice; bump if you trust the ATSes you're hitting.
const URL_LIMIT          = 25_000;
const MAX_RENDERED_ROWS  = 300;   // table caps at this; use filters to drill in
const FETCH_CONCURRENCY  = 8;
const SAVE_CONCURRENCY   = 3;
const SAVE_BATCH_SIZE    = 500;
const STATE_FLUSH_MS     = 250;   // batched setEntries cadence

// A batch hitting the API's 60s lambda ceiling (or any platform-level
// failure) comes back as a plain-text/HTML error page, not JSON — a bare
// `res.json()` on that throws "Unexpected token '<'/'A'... is not valid
// JSON", which is meaningless to whoever's driving the import. Read the body
// as text first so failures surface the actual HTTP status + a snippet of
// what came back instead of a raw parser error.
async function readJsonResponse(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    const snippet = text.trim().slice(0, 160) || res.statusText || 'empty response';
    throw new Error(`Server returned HTTP ${res.status} (non-JSON): ${snippet}`);
  }
}

const PLATFORM_META: Record<string, { label: string }> = {
  greenhouse:      { label: 'Greenhouse' },
  lever:           { label: 'Lever' },
  ashby:           { label: 'Ashby' },
  workable:        { label: 'Workable' },
  recruitee:       { label: 'Recruitee' },
  workday:         { label: 'Workday' },
  smartrecruiters: { label: 'SmartRecruiters' },
  // ── "20 more" batch ──────────────────────────────────────────────────
  personio:        { label: 'Personio' },
  bamboohr:        { label: 'BambooHR' },
  jazzhr:          { label: 'JazzHR' },
  breezy:          { label: 'Breezy' },
  comeet:          { label: 'Comeet' },
  jobvite:         { label: 'Jobvite' },
  icims:           { label: 'iCIMS' },
  recruiterbox:    { label: 'Recruiterbox' },
  jobscore:        { label: 'JobScore' },
  zohorecruit:     { label: 'Zoho Recruit' },
  teamtailor:      { label: 'Teamtailor' },
  manatal:         { label: 'Manatal' },
  pinpoint:        { label: 'Pinpoint' },
  jobadder:        { label: 'JobAdder' },
  talentlyft:      { label: 'TalentLyft' },
  heyrecruit:      { label: 'Heyrecruit' },
  vivahr:          { label: 'VivaHR' },
  polymer:         { label: 'Polymer' },
  taleo:           { label: 'Taleo' },
  successfactors:  { label: 'SuccessFactors' },
  // ── "25 more" batch ──────────────────────────────────────────────────
  bullhorn:        { label: 'Bullhorn' },
  crelate:         { label: 'Crelate' },
  newton:          { label: 'Newton' },
  cornerstone:     { label: 'Cornerstone' },
  ukgpro:          { label: 'UKG Pro' },
  adp:             { label: 'ADP' },
  paylocity:       { label: 'Paylocity' },
  loxo:            { label: 'Loxo' },
  vincere:         { label: 'Vincere' },
  avature:         { label: 'Avature' },
  eightfold:       { label: 'Eightfold' },
  phenom:          { label: 'Phenom' },
  beamery:         { label: 'Beamery' },
  hireology:       { label: 'Hireology' },
  clearcompany:    { label: 'ClearCompany' },
  hrpartner:       { label: 'HrPartner' },
  recooty:         { label: 'Recooty' },
  skeeled:         { label: 'Skeeled' },
  hibob:           { label: 'HiBob' },
  pcrecruiter:     { label: 'PCRecruiter' },
  catsone:         { label: 'CATS One' },
  recruitcrm:      { label: 'Recruit CRM' },
  sagepeople:      { label: 'Sage People' },
  workzoom:        { label: 'Workzoom' },
  hireserve:       { label: 'Hireserve' },
  unknown:         { label: 'Unknown' },
};

// Curated preset of ATS URLs that actually return jobs as of writing.
// Greenhouse + Ashby are the most reliable. Lever/Workable are spotty —
// many of their customers have migrated to other ATSs but the slug remains.
// If you want to add more, paste your own URLs and click Detect ATS.
const PRESET_COMPANIES = `https://boards.greenhouse.io/anthropic
https://boards.greenhouse.io/stripe
https://boards.greenhouse.io/figma
https://boards.greenhouse.io/notion
https://boards.greenhouse.io/vercel
https://boards.greenhouse.io/linear
https://boards.greenhouse.io/retool
https://boards.greenhouse.io/airbnb
https://boards.greenhouse.io/discord
https://boards.greenhouse.io/scale
https://boards.greenhouse.io/openai
https://boards.greenhouse.io/databricks
https://boards.greenhouse.io/instacart
https://boards.greenhouse.io/duolingo
https://boards.greenhouse.io/coinbase
https://boards.greenhouse.io/dropbox
https://boards.greenhouse.io/asana
https://boards.greenhouse.io/clickup
https://boards.greenhouse.io/affirm
https://boards.greenhouse.io/whatnot
https://jobs.ashbyhq.com/cohere
https://jobs.ashbyhq.com/mistral
https://jobs.ashbyhq.com/posthog
https://jobs.ashbyhq.com/replicate
https://jobs.ashbyhq.com/perplexity
https://jobs.ashbyhq.com/clay
https://jobs.ashbyhq.com/granola
https://jobs.lever.co/palantir
https://jobs.lever.co/leadgenius
https://jobs.lever.co/octopusdeploy`.trim();

export default function CompanyImportPage() {
  const { toast } = useUIStore();
  const [rawInput, setRawInput] = useState(PRESET_COMPANIES);
  const [entries, setEntries] = useState<CompanyEntry[]>([]);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [totalImported, setTotalImported] = useState(0);
  const [filterPlatform, setFilterPlatform] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQ, setSearchQ] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<{ inserted: number; skipped: number; failed: number } | null>(null);
  const [activeTab, setActiveTab] = useState<'import' | 'history'>('import');
  const [history, setHistory] = useState<ScrapeHistoryEntry[]>([]);
  const pauseRef = useRef(false);
  const abortRef = useRef(false);

  // ── Refs used by the worker pool + state batching ──────────────────────
  // entriesRef mirrors `entries` so the in-flight fetch workers can see the
  // freshest state without forcing them into a setEntries closure on every
  // tick. pendingPatchesRef accumulates per-entry updates and flushes via
  // a single setEntries call every STATE_FLUSH_MS so 10k results don't
  // trigger 10k full re-renders.
  const entriesRef        = useRef<CompanyEntry[]>([]);
  const pendingPatchesRef = useRef<Map<string, Partial<CompanyEntry>>>(new Map());
  const flushTimerRef     = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [resumePrompt, setResumePrompt] = useState<{ count: number } | null>(null);

  // Keep entriesRef in sync so workers always see the live list.
  useEffect(() => { entriesRef.current = entries; }, [entries]);

  // Schedule a batched flush. Multiple callers within STATE_FLUSH_MS coalesce
  // into one setEntries pass — O(n) instead of O(n) per worker callback.
  const queuePatch = useCallback((id: string, patch: Partial<CompanyEntry>) => {
    const map = pendingPatchesRef.current;
    map.set(id, { ...(map.get(id) ?? {}), ...patch });
    if (flushTimerRef.current) return;
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      const patches = pendingPatchesRef.current;
      if (patches.size === 0) return;
      pendingPatchesRef.current = new Map();
      setEntries(prev => prev.map(e => {
        const p = patches.get(e.id);
        return p ? { ...e, ...p } : e;
      }));
    }, STATE_FLUSH_MS);
  }, []);

  // Snapshot of the import session — heavy job payloads stripped so the
  // record fits in localStorage even for a 10k scrape. We persist URL + id
  // + status + counts so the user can refresh and resume from where they
  // left off (the actual jobs[] will be re-fetched when they click Resume).
  const persistState = useCallback((toPersist: CompanyEntry[]) => {
    try {
      const slim = toPersist.map(e => ({
        id: e.id, url: e.url, name: e.name, platform: e.platform, slug: e.slug,
        apiEndpoint: e.apiEndpoint, confidence: e.confidence,
        status: e.status, jobCount: e.jobCount, error: e.error,
      }));
      localStorage.setItem(IMPORT_STATE_KEY, JSON.stringify({
        at: Date.now(),
        entries: slim,
      }));
    } catch {
      // localStorage quota or serialization — non-fatal, just skip this snapshot.
    }
  }, []);

  // Load scrape history + offer to resume any in-flight import.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY);
      if (stored) setHistory(JSON.parse(stored));
    } catch {}
    try {
      const snap = localStorage.getItem(IMPORT_STATE_KEY);
      if (snap) {
        const parsed = JSON.parse(snap);
        const arr: CompanyEntry[] = Array.isArray(parsed?.entries) ? parsed.entries : [];
        const unfinished = arr.filter(e => e.status === 'fetching' || e.status === 'ready');
        if (unfinished.length > 0) setResumePrompt({ count: unfinished.length });
        // Stash the parsed snapshot on the window so the Resume click below
        // can grab it without a second localStorage read.
        (window as any).__rj44_import_snapshot = arr;
      }
    } catch {}
  }, []);

  // Snapshot the session every time entries change — throttled so a fast
  // sequence of patches doesn't thrash localStorage. We rely on the natural
  // batching of STATE_FLUSH_MS (entries only changes after a flush).
  useEffect(() => {
    if (entries.length === 0) return;
    persistState(entries);
  }, [entries, persistState]);

  function resumeFromSnapshot() {
    const snap: CompanyEntry[] | undefined = (window as any).__rj44_import_snapshot;
    if (!snap) { setResumePrompt(null); return; }
    // Reset 'fetching' rows back to 'ready' so the worker pool re-picks them.
    const restored = snap.map(e => ({
      ...e,
      status: (e.status === 'fetching' ? 'ready' : e.status) as DetectStatus,
      expanded: false,
      jobs: [],
    }));
    setEntries(restored);
    setResumePrompt(null);
  }

  function discardSnapshot() {
    try { localStorage.removeItem(IMPORT_STATE_KEY); } catch {}
    delete (window as any).__rj44_import_snapshot;
    setResumePrompt(null);
  }

  // Parse URLs from input (handles newlines, commas, spaces, tabs).
  // The cap is generous — 25k URLs is the realistic ceiling before browser
  // JSON parsing and DOM rendering start to bite even with the optimisations
  // below.
  function parseUrls(raw: string): string[] {
    return raw
      .split(/[\n,\t]+/)
      .map(u => u.trim())
      .filter(u => u.startsWith('http') && u.length > 10)
      .slice(0, URL_LIMIT);
  }

  // Step 1: Detect all platforms instantly (no HTTP)
  function detectAll() {
    const urls = parseUrls(rawInput);
    if (!urls.length) return;

    const detected: CompanyEntry[] = urls.map(url => {
      const d = detectATSFromUrl(url);
      // A pasted job detail URL ends in a posting ID. Show the detected board
      // instead so an admin can see which employer's full feed will be read.
      const name = d?.slug ? (d.platform === 'ashby' ? decodeURIComponent(d.slug) : d.slug) :
        (url.split('/').slice(-1)[0] || url.split('/').slice(-2)[0]);
      return {
        id: Math.random().toString(36).slice(2),
        url,
        name: name || url,
        platform: d?.platform ?? 'unknown',
        slug: d?.slug ?? '',
        apiEndpoint: d?.apiEndpoint ?? null,
        confidence: d?.confidence ?? null,
        // Mark every parsed URL as 'ready' so it shows up in the Fetch All
        // queue — even URLs we couldn't ATS-detect from the URL alone get
        // a second chance via HTML scrape on the backend.
        status: 'ready',
        jobCount: 0,
        expanded: false,
        jobs: [],
      };
    });
    setEntries(detected);
  }

  // Step 2: Fetch jobs from all detected entries.
  // Worker-pool design: FETCH_CONCURRENCY async loops share a single index
  // counter, each pulling the next eligible entry from entriesRef. That's
  // real concurrency (8 in-flight requests) rather than a serial loop with
  // a sleep between batches. Every per-entry update goes through queuePatch
  // so 10k workers don't trigger 10k full setEntries calls.
  //
  // We also process status='pending' entries (URLs whose ATS couldn't be
  // detected from the URL alone, e.g. fireworks.ai/careers). The backend
  // /api/ats?url= path fetches the HTML and finds embedded ATS links so
  // unknown URLs often still resolve to jobs.
  async function fetchAll() {
    if (running) { pauseRef.current = !pauseRef.current; setPaused(p => !p); return; }
    setRunning(true);
    setPaused(false);
    abortRef.current = false;
    pauseRef.current = false;

    // Snapshot the eligible-to-fetch ids from the current list. Workers walk
    // this fixed queue rather than re-scanning entries on every iteration.
    const queue = entriesRef.current
      .filter(e => e.status === 'ready' || e.status === 'error' || e.status === 'pending')
      .map(e => e.id);
    let cursor = 0;
    const nextId = (): string | null => {
      if (abortRef.current) return null;
      if (cursor >= queue.length) return null;
      return queue[cursor++];
    };

    async function processOne(entryId: string) {
      // Re-read the latest version of the row from entriesRef in case a
      // resume-from-snapshot or other side-channel updated it.
      const live = entriesRef.current.find(e => e.id === entryId);
      if (!live) return;

      queuePatch(entryId, { status: 'fetching' });

      try {
        const params = live.platform !== 'unknown' && live.slug
          ? `/api/ats?platform=${live.platform}&slug=${live.slug}`
          : `/api/ats?url=${encodeURIComponent(live.url)}`;
        const res = await fetch(params);
        const data = await readJsonResponse(res);
        const allJobs = data.jobs ?? [];
        queuePatch(entryId, {
          status:   data.error ? 'error' : 'done',
          jobCount: data.total ?? allJobs.length,
          jobs:     allJobs,
          jobsPreview: allJobs.slice(0, 10),
          error:    data.error,
          platform: data.platform ?? live.platform,
          slug:     data.slug ?? live.slug,
        });
        if (!data.error && data.total > 0) {
          setTotalImported(t => t + (data.total ?? 0));
        }
      } catch (err: any) {
        queuePatch(entryId, { status: 'error', error: err.message ?? String(err) });
      }
    }

    async function worker() {
      while (true) {
        while (pauseRef.current) await sleep(300);
        if (abortRef.current) return;
        const id = nextId();
        if (id == null) return;
        await processOne(id);
      }
    }

    const workers = Array.from({ length: FETCH_CONCURRENCY }, () => worker());
    await Promise.all(workers);

    // Final flush in case the last batch of patches is still pending.
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
      const patches = pendingPatchesRef.current;
      pendingPatchesRef.current = new Map();
      if (patches.size > 0) {
        setEntries(prev => prev.map(e => {
          const p = patches.get(e.id);
          return p ? { ...e, ...p } : e;
        }));
      }
    }
    setRunning(false);
  }

  function stopAll() {
    abortRef.current = true;
    pauseRef.current = false;
    setPaused(false);
    setRunning(false);
  }

  function clearAll() {
    setEntries([]);
    setTotalImported(0);
    setRunning(false);
    setSaveResult(null);
    // Wipe the persisted snapshot so the resume prompt doesn't pop back up.
    try { localStorage.removeItem(IMPORT_STATE_KEY); } catch {}
  }

  async function saveAllToSupabase() {
    const doneEntries = entries.filter(e => e.status === 'done' && (e.jobs?.length ?? 0) > 0);
    if (doneEntries.length === 0) return;

    setSaving(true);
    setSaveResult(null);

    // Flatten and let the server dedup. migration_v25 restored the unique
    // index on apply_url, so /api/ats/save upserts on conflict — a posting
    // already in the DB comes back counted in `skipped`, not re-inserted.
    const allJobs = doneEntries.flatMap(e => e.jobs ?? []);

    try {
      // Batch into SAVE_BATCH_SIZE chunks, then run SAVE_CONCURRENCY chunks
      // in parallel. For a 50k-job scrape this drops save time from minutes
      // to ~30s while keeping the per-call payload below /api/ats/save's
      // 1000-jobs-per-batch hard limit.
      const batches: typeof allJobs[] = [];
      for (let i = 0; i < allJobs.length; i += SAVE_BATCH_SIZE) {
        batches.push(allJobs.slice(i, i + SAVE_BATCH_SIZE));
      }
      let totalInserted = 0;
      let totalSkipped  = 0;  // existing postings deduped on apply_url
      let totalFailed   = 0;  // rows that errored at the DB
      // Capture the first per-batch DB error message so a partial-success
      // run can still surface what went wrong on the dead rows. Before
      // this, a 70% insert / 30% trigger-bug run would show "X saved · Y
      // skipped" looking like dedup and hide the real defect.
      let firstPartial: string | null = null;
      // A single batch's request can blip (the API's 60s lambda ceiling
      // under DB load, a transient network error) without the DATA being
      // bad — retrying that one batch, rather than aborting every other
      // in-flight/queued batch, is the difference between losing 500 jobs
      // and losing all 90k of them. Batches that still fail after a retry
      // are counted, not fatal — the admin sees what got saved and can
      // re-run the save (already-saved jobs just dedupe as skipped).
      let failedBatches = 0;
      let firstBatchError: string | null = null;
      let cursor = 0;
      async function worker() {
        while (true) {
          const idx = cursor++;
          if (idx >= batches.length) return;
          const batch = batches[idx];
          let lastErr: string | null = null;
          let ok = false;
          for (let attempt = 0; attempt < 2 && !ok; attempt++) {
            try {
              const res = await fetch('/api/ats/save', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jobs: batch }),
              });
              const data = await readJsonResponse(res);
              if (!res.ok) { lastErr = data.error ?? `Failed to save jobs (HTTP ${res.status})`; continue; }
              totalInserted += data.inserted ?? 0;
              totalSkipped  += data.skipped  ?? 0;
              totalFailed   += data.failed   ?? 0;
              if (!firstPartial && data.partial_error) firstPartial = data.partial_error;
              ok = true;
            } catch (err: any) {
              lastErr = err.message ?? 'Network error';
            }
          }
          if (!ok) {
            failedBatches++;
            if (!firstBatchError) firstBatchError = lastErr;
          }
        }
      }
      await Promise.all(Array.from({ length: SAVE_CONCURRENCY }, () => worker()));

      if (failedBatches > 0) {
        const lostJobs = failedBatches * SAVE_BATCH_SIZE;
        toast(
          `${failedBatches} of ${batches.length} batches failed to save even after a retry ` +
          `(~${lostJobs} jobs, first error: ${firstBatchError}). ` +
          `${totalInserted} jobs from the other batches saved fine. Click "Save" again to retry; ` +
          `already-saved jobs are skipped as duplicates.`,
          'error', 12000,
        );
      }
      // Partial-failure path: show the DB error message so the admin
      // doesn't silently lose rows thinking they were just dedup'd.
      // `failed` is the count of rows that errored at the DB — distinct
      // from `skipped`, which is existing postings deduped on apply_url.
      if (firstPartial && totalFailed > 0) {
        toast(`Imported ${totalInserted}, ${totalFailed} failed at DB. First error: ${firstPartial}`, 'warning', 12000);
      }
      const result = { inserted: totalInserted, skipped: totalSkipped, failed: totalFailed };
      setSaveResult(result);

      // Persist to scrape history
      const historyEntry: ScrapeHistoryEntry = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        totalCompanies: doneEntries.length,
        totalJobs: allJobs.length,
        inserted: totalInserted,
        skipped: totalSkipped,
        platforms: stats.byPlatform,
      };
      setHistory(prev => {
        const updated = [historyEntry, ...prev].slice(0, 50); // keep last 50
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(updated)); } catch {}
        return updated;
      });
    } catch (err: any) {
      toast(err.message ?? 'Failed to save jobs', 'error', 8000);
    } finally {
      setSaving(false);
    }
  }

  function toggleExpand(id: string) {
    setEntries(prev => prev.map(e => e.id === id ? { ...e, expanded: !e.expanded } : e));
  }

  function exportCSV() {
    const rows = [
      ['Company', 'Platform', 'Slug', 'Jobs', 'Status', 'URL'],
      ...entries.map(e => [e.name ?? '', e.platform, e.slug, e.jobCount, e.status, e.url]),
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'companies-import.csv';
    a.click();
  }

  // Single-pass aggregation — the old version did 26 separate .filter() walks
  // over `entries` plus three more for filtered/stats/progress. At 10k rows
  // that ran on every keystroke. Now it's one walk per entries change.
  const stats = useMemo(() => {
    let total = 0, detected = 0, done = 0, errors = 0, finished = 0, jobs = 0;
    const byPlatform: Record<string, number> = {
      greenhouse: 0, lever: 0, ashby: 0, workable: 0, recruitee: 0, workday: 0,
      smartrecruiters: 0, personio: 0, bamboohr: 0, jazzhr: 0, breezy: 0,
      comeet: 0, jobvite: 0, icims: 0, recruiterbox: 0, jobscore: 0,
      zohorecruit: 0, teamtailor: 0, manatal: 0, pinpoint: 0, jobadder: 0,
      talentlyft: 0, heyrecruit: 0, vivahr: 0, polymer: 0, taleo: 0,
      successfactors: 0,
      // "25 more" batch
      bullhorn: 0, crelate: 0, newton: 0, cornerstone: 0, ukgpro: 0, adp: 0,
      paylocity: 0, loxo: 0, vincere: 0, avature: 0, eightfold: 0, phenom: 0,
      beamery: 0, hireology: 0, clearcompany: 0, hrpartner: 0, recooty: 0,
      skeeled: 0, hibob: 0, pcrecruiter: 0, catsone: 0, recruitcrm: 0,
      sagepeople: 0, workzoom: 0, hireserve: 0,
      unknown: 0,
    };
    for (const e of entries) {
      total++;
      jobs += e.jobCount;
      if (e.platform !== 'unknown')                     detected++;
      if (e.status === 'done')                          done++;
      if (e.status === 'error')                         errors++;
      if (e.status === 'done' || e.status === 'error' || e.status === 'skipped') finished++;
      byPlatform[e.platform] = (byPlatform[e.platform] ?? 0) + 1;
    }
    return { total, detected, done, errors, finished, jobs, byPlatform };
  }, [entries]);

  const progress = stats.total > 0 ? Math.round((stats.finished / stats.total) * 100) : 0;

  const filtered = useMemo(() => {
    const needle = searchQ.trim().toLowerCase();
    return entries.filter(e => {
      if (filterPlatform !== 'all' && e.platform !== filterPlatform) return false;
      if (filterStatus   !== 'all' && e.status   !== filterStatus)   return false;
      if (needle && !e.url.toLowerCase().includes(needle) && !(e.name ?? '').toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [entries, searchQ, filterPlatform, filterStatus]);

  // Cap how many rows we actually render — DOM with 10k rows is unusably
  // janky even with virtualization libs. Filters + search are the way to
  // drill in past the cap.
  const visible = useMemo(() => filtered.slice(0, MAX_RENDERED_ROWS), [filtered]);
  const truncated = filtered.length > visible.length;

  return (
    <Container size="wide" className="py-6 sm:py-8">
      {/* Header */}
      <PageHeader
        title="Bulk company import"
        description="Paste direct employer career pages or ATS job links to import their public board listings."
        actions={
          /* Tab switcher */
          <Segmented label="Import view">
            <SegmentedButton active={activeTab === 'import'} onClick={() => setActiveTab('import')}>
              <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Import
            </SegmentedButton>
            <SegmentedButton active={activeTab === 'history'} onClick={() => setActiveTab('history')}>
              <History className="h-3.5 w-3.5" aria-hidden="true" /> History
              {history.length > 0 && <Count active={activeTab === 'history'}>{history.length}</Count>}
            </SegmentedButton>
          </Segmented>
        }
      />

      {/* History Tab */}
      {activeTab === 'history' && (
        <div>
          {history.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface shadow-card">
              <EmptyState
                art={<DocumentArt className="h-24" />}
                title="No scrape history yet"
                description="Run a scrape and save jobs to DB to see history here."
              />
            </div>
          ) : (
            <div className="space-y-3">
              <ul className="space-y-3">
                {history.map(h => (
                  <li key={h.id} className="rounded-lg border border-line bg-surface p-4 shadow-card">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                          <Clock className="h-4 w-4 text-ink-4" aria-hidden="true" />
                          {new Date(h.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {Object.entries(h.platforms).map(([p, count]) => count > 0 && (
                            <Badge key={p} tone="neutral" size="sm">
                              {PLATFORM_META[p]?.label ?? p}: <span className="tabular">{count}</span>
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <dl className="grid grid-cols-4 gap-4 text-center sm:gap-6">
                        <div className="flex flex-col-reverse">
                          <dt className="text-xs text-ink-3">Companies</dt>
                          <dd className="text-lg font-bold text-ink tabular">{h.totalCompanies}</dd>
                        </div>
                        <div className="flex flex-col-reverse">
                          <dt className="text-xs text-ink-3">Saved</dt>
                          <dd className="text-lg font-bold text-success-ink tabular">{h.inserted.toLocaleString()}</dd>
                        </div>
                        <div className="flex flex-col-reverse">
                          <dt className="text-xs text-ink-3">Skipped</dt>
                          <dd className="text-lg font-bold text-ink-3 tabular">{h.skipped.toLocaleString()}</dd>
                        </div>
                        <div className="flex flex-col-reverse">
                          <dt className="text-xs text-ink-3">Total jobs</dt>
                          <dd className="text-lg font-bold text-ink tabular">{h.totalJobs.toLocaleString()}</dd>
                        </div>
                      </dl>
                    </div>
                  </li>
                ))}
              </ul>
              <Button variant="danger" size="sm" onClick={() => {
                setHistory([]);
                try { localStorage.removeItem(HISTORY_KEY); } catch {}
              }} className="mt-2">
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Clear history
              </Button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'import' && (<>

      {/* Resume prompt — appears when a previous session was interrupted
          (browser closed mid-scrape, refreshed during fetch, etc). */}
      {resumePrompt && entries.length === 0 && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-warning/30 bg-warning-soft p-4">
          <CloudUpload className="h-5 w-5 shrink-0 text-warning-ink" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-sm text-warning-ink">
            Found an unfinished import — <span className="font-bold tabular">{resumePrompt.count.toLocaleString()} URLs</span> were still in progress.
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={resumeFromSnapshot} className="h-11 sm:h-9">
              Resume
            </Button>
            <Button size="sm" variant="secondary" onClick={discardSnapshot} className="h-11 sm:h-9">
              Discard
            </Button>
          </div>
        </div>
      )}

      {/* Input area */}
      {entries.length === 0 && (
        <SectionCard
          title="Paste career page URLs"
          icon={<CloudUpload />}
          iconTone="primary"
          actions={
            <span className="text-xs text-ink-3 tabular" aria-live="polite">
              {parseUrls(rawInput).length} URLs parsed
            </span>
          }
          className="mb-6"
        >
          <p id="import-urls-hint" className="mb-3 text-[13px] leading-relaxed text-ink-3">
            A Greenhouse, Lever or Ashby job link can identify its employer board. Check each role&apos;s
            hiring location before importing: remote does not always mean worldwide.
          </p>
          <Textarea
            id="import-urls"
            value={rawInput}
            onChange={e => setRawInput(e.target.value)}
            rows={12}
            aria-label="Career page or ATS URLs, one per line"
            aria-describedby="import-urls-hint"
            placeholder={`Paste employer career pages or ATS job links, one per line:\n\nhttps://boards.greenhouse.io/stripe\nhttps://jobs.lever.co/netflix\nhttps://jobs.ashbyhq.com/scale%20army%20careers/16907f84-05a5-4c06-98f5-eeceef3d1512\nhttps://apply.workable.com/algolia\nhttps://www.anthropic.com/careers\n...(up to ${URL_LIMIT.toLocaleString()} at a time)`}
            className="mb-4 min-h-[200px] resize-y font-mono leading-relaxed md:text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={detectAll}
              disabled={parseUrls(rawInput).length === 0}
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              Detect ATS ({parseUrls(rawInput).length} URLs)
            </Button>
            <Button variant="secondary" onClick={() => setRawInput('')}>
              Clear
            </Button>
          </div>

          {/* ATS reference */}
          <details className="group mt-6 border-t border-line pt-5">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-[13px] font-semibold text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface [&::-webkit-details-marker]:hidden">
              <ChevronRight className="h-4 w-4 text-ink-4 transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
              Supported ATS URL patterns
            </summary>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[
                { platform: 'greenhouse', pattern: 'boards.greenhouse.io/{company}', example: 'boards.greenhouse.io/stripe', count: '10,000+ companies' },
                { platform: 'lever', pattern: 'jobs.lever.co/{company}', example: 'jobs.lever.co/netflix', count: '5,000+ companies' },
                { platform: 'ashby', pattern: 'jobs.ashbyhq.com/{company}', example: 'jobs.ashbyhq.com/cohere', count: '3,000+ companies' },
                { platform: 'workable', pattern: 'apply.workable.com/{company}', example: 'apply.workable.com/algolia', count: '27,000+ companies' },
                { platform: 'recruitee', pattern: '{company}.recruitee.com', example: 'datadog.recruitee.com', count: '5,000+ companies' },
                { platform: 'workday',         pattern: '{tenant}.wd{n}.myworkdayjobs.com/{site}', example: 'nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite', count: '10,000+ companies' },
                { platform: 'smartrecruiters', pattern: 'careers.smartrecruiters.com/{company}',  example: 'careers.smartrecruiters.com/Bosch',                          count: '4,000+ companies' },
                { platform: 'personio',        pattern: '{company}.jobs.personio.de',             example: 'mistral.jobs.personio.de',                                  count: '8,000+ companies (EU)' },
                { platform: 'bamboohr',        pattern: '{company}.bamboohr.com/careers',         example: 'klue.bamboohr.com/careers',                                 count: '30,000+ companies' },
                { platform: 'jazzhr',          pattern: '{company}.applytojob.com',               example: 'acme.applytojob.com',                                       count: '6,000+ companies' },
                { platform: 'breezy',          pattern: '{company}.breezy.hr',                    example: 'acme.breezy.hr',                                            count: '10,000+ companies' },
                { platform: 'comeet',          pattern: 'comeet.com/jobs/{co}/{id}',              example: 'comeet.com/jobs/honeybook/14.00C',                          count: '~1,500 companies' },
                { platform: 'jobvite',         pattern: 'jobs.jobvite.com/careers/{company}',     example: 'jobs.jobvite.com/careers/zillow',                           count: '2,000+ companies' },
                { platform: 'icims',           pattern: 'careers-{company}.icims.com',            example: 'careers-yelp.icims.com',                                    count: '4,000+ companies' },
                { platform: 'recruiterbox',    pattern: '{company}.recruiterbox.com',             example: 'acme.recruiterbox.com',                                     count: '~3,000 companies' },
                { platform: 'jobscore',        pattern: 'careers.jobscore.com/careers/{co}',      example: 'careers.jobscore.com/careers/segment',                      count: '~1,000 companies' },
                { platform: 'zohorecruit',     pattern: '{company}.zohorecruit.com',              example: 'acme.zohorecruit.com',                                      count: '~5,000 companies' },
                { platform: 'teamtailor',      pattern: '{company}.teamtailor.com',               example: 'spotify.teamtailor.com',                                    count: '8,000+ companies' },
                { platform: 'manatal',         pattern: '{company}.manatal.com',                  example: 'acme.manatal.com',                                          count: '~2,000 companies' },
                { platform: 'pinpoint',        pattern: '{company}.pinpointhq.com',               example: 'acme.pinpointhq.com',                                       count: '~500 companies' },
                { platform: 'jobadder',        pattern: '{company}.jobadder.com',                 example: 'acme.jobadder.com',                                         count: '~5,000 companies' },
                { platform: 'talentlyft',      pattern: '{company}.talentlyft.com',               example: 'acme.talentlyft.com',                                       count: '~1,000 companies' },
                { platform: 'heyrecruit',      pattern: '{company}.heyrecruit.com',               example: 'acme.heyrecruit.com',                                       count: '~300 companies' },
                { platform: 'vivahr',          pattern: '{company}.vivahr.com',                   example: 'acme.vivahr.com',                                           count: '~1,500 companies' },
                { platform: 'polymer',         pattern: 'polymer.co/{company}',                   example: 'polymer.co/acme',                                           count: '~200 companies' },
                { platform: 'taleo',           pattern: '{co}.taleo.net/careersection/{site}',    example: 'oracle.taleo.net/careersection/2',                          count: 'Enterprise (Oracle)' },
                { platform: 'successfactors',  pattern: 'career{n}.successfactors.eu/career?company={co}', example: 'career4.successfactors.eu/career?company=acme',     count: 'Enterprise (SAP)' },
                // ── "25 more" batch ──────────────────────────────────────
                { platform: 'bullhorn',        pattern: '{agency}.bullhornstaffing.com',          example: 'acme.bullhornstaffing.com',                                 count: '~5,000 agencies' },
                { platform: 'crelate',         pattern: 'app.crelate.com/p/{slug}',               example: 'app.crelate.com/p/acme',                                    count: '~3,000 companies' },
                { platform: 'newton',          pattern: '{co}.iapplicants.com',                   example: 'acme.iapplicants.com',                                      count: '~2,000 companies' },
                { platform: 'cornerstone',     pattern: 'careers-{co}.csod.com',                  example: 'careers-acme.csod.com',                                     count: 'Enterprise (CSOD)' },
                { platform: 'ukgpro',          pattern: 'recruiting.ultipro.com/{co}',            example: 'recruiting.ultipro.com/ACM1001',                            count: 'Enterprise (UKG)' },
                { platform: 'adp',             pattern: 'workforcenow.adp.com/jobs/apply/...',    example: 'workforcenow.adp.com/jobs/apply/posting.html?cid=…',        count: 'Enterprise (ADP)' },
                { platform: 'paylocity',       pattern: 'recruiting.paylocity.com/recruiting/jobs/All/{uuid}/{co}', example: 'recruiting.paylocity.com/recruiting/jobs/All/abc-…/acme', count: 'Enterprise' },
                { platform: 'loxo',            pattern: '{agency}.loxo.co',                       example: 'acme.loxo.co',                                              count: 'Executive search' },
                { platform: 'vincere',         pattern: '{co}.vincere.io',                        example: 'acme.vincere.io',                                           count: '~1,500 agencies' },
                { platform: 'avature',         pattern: '{co}.avature.net',                       example: 'acme.avature.net',                                          count: 'Enterprise' },
                { platform: 'eightfold',       pattern: '{co}.eightfold.ai',                      example: 'acme.eightfold.ai',                                         count: 'AI-powered' },
                { platform: 'phenom',          pattern: '{co}.phenompeople.com',                  example: 'acme.phenompeople.com',                                     count: 'Enterprise' },
                { platform: 'beamery',         pattern: '{co}.beamery.com',                       example: 'acme.beamery.com',                                          count: 'Enterprise' },
                { platform: 'hireology',       pattern: '{co}.hireology.com',                     example: 'acme.hireology.com',                                        count: '~3,000 companies' },
                { platform: 'clearcompany',    pattern: 'careers.clearcompany.com/{co}',          example: 'careers.clearcompany.com/acme',                             count: '~2,000 companies' },
                { platform: 'hrpartner',       pattern: '{co}.hrpartner.io',                      example: 'acme.hrpartner.io',                                         count: '~500 companies' },
                { platform: 'recooty',         pattern: '{co}.recooty.com',                       example: 'acme.recooty.com',                                          count: '~1,000 companies' },
                { platform: 'skeeled',         pattern: 'careers.skeeled.com/{co}',               example: 'careers.skeeled.com/acme',                                  count: '~500 companies' },
                { platform: 'hibob',           pattern: 'apply.hibob.com/{slug}',                 example: 'apply.hibob.com/acme',                                      count: '~2,000 companies' },
                { platform: 'pcrecruiter',     pattern: '{co}.pcrjobs.com',                       example: 'acme.pcrjobs.com',                                          count: '~1,500 agencies' },
                { platform: 'catsone',         pattern: '{co}.catsone.com',                       example: 'acme.catsone.com',                                          count: '~1,000 companies' },
                { platform: 'recruitcrm',      pattern: '{co}.recruitcrm.io',                     example: 'acme.recruitcrm.io',                                        count: '~2,000 agencies' },
                { platform: 'sagepeople',      pattern: '{co}.peoplexchange.com',                 example: 'acme.peoplexchange.com',                                    count: 'Enterprise (Sage)' },
                { platform: 'workzoom',        pattern: '{co}.workzoom.com',                      example: 'acme.workzoom.com',                                         count: 'Small business (CA)' },
                { platform: 'hireserve',       pattern: '{co}.hireserve.com',                     example: 'acme.hireserve.com',                                        count: '~500 companies (UK)' },
              ].map(p => {
                const pm = PLATFORM_META[p.platform];
                return (
                  <li key={p.platform} className="rounded-md border border-line bg-surface-2/50 p-3">
                    <Badge tone="neutral" size="sm" className="mb-1.5">{pm.label}</Badge>
                    <p className="mb-0.5 break-all font-mono text-xs text-ink-2">{p.pattern}</p>
                    <p className="text-xs text-ink-3">{p.count}</p>
                  </li>
                );
              })}
              <li className="rounded-md border border-dashed border-line-strong p-3">
                <Badge tone="outline" size="sm" className="mb-1.5">Any URL</Badge>
                <p className="mb-0.5 text-xs text-ink-2">e.g. anthropic.com/careers</p>
                <p className="text-xs text-ink-3">Page scraped for ATS links</p>
              </li>
            </ul>
          </details>
        </SectionCard>
      )}

      {/* Results view */}
      {entries.length > 0 && (
        <>
          {/* Stats */}
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatTile label="Total" value={stats.total} icon={<Layers />} tone="neutral" />
            <StatTile label="Detected" value={stats.detected} icon={<Zap />} tone="primary" />
            <StatTile label="Done" value={stats.done} icon={<CheckCircle />} tone="success" />
            <StatTile label="Errors" value={stats.errors} icon={<XCircle />} tone="danger" />
            <StatTile label="Jobs found" value={stats.jobs.toLocaleString()} icon={<Database />} tone="primary" className="col-span-2 sm:col-span-1" />
          </div>

          {/* Platform breakdown */}
          <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface p-3 shadow-card">
            <span className="mr-1 text-xs font-semibold text-ink-3">Platforms:</span>
            {Object.entries(stats.byPlatform).map(([platform, count]) => count > 0 && (
              <Badge key={platform} tone="neutral" size="sm">
                {PLATFORM_META[platform]?.label ?? platform}: <span className="tabular">{count}</span>
              </Badge>
            ))}
          </div>

          {/* Progress bar */}
          {running && (
            <div className="mb-4 rounded-lg border border-line bg-surface p-4 shadow-card">
              <div className="mb-2 flex items-center justify-between gap-3 text-[13px] text-ink-3">
                <span className="flex items-center gap-2">
                  {paused
                    ? <Pause className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" />
                    : <Spinner className="h-3.5 w-3.5 text-primary" />}
                  <span>Processing… <span className="font-semibold text-ink tabular">{progress}%</span></span>
                </span>
                <span className="tabular">{stats.done + stats.errors} / {stats.total}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Import progress"
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <div className="h-full rounded-full bg-primary transition-all duration-300 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button onClick={fetchAll}
              variant={running ? (paused ? 'primary' : 'secondary') : (stats.jobs > 0 ? 'secondary' : 'primary')}>
              {running && !paused ? <><Pause className="h-4 w-4" aria-hidden="true" /> Pause</> : running && paused ? <><Play className="h-4 w-4" aria-hidden="true" /> Resume</> : <><Play className="h-4 w-4" aria-hidden="true" /> Fetch All Jobs</>}
            </Button>
            {running && (
              <Button variant="danger" onClick={stopAll}>
                <XCircle className="h-4 w-4" aria-hidden="true" /> Stop
              </Button>
            )}

            {/* Save to Supabase — only shown when there are done entries with jobs */}
            {stats.jobs > 0 && !running && (
              <Button
                onClick={saveAllToSupabase}
                disabled={saving}
                loading={saving}
              >
                {saving ? 'Saving…' : (
                  <><Database className="h-4 w-4" aria-hidden="true" /> Save {stats.jobs.toLocaleString()} Jobs to DB</>
                )}
              </Button>
            )}

            {saveResult && (
              <div role="status" className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-success/25 bg-success-soft px-3.5 py-2 text-[13px]">
                <CheckCircle className="h-4 w-4 text-success-ink" aria-hidden="true" />
                <span className="font-semibold text-success-ink tabular">
                  {saveResult.inserted} saved
                </span>
                {/* `skipped` = existing postings deduped on apply_url
                    (migration_v25); `failed` = rows that errored at the DB.
                    Shown separately so a failure never looks like dedup. */}
                {saveResult.skipped > 0 && (
                  <span className="text-ink-3 tabular">· {saveResult.skipped} duplicates</span>
                )}
                {saveResult.failed > 0 && (
                  <span className="font-semibold text-danger-ink tabular">· {saveResult.failed} failed</span>
                )}
              </div>
            )}

            <Button variant="secondary" onClick={exportCSV}>
              <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
            </Button>
            <Button variant="danger" onClick={clearAll} className="sm:ml-auto">
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Reset
            </Button>
          </div>

          {/* Filters + entry list */}
          <TableCard
            toolbar={
              <>
                <SearchInput type="text" value={searchQ} onChange={e => setSearchQ(e.target.value)}
                  placeholder="Search…" aria-label="Search imported URLs and companies" wrapperClassName="w-full sm:w-64" />
                <ToolbarSelect value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)} aria-label="Filter by platform">
                  <option value="all">All platforms</option>
                  {Object.entries(PLATFORM_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </ToolbarSelect>
                <ToolbarSelect value={filterStatus} onChange={e => setFilterStatus(e.target.value)} aria-label="Filter by status">
                  <option value="all">All status</option>
                  <option value="ready">Ready</option>
                  <option value="done">Done</option>
                  <option value="error">Error</option>
                  <option value="pending">Pending</option>
                </ToolbarSelect>
                <p className="w-full text-xs text-ink-3 tabular" aria-live="polite">
                  {truncated
                    ? <>Showing first <span className="font-bold text-ink-2">{visible.length.toLocaleString()}</span> of {filtered.length.toLocaleString()} matches — refine the search/filter to drill in (total in session: {entries.length.toLocaleString()}).</>
                    : <>{filtered.length.toLocaleString()} of {entries.length.toLocaleString()} entries</>
                  }
                </p>
              </>
            }
          >
            {visible.length === 0 ? (
              <EmptyState
                compact
                art={<SearchArt className="h-20" />}
                title="No entries match"
                description="Try a different search, platform or status."
                actions={
                  <Button size="sm" variant="secondary" onClick={() => { setSearchQ(''); setFilterPlatform('all'); setFilterStatus('all'); }}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {visible.map(entry => {
                  const pm = PLATFORM_META[entry.platform] ?? PLATFORM_META.unknown;
                  const panelId = `import-entry-${entry.id}`;
                  return (
                    <li key={entry.id}>
                      <button type="button"
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
                        onClick={() => toggleExpand(entry.id)}
                        aria-expanded={entry.expanded}
                        aria-controls={panelId}>
                        {/* Status icon */}
                        <span className="shrink-0">
                          {entry.status === 'done' && <CheckCircle className="h-4 w-4 text-success" aria-hidden="true" />}
                          {entry.status === 'error' && <XCircle className="h-4 w-4 text-danger" aria-hidden="true" />}
                          {entry.status === 'fetching' && <RefreshCw className="h-4 w-4 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />}
                          {entry.status === 'ready' && <span className="block h-4 w-4 rounded-full border-2 border-primary/60" aria-hidden="true" />}
                          {entry.status === 'pending' && <span className="block h-4 w-4 rounded-full border-2 border-line-strong" aria-hidden="true" />}
                          <span className="sr-only">Status: {entry.status}.</span>
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="max-w-xs truncate text-[13px] font-semibold text-ink">{entry.url}</span>
                            <Badge tone="neutral" size="sm">{pm.label}</Badge>
                            {entry.slug && <span className="font-mono text-xs text-ink-4">{entry.slug}</span>}
                            {entry.status === 'done' && entry.jobCount > 0 && (
                              <Badge tone="primary" size="sm" className="tabular">
                                {entry.jobCount} jobs
                              </Badge>
                            )}
                            {entry.status === 'error' && (
                              <span className="truncate text-xs text-danger-ink">{entry.error}</span>
                            )}
                          </span>
                        </span>

                        {entry.expanded
                          ? <ChevronDown className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
                          : <ChevronRight className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />}
                      </button>

                      {entry.expanded && (
                        <div id={panelId} className="animate-fade-in border-t border-line bg-surface-2 px-4 py-3 text-xs motion-reduce:animate-none">
                          {entry.apiEndpoint && (
                            <div className="mb-2">
                              <span className="text-ink-3">API: </span>
                              <span className="break-all font-mono text-primary-ink">{entry.apiEndpoint}</span>
                            </div>
                          )}
                          {(entry.jobsPreview ?? entry.jobs ?? []).length > 0 && (
                            <ul className="mt-2">
                              {(entry.jobsPreview ?? entry.jobs ?? []).map((job: any, i: number) => (
                                <li key={i} className="flex items-center gap-2 border-b border-line py-1.5 last:border-0">
                                  <span className="flex-1 truncate font-medium text-ink-2">{job.title}</span>
                                  <span className="shrink-0 text-ink-3">{job.location}</span>
                                </li>
                              ))}
                              {entry.jobCount > 10 && (
                                <li className="pt-1.5 text-center text-ink-3 tabular">
                                  + {entry.jobCount - 10} more jobs (all will be saved)
                                </li>
                              )}
                            </ul>
                          )}
                          {entry.status === 'done' && entry.jobCount === 0 && (
                            <p className="text-ink-3">No jobs currently listed</p>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </TableCard>
        </>
      )}
      </>)}
    </Container>
  );
}

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }
