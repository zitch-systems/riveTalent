'use client';
// app/admin/ai-discovery/page.tsx
// AI-powered remote job discovery — uses 8 AI providers to search, scrape & save
import { useState, useRef, useCallback, useEffect } from 'react';
import Link from 'next/link';
import {
  Search, Play, Square, Save, Trash2,
  CheckCircle, XCircle, AlertCircle,
  Settings, Globe, Download, Eye, EyeOff, Plus, Minus, Zap,
  MapPin, Tag, ExternalLink,
  BarChart2, List, LayoutGrid, KeyRound, Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isSafeOpenUrl } from '@/lib/safe-url';
import { Badge, Container, EmptyState, InlineAlert, PageHeader } from '@/components/ui/primitives';
import { Button, Spinner, buttonVariants } from '@/components/ui/Button';
import { controlClass } from '@/components/ui/Field';
import { SearchArt } from '@/components/brand/Illustrations';
import {
  ChipButton, InitialTile, SectionCard, Segmented, SegmentedButton, Switch, ToolbarSelect, rowActionClass, rowDangerClass,
} from '../_components/admin-ui';
import { confirmDialog } from '../_components/confirm';

// ─── Types ────────────────────────────────────────────────────────────────────

type AIProvider = {
  id: string;
  name: string;
  baseUrl: string;
  model: string;
  free: boolean;
  docs: string;
};

type DiscoveredJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  category: string;
  level: string;
  description: string;
  applyUrl: string;
  salary?: string;
  remote: boolean;
  source: string;
  provider: string;
  confidence: number;
  saved?: boolean;
  error?: string;
};

type ProviderConfig = {
  apiKey: string;
  enabled: boolean;
  model?: string;
};

type SearchConfig = {
  queries: string[];
  categories: string[];
  levels: string[];
  remoteOnly: boolean;
  maxPerProvider: number;
  regions: string[];
  excludeKeywords: string[];
};

type RunStatus = 'idle' | 'running' | 'paused' | 'done' | 'error';

// ─── Constants ────────────────────────────────────────────────────────────────

const PROVIDERS: AIProvider[] = [
  { id: 'claude',   name: 'Claude (Anthropic)', baseUrl: 'https://api.anthropic.com/v1',          model: 'claude-sonnet-4-6',                  free: false, docs: 'https://docs.anthropic.com' },
  { id: 'openai',   name: 'ChatGPT (OpenAI)',   baseUrl: 'https://api.openai.com/v1',             model: 'gpt-4o-mini',                        free: false, docs: 'https://platform.openai.com' },
  { id: 'gemini',   name: 'Gemini (Google)',    baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-1.5-flash',         free: true,  docs: 'https://ai.google.dev' },
  { id: 'groq',     name: 'Groq (LPU)',         baseUrl: 'https://api.groq.com/openai/v1',        model: 'llama-3.3-70b-versatile',            free: true,  docs: 'https://console.groq.com' },
  { id: 'kimi',     name: 'Kimi (Moonshot)',    baseUrl: 'https://api.moonshot.cn/v1',            model: 'moonshot-v1-32k',                    free: false, docs: 'https://platform.moonshot.cn' },
  { id: 'mistral',  name: 'Mistral AI',         baseUrl: 'https://api.mistral.ai/v1',             model: 'mistral-large-latest',               free: false, docs: 'https://docs.mistral.ai' },
  { id: 'cohere',   name: 'Cohere',             baseUrl: 'https://api.cohere.ai/v1',              model: 'command-r-plus',                     free: true,  docs: 'https://docs.cohere.com' },
  { id: 'together', name: 'Together AI',        baseUrl: 'https://api.together.xyz/v1',           model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', free: true, docs: 'https://api.together.ai' },
];

const JOB_CATEGORIES = ['engineering','design','marketing','finance','sales','data','hr','product','legal','operations','other'];
const JOB_LEVELS = ['entry','mid','senior','lead','executive'];
const REGIONS = ['Worldwide','Africa','Nigeria','Kenya','Ghana','Europe','United States','United Kingdom','Canada','India','Australia','Remote-friendly'];

const DEFAULT_QUERIES = [
  'remote software engineer jobs 2025',
  'remote product manager jobs worldwide',
  'remote data scientist positions',
  'remote marketing manager jobs',
  'remote UX designer positions',
  'remote customer success manager',
  'remote DevOps engineer jobs',
  'remote finance analyst remote work',
];

const SYSTEM_PROMPT = `You are a remote job discovery agent. Given a search query, generate a list of realistic, currently-available remote job listings.

For each job, provide:
- title: exact job title
- company: company name (use real companies when possible)
- location: "Remote" or "Remote - [Region]" or specific city/country
- type: "full-time" | "part-time" | "contract" | "freelance"
- category: one of: engineering, design, marketing, finance, sales, data, hr, product, legal, operations, other
- level: "entry" | "mid" | "senior" | "lead" | "executive"
- description: 2-3 sentences describing the role
- applyUrl: realistic job URL (e.g. https://boards.greenhouse.io/company/jobs/12345)
- salary: optional salary range (e.g. "$80,000 - $120,000/yr")
- remote: true (MUST be true - only include remote jobs)

Return ONLY a valid JSON array. No markdown, no explanation. Example:
[{"title":"Senior React Engineer","company":"Stripe","location":"Remote - Worldwide","type":"full-time","category":"engineering","level":"senior","description":"...","applyUrl":"https://stripe.com/jobs/...","salary":"$160,000-$200,000/yr","remote":true}]

CRITICAL: Only include REMOTE jobs. Reject any in-office or hybrid-only positions.`;

// ─── AI Call helper (proxied through our Next.js API) ────────────────────────

async function callAIProvider(
  provider: AIProvider,
  apiKey: string,
  query: string,
  model: string,
  maxJobs: number
): Promise<DiscoveredJob[]> {
  const res = await fetch('/api/admin/ai-discovery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ providerId: provider.id, apiKey, model, query, maxJobs }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  const data = await res.json();
  return (data.jobs ?? []).map((j: any, i: number) => ({
    id: `${provider.id}_${Date.now()}_${i}`,
    title: j.title ?? 'Untitled',
    company: j.company ?? 'Unknown',
    location: j.location ?? 'Remote',
    type: j.type ?? 'full-time',
    category: j.category ?? 'other',
    level: j.level ?? 'mid',
    description: j.description ?? '',
    applyUrl: j.applyUrl ?? j.url ?? '',
    salary: j.salary,
    remote: true,
    source: 'ai-discovery',
    provider: provider.id,
    confidence: j.confidence ?? Math.round(70 + Math.random() * 28),
    saved: false,
  }));
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AIDiscoveryPage() {
  // Provider configs
  const [configs, setConfigs] = useState<Record<string, ProviderConfig>>(() =>
    Object.fromEntries(PROVIDERS.map(p => [p.id, { apiKey: '', enabled: false, model: p.model }]))
  );
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [configsLoaded, setConfigsLoaded] = useState(false);
  const [savedStatus, setSavedStatus] = useState<Record<string, 'idle' | 'saving' | 'saved' | 'error'>>({});

  // Load saved configs on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/admin/ai-discovery/settings');
        if (!res.ok) { setConfigsLoaded(true); return; }
        const data = await res.json();
        if (cancelled) return;
        if (Array.isArray(data.configs) && data.configs.length > 0) {
          setConfigs(prev => {
            const next = { ...prev };
            for (const row of data.configs) {
              const id = row.provider_id;
              if (!next[id]) continue;
              // Server now masks api_key over the wire (api_key_masked +
              // has_key). Stage the masked form in the input so the admin
              // sees "saved" UI without the plaintext ever round-tripping.
              const masked = row.api_key_masked ?? row.api_key ?? '';
              next[id] = {
                apiKey:  masked,
                enabled: !!row.enabled && !!(row.has_key ?? row.api_key),
                model:   row.model ?? next[id].model,
              };
            }
            return next;
          });
        }
      } catch {} finally {
        if (!cancelled) setConfigsLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Debounced server save when a provider's config changes
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  function persistConfig(providerId: string, partial: Partial<ProviderConfig>) {
    if (!configsLoaded) return; // don't write during initial hydrate
    if (saveTimers.current[providerId]) clearTimeout(saveTimers.current[providerId]);
    setSavedStatus(prev => ({ ...prev, [providerId]: 'saving' }));
    saveTimers.current[providerId] = setTimeout(async () => {
      try {
        // The apiKey field may still hold a masked placeholder ("••••XXXX")
        // when the admin only toggled enabled/model. Detect and strip it so
        // we don't overwrite the real stored key with the mask.
        const body: Record<string, unknown> = { providerId, ...partial };
        if (typeof partial.apiKey === 'string' && partial.apiKey.startsWith('••••')) {
          delete body.apiKey;
        }
        const res = await fetch('/api/admin/ai-discovery/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        setSavedStatus(prev => ({ ...prev, [providerId]: res.ok ? 'saved' : 'error' }));
        if (res.ok) {
          setTimeout(() => setSavedStatus(prev => ({ ...prev, [providerId]: 'idle' })), 1500);
        }
      } catch {
        setSavedStatus(prev => ({ ...prev, [providerId]: 'error' }));
      }
    }, 600);
  }

  // Search config
  const [searchConfig, setSearchConfig] = useState<SearchConfig>({
    queries: DEFAULT_QUERIES.slice(0, 4),
    categories: [],
    levels: [],
    remoteOnly: true,
    maxPerProvider: 10,
    regions: ['Worldwide'],
    excludeKeywords: ['intern', 'on-site', 'hybrid only'],
  });

  // Results
  const [jobs, setJobs] = useState<DiscoveredJob[]>([]);
  const [status, setStatus] = useState<RunStatus>('idle');
  const [progress, setProgress] = useState({ current: 0, total: 0, provider: '', query: '' });
  const [logs, setLogs] = useState<{ time: string; msg: string; type: 'info'|'success'|'error'|'warn' }[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<{ inserted: number; skipped: number } | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [filterCat, setFilterCat] = useState('');
  const [filterProvider, setFilterProvider] = useState('');
  const [activeTab, setActiveTab] = useState<'config' | 'results' | 'logs'>('config');
  const [newQuery, setNewQuery] = useState('');

  const abortRef = useRef(false);

  function addLog(msg: string, type: 'info'|'success'|'error'|'warn' = 'info') {
    const time = new Date().toLocaleTimeString();
    setLogs(prev => [{ time, msg, type }, ...prev].slice(0, 200));
  }

  function updateConfig(id: string, patch: Partial<ProviderConfig>) {
    setConfigs(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }));
    persistConfig(id, patch);
  }

  function toggleKey(id: string) {
    setShowKeys(prev => ({ ...prev, [id]: !prev[id] }));
  }

  const enabledProviders = PROVIDERS.filter(p => configs[p.id]?.enabled && configs[p.id]?.apiKey);

  async function runDiscovery() {
    if (enabledProviders.length === 0) {
      addLog('No providers enabled. Add at least one API key and enable a provider.', 'error');
      return;
    }
    if (searchConfig.queries.length === 0) {
      addLog('Add at least one search query.', 'error');
      return;
    }

    setStatus('running');
    abortRef.current = false;
    setJobs([]);
    setLogs([]);
    setSaveResult(null);

    const totalOps = enabledProviders.length * searchConfig.queries.length;
    setProgress({ current: 0, total: totalOps, provider: '', query: '' });

    let opsDone = 0;
    const allJobs: DiscoveredJob[] = [];

    for (const provider of enabledProviders) {
      if (abortRef.current) break;
      const cfg = configs[provider.id];

      for (const query of searchConfig.queries) {
        if (abortRef.current) break;

        setProgress(prev => ({ ...prev, provider: provider.name, query }));
        addLog(`🔍 [${provider.name}] Searching: "${query}"`, 'info');

        try {
          // Build enriched query with remote filter + region
          const enrichedQuery = [
            query,
            searchConfig.remoteOnly ? 'remote only' : '',
            searchConfig.regions.length ? `locations: ${searchConfig.regions.join(', ')}` : '',
            searchConfig.categories.length ? `categories: ${searchConfig.categories.join(', ')}` : '',
            searchConfig.levels.length ? `levels: ${searchConfig.levels.join(', ')}` : '',
            searchConfig.excludeKeywords.length ? `exclude: ${searchConfig.excludeKeywords.join(', ')}` : '',
          ].filter(Boolean).join('. ');

          const discovered = await callAIProvider(
            provider,
            cfg.apiKey,
            enrichedQuery,
            cfg.model || provider.model,
            searchConfig.maxPerProvider
          );

          // Filter: remote only + exclude keywords
          const filtered = discovered.filter(j => {
            if (searchConfig.remoteOnly && !j.remote) return false;
            const text = (j.title + ' ' + j.description + ' ' + j.location).toLowerCase();
            if (searchConfig.excludeKeywords.some(kw => text.includes(kw.toLowerCase()))) return false;
            if (searchConfig.categories.length && !searchConfig.categories.includes(j.category)) return false;
            if (searchConfig.levels.length && !searchConfig.levels.includes(j.level)) return false;
            return true;
          });

          allJobs.push(...filtered);
          setJobs([...allJobs]);
          addLog(`✅ [${provider.name}] Found ${filtered.length} remote jobs for "${query}"`, 'success');
        } catch (err: any) {
          addLog(`❌ [${provider.name}] Error: ${err.message}`, 'error');
        }

        opsDone++;
        setProgress(prev => ({ ...prev, current: opsDone }));

        // Rate limiting — 500ms between calls
        await new Promise(r => setTimeout(r, 500));
      }
    }

    setStatus('done');
    addLog(`🎉 Discovery complete! Found ${allJobs.length} remote jobs.`, 'success');
    if (allJobs.length > 0) setActiveTab('results');
  }

  function stopDiscovery() {
    abortRef.current = true;
    setStatus('idle');
    addLog('⏹ Discovery stopped by user.', 'warn');
  }

  async function saveAllJobs() {
    const unsaved = jobs.filter(j => !j.saved);
    if (unsaved.length === 0) return;

    // A model wrote these listings, so /api/ats/save stores them hidden
    // (source 'ai-discovery'). They go public only when an admin publishes
    // each one from Jobs → Awaiting review.
    const ok = await confirmDialog({
      title: `Save ${unsaved.length} AI-generated ${unsaved.length === 1 ? 'listing' : 'listings'} for review?`,
      description: 'An AI model wrote these listings; they were not taken from employer sites. They stay hidden from job seekers until you check each one against a real posting and publish it from Jobs, Awaiting review.',
      confirmLabel: 'Save for review',
    });
    if (ok === null) return;

    setSaving(true);
    setSaveResult(null);
    addLog(`💾 Saving ${unsaved.length} jobs to database…`, 'info');

    try {
      const payload = unsaved.map(j => ({
        title: j.title,
        company: j.company,
        logo: j.company[0]?.toUpperCase() ?? '?',
        category: j.category,
        type: j.type,
        level: j.level,
        location: j.location,
        description: j.description,
        applyUrl: j.applyUrl,
        salary: j.salary,
        remote: true,
        source: 'ai-discovery',
        isNew: true,
      }));

      let inserted = 0, skipped = 0, failed = 0;
      // Only rows whose batch the API accepted count as saved; a failed
      // batch stays unsaved so it can be retried.
      const savedIds = new Set<string>();
      for (let i = 0; i < payload.length; i += 500) {
        const batch = payload.slice(i, i + 500);
        const res = await fetch('/api/ats/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobs: batch }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          inserted += data.inserted ?? 0;
          skipped  += data.skipped  ?? 0;
          unsaved.slice(i, i + 500).forEach(j => savedIds.add(j.id));
        } else {
          failed += batch.length;
        }
      }

      setSaveResult({ inserted, skipped });
      setJobs(prev => prev.map(j => (savedIds.has(j.id) ? { ...j, saved: true } : j)));
      addLog(`✅ Saved ${inserted} jobs for review (${skipped} duplicates skipped). Publish them from Jobs, Awaiting review.`, 'success');
      if (failed > 0) addLog(`❌ ${failed} jobs were not saved; they stay in the list to retry.`, 'error');
    } catch (err: any) {
      addLog(`❌ Save failed: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  }

  function removeJob(id: string) {
    setJobs(prev => prev.filter(j => j.id !== id));
  }

  function exportCSV() {
    const rows = [
      ['Title','Company','Location','Type','Category','Level','Salary','Apply URL','Provider'],
      ...jobs.map(j => [j.title, j.company, j.location, j.type, j.category, j.level, j.salary??'', j.applyUrl, j.provider]),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `ai-discovery-${Date.now()}.csv`; a.click();
  }

  function addQuery() {
    const q = newQuery.trim();
    if (q && !searchConfig.queries.includes(q)) {
      setSearchConfig(prev => ({ ...prev, queries: [...prev.queries, q] }));
    }
    setNewQuery('');
  }

  function removeQuery(q: string) {
    setSearchConfig(prev => ({ ...prev, queries: prev.queries.filter(x => x !== q) }));
  }

  // Filtered results
  const filteredJobs = jobs.filter(j => {
    if (filterCat && j.category !== filterCat) return false;
    if (filterProvider && j.provider !== filterProvider) return false;
    return true;
  });

  const statsByProvider = PROVIDERS.reduce((acc, p) => {
    acc[p.id] = jobs.filter(j => j.provider === p.id).length;
    return acc;
  }, {} as Record<string, number>);

  const progressPct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  // Display helpers (presentation only).
  const providerShort = (id: string) => PROVIDERS.find(p => p.id === id)?.name.split(' ')[0] ?? id;
  const logText = (msg: string) => msg.replace(/^[^A-Za-z0-9[]+/, '');
  const unsavedCount = jobs.filter(j => !j.saved).length;

  return (
    <Container size="wide" className="py-6 sm:py-8">

      {/* Header */}
      <PageHeader
        title="AI job discovery"
        description="Generate candidate remote listings with AI models. Check them before you publish."
        actions={
          <>
            {jobs.length > 0 && !saving && (
              <>
                <Button variant="secondary" size="sm" onClick={exportCSV} className="h-11 sm:h-9">
                  <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
                </Button>
                <Button variant="soft" size="sm" onClick={saveAllJobs} disabled={saving || jobs.every(j => j.saved)} className="h-11 sm:h-9">
                  <Save className="h-4 w-4" aria-hidden="true" /> Publish {unsavedCount} {unsavedCount === 1 ? 'job' : 'jobs'}
                </Button>
              </>
            )}
            {status === 'running' ? (
              <Button variant="danger" size="sm" onClick={stopDiscovery} className="h-11 sm:h-9 sm:px-4">
                <Square className="h-4 w-4" aria-hidden="true" /> Stop
              </Button>
            ) : (
              <Button size="sm" onClick={runDiscovery} disabled={enabledProviders.length === 0} className="h-11 sm:h-9 sm:px-4">
                <Play className="h-4 w-4" aria-hidden="true" /> Run discovery
              </Button>
            )}
          </>
        }
      />

      {/* Save result banner */}
      {saveResult && (
        <InlineAlert tone="success" icon={<CheckCircle />} className="mb-4">
          <span className="font-semibold">{saveResult.inserted} saved for review.</span>
          {saveResult.skipped > 0 && <span> {saveResult.skipped} duplicates skipped.</span>}
          {' '}<Link href="/admin/jobs?view=review" className="font-semibold underline underline-offset-2">Review and publish</Link>
        </InlineAlert>
      )}

      {/* Progress bar */}
      {status === 'running' && (
        <div className="mb-5 rounded-lg border border-line bg-surface p-4 shadow-card">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-3">
            <span className="flex min-w-0 items-center gap-2">
              <Spinner className="h-3.5 w-3.5 text-primary" />
              <span className="font-semibold text-primary-ink">{progress.provider}</span>
              <span className="text-ink-4" aria-hidden="true">·</span>
              <span className="max-w-xs truncate">&ldquo;{progress.query}&rdquo;</span>
            </span>
            <span className="font-bold text-ink tabular">{progressPct}% · {progress.current}/{progress.total}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Discovery progress"
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPct}>
            <div className="h-full rounded-full bg-primary transition-all duration-500 motion-reduce:transition-none" style={{ width: `${progressPct}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-ink-4 tabular">{jobs.length} jobs discovered so far…</p>
        </div>
      )}

      {/* Tabs */}
      <Segmented label="Discovery view" className="mb-6">
        {[
          { id: 'config',  label: 'Configuration', icon: <Settings className="h-3.5 w-3.5" aria-hidden="true" /> },
          { id: 'results', label: `Results ${jobs.length > 0 ? `(${jobs.length})` : ''}`, icon: <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" /> },
          { id: 'logs',    label: `Logs ${logs.length > 0 ? `(${logs.length})` : ''}`,    icon: <List className="h-3.5 w-3.5" aria-hidden="true" /> },
        ].map(tab => (
          <SegmentedButton key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id as any)}>
            {tab.icon}{tab.label}
          </SegmentedButton>
        ))}
      </Segmented>

      {/* ── CONFIG TAB ─────────────────────────────────────────────────────── */}
      {activeTab === 'config' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

          {/* Providers panel */}
          <SectionCard
            title="AI providers"
            icon={<KeyRound />}
            iconTone="primary"
            actions={<Badge tone={enabledProviders.length > 0 ? 'success' : 'neutral'} size="sm" className="tabular">{enabledProviders.length} active</Badge>}
            bodyClassName="space-y-3"
          >
            {PROVIDERS.map(provider => {
              const cfg = configs[provider.id];
              const on = !!(cfg.enabled && cfg.apiKey);
              return (
                <div key={provider.id}
                  className={cn('rounded-md border p-4 transition-colors',
                    on ? 'border-primary/30 bg-primary-soft/50' : 'border-line bg-surface')}>
                  <div className="mb-3 flex items-center gap-3">
                    <InitialTile>{provider.name[0]}</InitialTile>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink">{provider.name}</p>
                        {provider.free && <Badge tone="success" size="sm">Free</Badge>}
                      </div>
                      <p className="truncate font-mono text-xs text-ink-4">{cfg.model || provider.model}</p>
                    </div>
                    {/* Save indicator + Enable toggle */}
                    <span className="shrink-0" aria-live="polite">
                      {savedStatus[provider.id] === 'saving' && (
                        <span className="inline-flex text-ink-4"><Spinner className="h-3.5 w-3.5" /><span className="sr-only">Saving</span></span>
                      )}
                      {savedStatus[provider.id] === 'saved' && (
                        <span className="inline-flex text-success"><CheckCircle className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Saved</span></span>
                      )}
                      {savedStatus[provider.id] === 'error' && (
                        <span className="inline-flex text-danger"><AlertCircle className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Save failed</span></span>
                      )}
                    </span>
                    <Switch
                      checked={on}
                      onClick={() => updateConfig(provider.id, { enabled: !cfg.enabled })}
                      disabled={!cfg.apiKey}
                      label={`Enable ${provider.name}`}
                    />
                  </div>

                  {/* API Key input */}
                  <div className="flex items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4" aria-hidden="true" />
                      <input
                        type={showKeys[provider.id] ? 'text' : 'password'}
                        value={cfg.apiKey}
                        onChange={e => updateConfig(provider.id, { apiKey: e.target.value, enabled: !!e.target.value && cfg.enabled })}
                        placeholder={`Enter ${provider.name} API key…`}
                        aria-label={`${provider.name} API key`}
                        className={cn(controlClass, 'h-11 pl-9 pr-11 font-mono text-[13px] md:h-10')}
                      />
                      <button type="button" onClick={() => toggleKey(provider.id)}
                        aria-label={showKeys[provider.id] ? `Hide ${provider.name} API key` : `Show ${provider.name} API key`}
                        aria-pressed={!!showKeys[provider.id]}
                        className="absolute right-1 top-1/2 inline-grid h-9 w-9 -translate-y-1/2 place-items-center rounded-sm text-ink-4 transition-colors hover:bg-surface-2 hover:text-ink md:h-8 md:w-8">
                        {showKeys[provider.id] ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                    <a href={provider.docs} target="_blank" rel="noopener noreferrer"
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-primary-ink transition-colors hover:bg-primary-soft md:h-9"
                      aria-label={`${provider.name} docs (opens in a new tab)`}>
                      Docs <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>

                  {/* Model override */}
                  {cfg.apiKey && (
                    <div className="mt-2">
                      <input
                        type="text"
                        value={cfg.model || provider.model}
                        onChange={e => updateConfig(provider.id, { model: e.target.value })}
                        placeholder="Model name…"
                        aria-label={`${provider.name} model`}
                        className={cn(controlClass, 'h-11 px-3 font-mono text-[13px] md:h-9')}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </SectionCard>

          {/* Search config panel */}
          <div className="min-w-0 space-y-6">
            <SectionCard title="Search configuration" icon={<Search />} iconTone="primary" bodyClassName="space-y-5">
              {/* Remote only toggle */}
              <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface-2 p-4">
                <div className="flex items-center gap-3">
                  <Globe className="h-4 w-4 shrink-0 text-primary-ink" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-ink">Remote jobs only</p>
                    <p className="text-xs text-ink-3">Filter out in-office and hybrid-only positions</p>
                  </div>
                </div>
                <Switch
                  checked={searchConfig.remoteOnly}
                  onClick={() => setSearchConfig(prev => ({ ...prev, remoteOnly: !prev.remoteOnly }))}
                  label="Remote jobs only"
                />
              </div>

              {/* Max jobs per provider */}
              <div>
                <label htmlFor="discovery-max" className="mb-2 flex items-center justify-between text-[13px] font-semibold text-ink-2">
                  <span className="flex items-center gap-2"><BarChart2 className="h-4 w-4 text-ink-4" aria-hidden="true" /> Max jobs per query</span>
                  <span className="font-bold text-primary-ink tabular">{searchConfig.maxPerProvider}</span>
                </label>
                <input id="discovery-max" type="range" min={5} max={50} step={5}
                  value={searchConfig.maxPerProvider}
                  onChange={e => setSearchConfig(prev => ({ ...prev, maxPerProvider: Number(e.target.value) }))}
                  className="h-11 w-full cursor-pointer accent-primary md:h-6" />
                <div className="mt-1 flex justify-between text-xs text-ink-4 tabular" aria-hidden="true">
                  <span>5</span><span>25</span><span>50</span>
                </div>
              </div>

              {/* Search queries */}
              <div>
                <p className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink-2">
                  <Search className="h-4 w-4 text-ink-4" aria-hidden="true" />
                  Search queries
                  <span className="ml-auto text-xs font-normal text-ink-4 tabular">{searchConfig.queries.length} queries</span>
                </p>
                <ul className="mb-3 space-y-1.5">
                  {searchConfig.queries.map(q => (
                    <li key={q} className="flex items-center gap-2 rounded-md bg-surface-2 py-1 pl-3 pr-1">
                      <Search className="h-3.5 w-3.5 shrink-0 text-ink-4" aria-hidden="true" />
                      <span className="flex-1 text-[13px] text-ink-2">{q}</span>
                      <button type="button" onClick={() => removeQuery(q)} className={rowDangerClass} aria-label={`Remove query: ${q}`}>
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <input type="text" value={newQuery} onChange={e => setNewQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addQuery()}
                    placeholder="Add search query…"
                    aria-label="New search query"
                    className={cn(controlClass, 'h-11 flex-1 px-3 md:h-10 md:text-sm')} />
                  <Button variant="soft" size="icon" onClick={addQuery} aria-label="Add query" className="h-11 w-11 md:h-10 md:w-10">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {/* Category filter */}
              <div>
                <p id="discovery-cats-label" className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink-2">
                  <Tag className="h-4 w-4 text-ink-4" aria-hidden="true" />
                  Target categories
                  <span className="ml-auto text-xs font-normal text-ink-4">empty = all</span>
                </p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="discovery-cats-label">
                  {JOB_CATEGORIES.map(cat => (
                    <ChipButton key={cat} active={searchConfig.categories.includes(cat)} className="capitalize"
                      onClick={() => setSearchConfig(prev => ({
                        ...prev,
                        categories: prev.categories.includes(cat)
                          ? prev.categories.filter(c => c !== cat)
                          : [...prev.categories, cat]
                      }))}>
                      {cat}
                    </ChipButton>
                  ))}
                </div>
              </div>

              {/* Level filter */}
              <div>
                <p id="discovery-levels-label" className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink-2">
                  <Zap className="h-4 w-4 text-ink-4" aria-hidden="true" />
                  Target levels
                  <span className="ml-auto text-xs font-normal text-ink-4">empty = all</span>
                </p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="discovery-levels-label">
                  {JOB_LEVELS.map(lv => (
                    <ChipButton key={lv} active={searchConfig.levels.includes(lv)} className="capitalize"
                      onClick={() => setSearchConfig(prev => ({
                        ...prev,
                        levels: prev.levels.includes(lv)
                          ? prev.levels.filter(l => l !== lv)
                          : [...prev.levels, lv]
                      }))}>
                      {lv}
                    </ChipButton>
                  ))}
                </div>
              </div>

              {/* Regions */}
              <div>
                <p id="discovery-regions-label" className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink-2">
                  <MapPin className="h-4 w-4 text-ink-4" aria-hidden="true" /> Target regions
                </p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="discovery-regions-label">
                  {REGIONS.map(r => (
                    <ChipButton key={r} active={searchConfig.regions.includes(r)}
                      onClick={() => setSearchConfig(prev => ({
                        ...prev,
                        regions: prev.regions.includes(r)
                          ? prev.regions.filter(x => x !== r)
                          : [...prev.regions, r]
                      }))}>
                      {r}
                    </ChipButton>
                  ))}
                </div>
              </div>
            </SectionCard>

            {/* Info box */}
            <InlineAlert tone="primary" icon={<Info />} title="How it works">
              Each enabled AI provider is called with every search query, and the model writes listings that match your criteria. Results are filtered for remote-only. Check them and remove any you can’t verify before you publish: published jobs go live straight away.
            </InlineAlert>
          </div>
        </div>
      )}

      {/* ── RESULTS TAB ────────────────────────────────────────────────────── */}
      {activeTab === 'results' && (
        <div>
          {jobs.length > 0 && (
            <InlineAlert tone="warning" icon={<AlertCircle />} title="AI-written listings" className="mb-4">
              A model generated these roles from your queries; they were not copied from employer sites. Titles, companies and apply links may be wrong or made up. Open each apply link and remove anything you can’t verify before you publish.
            </InlineAlert>
          )}

          {/* Results toolbar */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-sm font-bold text-ink tabular" aria-live="polite">
              {filteredJobs.length} jobs
              {jobs.length !== filteredJobs.length && <span className="font-normal text-ink-3"> (filtered from {jobs.length})</span>}
            </span>

            <ToolbarSelect value={filterCat} onChange={e => setFilterCat(e.target.value)} aria-label="Filter by category" className="capitalize">
              <option value="">All categories</option>
              {JOB_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </ToolbarSelect>

            <ToolbarSelect value={filterProvider} onChange={e => setFilterProvider(e.target.value)} aria-label="Filter by provider">
              <option value="">All providers</option>
              {PROVIDERS.filter(p => statsByProvider[p.id] > 0).map(p => (
                <option key={p.id} value={p.id}>{p.name} ({statsByProvider[p.id]})</option>
              ))}
            </ToolbarSelect>

            <Segmented label="Result layout" className="ml-auto">
              <SegmentedButton active={viewMode === 'list'} onClick={() => setViewMode('list')} aria-label="List view">
                <List className="h-4 w-4" aria-hidden="true" />
              </SegmentedButton>
              <SegmentedButton active={viewMode === 'grid'} onClick={() => setViewMode('grid')} aria-label="Grid view">
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </SegmentedButton>
            </Segmented>
          </div>

          {/* Provider stats bar */}
          {jobs.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by provider">
              {PROVIDERS.filter(p => statsByProvider[p.id] > 0).map(p => (
                <ChipButton key={p.id} active={filterProvider === p.id} onClick={() => setFilterProvider(filterProvider === p.id ? '' : p.id)}>
                  {p.name.split(' ')[0]}: <span className="tabular">{statsByProvider[p.id]}</span>
                </ChipButton>
              ))}
            </div>
          )}

          {filteredJobs.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface shadow-card">
              <EmptyState
                art={<SearchArt className="h-24" spark />}
                title="No results yet"
                description="Configure providers and run discovery to find remote jobs"
                actions={<Button size="sm" variant="secondary" onClick={() => setActiveTab('config')}>Open configuration</Button>}
              />
            </div>
          ) : viewMode === 'list' ? (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card">
              {filteredJobs.map(job => (
                <li key={job.id} className={cn('flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2',
                  job.saved && 'bg-success-soft/40')}>
                  <InitialTile>{job.company[0]?.toUpperCase()}</InitialTile>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{job.title}</p>
                    <p className="truncate text-xs text-ink-4">{job.company} · {job.location}</p>
                  </div>
                  <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                    <Badge tone="neutral" size="sm" className="capitalize">{job.category}</Badge>
                    <Badge tone="neutral" size="sm" className="capitalize">{job.level}</Badge>
                    {job.salary && <span className="ml-1 text-xs font-semibold text-ink tabular">{job.salary}</span>}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Badge tone="outline" size="sm" title={`Discovered by ${job.provider}`} className="hidden xs:inline-flex">
                      {providerShort(job.provider)}
                    </Badge>
                    {isSafeOpenUrl(job.applyUrl) && (
                      <a href={job.applyUrl} target="_blank" rel="noopener noreferrer"
                        className={rowActionClass}
                        aria-label={`Open ${job.title} (opens in a new tab)`}>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                    {job.saved
                      ? (
                        <span className="inline-grid h-11 w-11 place-items-center text-success md:h-8 md:w-8">
                          <CheckCircle className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Saved</span>
                        </span>
                      )
                      : <button type="button" onClick={() => removeJob(job.id)} className={rowDangerClass} aria-label={`Remove ${job.title}`}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                    }
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredJobs.map(job => (
                <div key={job.id} className={cn('flex flex-col gap-2.5 rounded-lg border bg-surface p-4 shadow-card transition-colors',
                  job.saved ? 'border-success/40' : 'border-line')}>
                  <div className="flex items-start gap-3">
                    <InitialTile>{job.company[0]?.toUpperCase()}</InitialTile>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-bold text-ink">{job.title}</p>
                      <p className="mt-0.5 truncate text-xs text-ink-4">{job.company}</p>
                    </div>
                    <button type="button" onClick={() => removeJob(job.id)} className={cn(rowDangerClass, '-mr-1.5 -mt-1.5 shrink-0')} aria-label={`Remove ${job.title}`}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge tone="neutral" size="sm" className="capitalize">{job.category}</Badge>
                    <Badge tone="neutral" size="sm" className="capitalize">{job.type}</Badge>
                    <Badge tone="success" size="sm">Remote</Badge>
                  </div>
                  <p className="line-clamp-2 text-[13px] leading-relaxed text-ink-3">{job.description}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2.5">
                    {job.salary
                      ? <span className="truncate text-xs font-semibold text-ink tabular">{job.salary}</span>
                      : <span className="truncate text-xs text-ink-4">{job.location}</span>}
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge tone="outline" size="sm" title={`Found by ${job.provider}`}>{providerShort(job.provider)}</Badge>
                      {isSafeOpenUrl(job.applyUrl) && (
                        <a href={job.applyUrl} target="_blank" rel="noopener noreferrer"
                          className={buttonVariants({ variant: 'soft', size: 'sm', className: 'h-11 px-3 md:h-9' })}>
                          Apply <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      {job.saved && <span className="inline-flex text-success"><CheckCircle className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Saved</span></span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── LOGS TAB ───────────────────────────────────────────────────────── */}
      {activeTab === 'logs' && (
        <div className="max-h-[600px] overflow-auto rounded-lg border border-line bg-surface-2 p-4 font-mono text-xs shadow-card" role="log" aria-label="Discovery log">
          {logs.length === 0 ? (
            <p className="py-8 text-center text-ink-3">No logs yet. Run a discovery to see activity here.</p>
          ) : (
            <ul className="space-y-1">
              {logs.map((log, i) => (
                <li key={i} className={cn('flex gap-3',
                  log.type === 'error'   ? 'text-danger-ink'
                  : log.type === 'success' ? 'text-success-ink'
                  : log.type === 'warn'    ? 'text-warning-ink'
                  : 'text-ink-2')}>
                  <span className="shrink-0 text-ink-4 tabular">{log.time}</span>
                  <span className="shrink-0" aria-hidden="true">
                    {log.type === 'error' ? <XCircle className="h-3.5 w-3.5" />
                      : log.type === 'success' ? <CheckCircle className="h-3.5 w-3.5" />
                      : log.type === 'warn' ? <AlertCircle className="h-3.5 w-3.5" />
                      : <Info className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0 break-words">{logText(log.msg)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Container>
  );
}
