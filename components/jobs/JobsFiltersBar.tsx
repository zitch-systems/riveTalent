'use client';
// components/jobs/JobsFiltersBar.tsx
//
// All the filter UI for the /jobs listing page extracted into a single
// client island. The rest of the listing (results header, grid of cards,
// JSON-LD ItemList, pagination) is now server-rendered so AI/non-JS
// crawlers see the actual jobs on the page.
//
// State lives in the URL — each control updates the querystring via
// router.push, which re-runs the server component's data fetch.
import { useEffect, useRef, useState, useTransition, type SelectHTMLAttributes } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { parseWorkplace, WORKPLACE_OPTIONS } from '@/lib/jobs/workplace-filter';
import { cn, CATEGORY_META } from '@/lib/utils';
import { Button, Spinner, buttonVariants } from '@/components/ui/Button';
import { Field, Select } from '@/components/ui/Field';
import type { JobCategory, JobType, JobLevel } from '@/lib/types';

const CATEGORIES: (JobCategory | 'all')[] = ['all','engineering','design','marketing','finance','sales','data','hr','product','legal','operations','other'];
const TYPES: { value: JobType|''; label: string }[] = [
  { value:'',           label:'Any type'  },
  { value:'full-time',  label:'Full-time' },
  { value:'part-time',  label:'Part-time' },
  { value:'contract',   label:'Contract'  },
  { value:'freelance',  label:'Freelance' },
];
const LEVELS: { value: JobLevel|''; label: string }[] = [
  { value:'',          label:'Any level'     },
  { value:'entry',     label:'Entry level'   },
  { value:'mid',       label:'Mid level'     },
  { value:'senior',    label:'Senior'        },
  { value:'lead',      label:'Lead / Staff'  },
  { value:'executive', label:'Executive / VP'},
];
// Flip to true once enough jobs in the DB publish salary info (currently ~0%).
const SALARY_FILTER_ENABLED = true;
const SALARY_RANGES = [
  { value:'',        label:'Any salary (USD/year)'    },
  { value:'0-30',    label:'Under $30k'   },
  { value:'30-60',   label:'$30k – $60k'  },
  { value:'60-100',  label:'$60k – $100k' },
  { value:'100-150', label:'$100k – $150k'},
  { value:'150-999', label:'$150k+'       },
];
const TIMEZONES = [
  { value:'',    label:'Any timezone'      },
  { value:'WAT', label:'West Africa (WAT)' },
  { value:'GMT', label:'GMT / UTC'         },
  { value:'EST', label:'US Eastern (EST)'  },
  { value:'PST', label:'US Pacific (PST)'  },
  { value:'CET', label:'Europe (CET)'      },
  { value:'IST', label:'India (IST)'       },
  { value:'Any', label:'Timezone flexible' },
];
const POSTED_WITHIN = [
  { value:'',   label:'Any time'      },
  { value:'1',  label:'Last 24 hours' },
  { value:'7',  label:'Last 7 days'   },
  { value:'14', label:'Last 14 days'  },
  { value:'30', label:'Last 30 days'  },
];
const SORTS = [
  { value:'newest',   label:'Newest first'   },
  { value:'salary',   label:'Highest salary' },
];
const REGIONS = [
  { value:'',             label:'Any region'         },
  { value:'africa',       label:'Africa'           },
  { value:'nigeria',      label:'Nigeria'          },
  { value:'ghana',        label:'Ghana'            },
  { value:'kenya',        label:'Kenya'            },
  { value:'south-africa', label:'South Africa'     },
  { value:'europe',       label:'Europe'           },
  { value:'uk',           label:'United Kingdom'   },
  { value:'us',           label:'United States'    },
  { value:'canada',       label:'Canada'           },
  { value:'latam',        label:'Latin America'     },
  { value:'asia',         label:'Asia'             },
  { value:'worldwide',    label:'Worldwide mentioned'},
];
const COUNTRIES: { value: string; label: string; group: string }[] = [
  { value: 'nigeria',      label: 'Nigeria',             group: 'Africa'       },
  { value: 'ghana',        label: 'Ghana',               group: 'Africa'       },
  { value: 'kenya',        label: 'Kenya',               group: 'Africa'       },
  { value: 'south-africa', label: 'South Africa',        group: 'Africa'       },
  { value: 'egypt',        label: 'Egypt',               group: 'Africa'       },
  { value: 'ethiopia',     label: 'Ethiopia',            group: 'Africa'       },
  { value: 'tanzania',     label: 'Tanzania',            group: 'Africa'       },
  { value: 'rwanda',       label: 'Rwanda',              group: 'Africa'       },
  { value: 'senegal',      label: 'Senegal',             group: 'Africa'       },
  { value: 'cameroon',     label: 'Cameroon',            group: 'Africa'       },
  { value: 'us',           label: 'United States',       group: 'Americas'     },
  { value: 'canada',       label: 'Canada',              group: 'Americas'     },
  { value: 'brazil',       label: 'Brazil',              group: 'Americas'     },
  { value: 'mexico',       label: 'Mexico',              group: 'Americas'     },
  { value: 'colombia',     label: 'Colombia',            group: 'Americas'     },
  { value: 'argentina',    label: 'Argentina',           group: 'Americas'     },
  { value: 'uk',           label: 'United Kingdom',      group: 'Europe'       },
  { value: 'germany',      label: 'Germany',             group: 'Europe'       },
  { value: 'france',       label: 'France',              group: 'Europe'       },
  { value: 'netherlands',  label: 'Netherlands',         group: 'Europe'       },
  { value: 'spain',        label: 'Spain',               group: 'Europe'       },
  { value: 'sweden',       label: 'Sweden',              group: 'Europe'       },
  { value: 'poland',       label: 'Poland',              group: 'Europe'       },
  { value: 'portugal',     label: 'Portugal',            group: 'Europe'       },
  { value: 'india',        label: 'India',               group: 'Asia-Pacific' },
  { value: 'singapore',    label: 'Singapore',           group: 'Asia-Pacific' },
  { value: 'australia',    label: 'Australia',           group: 'Asia-Pacific' },
  { value: 'indonesia',    label: 'Indonesia',           group: 'Asia-Pacific' },
  { value: 'philippines',  label: 'Philippines',         group: 'Asia-Pacific' },
  { value: 'uae',          label: 'UAE',                 group: 'Middle East'  },
  { value: 'worldwide',    label: 'Worldwide mentioned',   group: 'Global'       },
];
const COUNTRY_GROUPS = Array.from(new Set(COUNTRIES.map(c => c.group)));

// Native <select> with the design-system control styling (the forms plugin
// draws the chevron, as on every other Select in the product).
function SelectControl({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <Select {...props} className={cn('cursor-pointer', className)} />;
}

// Pill select for the toolbar. leading-tight keeps the label centred inside
// the pill with the forms plugin's vertical padding.
const pill = 'min-h-11 shrink-0 rounded-full border text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:min-h-10';
const pillIdle = 'border-line-strong bg-surface text-ink-2 hover:border-ink-5 hover:text-ink';
const pillActive = 'border-primary/40 bg-primary-soft text-primary-soft-ink';

function PillSelect({ active = false, className, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { active?: boolean }) {
  return (
    <select
      {...props}
      className={cn(pill, active ? pillActive : pillIdle, 'cursor-pointer py-0 pl-4 pr-9 leading-tight focus:border-line-strong focus:ring-0', className)}
    />
  );
}

function FilterSelect({ id, label, value, onChange, options }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Field id={id} label={label}>
      <SelectControl id={id} aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </SelectControl>
    </Field>
  );
}

function FilterChip({ label, onRemove }: { label: string | undefined; onRemove: () => void }) {
  if (!label) return null;
  return (
    <span className="inline-flex min-h-11 items-center gap-0.5 rounded-full bg-primary-soft pl-4 pr-1 text-sm font-semibold text-primary-soft-ink ring-1 ring-inset ring-primary/20 sm:min-h-8">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:h-7 sm:w-7"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </span>
  );
}

function CountrySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field id="filter-country" label="Country">
      <SelectControl id="filter-country" aria-label="Country" value={value} onChange={e => onChange(e.target.value)}>
        <option value="">Any country</option>
        {COUNTRY_GROUPS.map(group => (
          <optgroup key={group} label={group}>
            {COUNTRIES.filter(c => c.group === group).map(c => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </optgroup>
        ))}
      </SelectControl>
    </Field>
  );
}

export function JobsFiltersBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '');
  // useTransition surfaces the in-flight SSR navigation so the search
  // input can spin and the Search button can show "Searching…" while
  // the new /jobs?q=... route is rendered. Without this the user sees
  // nothing happen for ~2-8s on cold queries and thinks Enter died.
  const [isPending, startTransition] = useTransition();
  const pendingSearch = useRef<string | null>(null);

  const q           = searchParams.get('q')           ?? '';
  const previousQ = useRef(q);
  const category    = (searchParams.get('category')   ?? 'all') as JobCategory | 'all';
  const type        = searchParams.get('type')        ?? '';
  const level       = searchParams.get('level')       ?? '';
  const salary      = searchParams.get('salary')      ?? '';
  const timezone    = searchParams.get('timezone')    ?? '';
  const posted      = searchParams.get('posted')      ?? '';
  const workplace = parseWorkplace(searchParams.get('workplace'), searchParams.get('remote') === 'false' ? 'all' : 'remote');
  const region      = searchParams.get('region')      ?? '';
  const country     = searchParams.get('country')     ?? '';
  const sort        = searchParams.get('sort')        ?? 'newest';

  const activeFilterCount = [type, level, salary, timezone, posted, region, country].filter(Boolean).length;
  // region + timezone were counted toward the "Filters" badge but had no
  // removable chip, so the only way to clear them was re-opening the panel.
  // Include them here so they get a chip like every other active filter.
  const hasActiveChips = category !== 'all' || type || level || country || posted || region || timezone || salary;

  const effectiveSort = SORTS.some(s => s.value === sort) ? sort : 'newest';

  // The initial state already comes from q. Skipping the redundant first
  // sync prevents hydration from erasing text a user enters immediately.
  useEffect(() => {
    if (q === previousQ.current) return;
    previousQ.current = q;
    setSearchInput(q);
  }, [q]);

  function setParam(key: string, value: string) {
    const p = new URLSearchParams(searchParams.toString());
    if (value && (value !== 'all' || key === 'workplace')) p.set(key, value); else p.delete(key);
    if (key === 'workplace') p.delete('remote');
    // The backend uses country before region. Prevent a visible region chip
    // from implying it is also applied when a country filter is selected.
    if (key === 'country' && value) p.delete('region');
    if (key === 'region' && value) p.delete('country');
    p.delete('page');
    startTransition(() => { router.push(`/jobs?${p.toString()}`); });
  }
  // The search box, Search button and workplace buttons stay enabled while
  // a navigation is pending, so focus (and the phone keyboard) is not
  // dropped; a repeat submit during the transition is ignored instead.
  function handleSearch() {
    const p = new URLSearchParams(searchParams.toString());
    if (searchInput.trim()) p.set('q', searchInput.trim()); else p.delete('q');
    p.delete('page');
    const next = `/jobs?${p.toString()}`;
    // A repeat submit of the search already loading is ignored; a different
    // query replaces it (the newer navigation wins).
    if (isPending && pendingSearch.current === next) return;
    pendingSearch.current = next;
    startTransition(() => { router.push(next); });
  }
  function clearAll() {
    setSearchInput('');
    startTransition(() => { router.push('/jobs'); });
  }

  return (
    <div>
      {/* Sits on the bottom edge of the header photo (see app/jobs/page.tsx). */}
      <div className="flex items-center rounded-full border border-line-control bg-surface p-1.5 pl-5 shadow-raised transition-[border-color,box-shadow] duration-150 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/35 sm:pl-6 lg:max-w-[880px]">
        <label htmlFor="jobs-search-input" className="sr-only">Search jobs</label>
        <input
          id="jobs-search-input"
          type="text"
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          onKeyDown={e => {
            // Skip Enter while an IME composition session is in progress
            // (CJK input methods use Enter to confirm candidate text and
            // we shouldn't treat that as "submit search"). e.preventDefault
            // is required so the implicit form-submit some browsers fire on
            // Enter inside an <input> doesn't reload the page.
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              handleSearch();
            }
          }}
          placeholder="Job title, skill, or company…"
          autoComplete="off"
          enterKeyHint="search"
          className="h-12 w-0 min-w-0 flex-1 border-0 bg-transparent p-0 text-[16px] text-ink placeholder:text-ink-4 focus:outline-none focus:ring-0 sm:text-md"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => { setSearchInput(''); setParam('q', ''); }}
            aria-label="Clear search"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-4 transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={handleSearch}
          className="ml-1 inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-[14px] text-[15px] font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:px-6"
        >
          {isPending ? <Spinner className="h-5 w-5" /> : <Search className="h-5 w-5" aria-hidden="true" />}
          <span className="sr-only sm:not-sr-only">{isPending ? 'Searching…' : 'Search'}</span>
        </button>
      </div>
      <span className="sr-only" aria-live="polite">{isPending ? 'Searching…' : ''}</span>

      {/* Phones: work-type tabs, then one swipeable row with filters, sort and
          categories. From sm the filters and sort move up beside the tabs
          (`contents` lets the same controls take part in the outer grid). */}
      <div className="mt-3 sm:mt-6 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-y-5 xl:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div
          role="group"
          aria-label="Work arrangement and relocation"
          className="no-scrollbar -mx-5 flex gap-4 overflow-x-auto border-b border-line px-5 xs:gap-5 sm:mx-0 sm:gap-6 sm:px-0"
        >
          {WORKPLACE_OPTIONS.map(option => (
            <button key={option.value} type="button" aria-pressed={workplace === option.value}
              onClick={() => { if (!isPending) setParam('workplace', option.value); }}
              className={cn(
                'min-h-12 shrink-0 whitespace-nowrap border-b-[3px] pt-[3px] text-[15px] font-semibold transition-colors duration-150 sm:text-md',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                workplace === option.value ? 'border-primary text-ink' : 'border-transparent text-ink-3 hover:text-ink',
              )}
            >{option.label}</button>
          ))}
        </div>

        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 py-1 sm:contents">
          {/* Job type, level and date are pills from xl up. Below that the same
              three fields live in the "Filters" panel instead, so each filter
              has exactly one control per breakpoint. */}
          <div className="hidden items-center gap-2 border-b border-line pb-1 xl:flex">
            <PillSelect aria-label="Filter by job type" value={type} active={!!type} onChange={e => setParam('type', e.target.value)}>
              {TYPES.map(o => <option key={o.value} value={o.value}>{o.value === '' ? 'Job type' : o.label}</option>)}
            </PillSelect>
            <PillSelect aria-label="Filter by experience level" value={level} active={!!level} onChange={e => setParam('level', e.target.value)}>
              {LEVELS.map(o => <option key={o.value} value={o.value}>{o.value === '' ? 'Level' : o.label}</option>)}
            </PillSelect>
            <PillSelect aria-label="Filter by date posted" value={posted} active={!!posted} onChange={e => setParam('posted', e.target.value)}>
              {POSTED_WITHIN.map(o => <option key={o.value} value={o.value}>{o.value === '' ? 'Date posted' : o.label}</option>)}
            </PillSelect>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:border-b sm:border-line sm:pb-1 sm:pl-2">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
              aria-controls="advanced-filters-panel"
              className={cn(pill, showFilters || activeFilterCount > 0 ? pillActive : pillIdle, 'inline-flex items-center gap-2 px-4')}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters
              {activeFilterCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[12px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <PillSelect aria-label="Sort jobs" value={effectiveSort} onChange={e => setParam('sort', e.target.value)}>
              {SORTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </PillSelect>
          </div>

          <div role="group" aria-label="Categories" className="no-scrollbar flex gap-2 sm:col-span-full sm:-mx-6 sm:overflow-x-auto sm:px-6 sm:py-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
            {CATEGORIES.map(cat => (
              <button key={cat} type="button" aria-pressed={category === cat} onClick={() => setParam('category', cat)}
                className={cn(pill, 'px-4', category === cat ? 'border-ink bg-ink text-surface' : pillIdle)}>
                {cat === 'all' ? 'All categories' : CATEGORY_META[cat]?.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Always rendered, so the note is announced when it appears. */}
      <p aria-live="polite" className={cn('max-w-[62ch] text-sm leading-relaxed text-ink-3', workplace === 'relocation' && 'mt-3')}>
        {workplace === 'relocation' && 'Roles that explicitly mention relocation assistance or visa sponsorship. Check the employer’s terms.'}
      </p>

      {/* Advanced filters panel */}
      {showFilters && (
        <div id="advanced-filters-panel" className="mt-3 rounded-lg border border-line bg-surface p-5 shadow-card animate-fade-in motion-reduce:animate-none sm:mt-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            <CountrySelect value={country} onChange={v => setParam('country', v)} />
            <FilterSelect id="filter-region"   label="Region"   value={region}   onChange={v => setParam('region', v)}   options={REGIONS} />
            {/* Pills in the toolbar from xl up. */}
            <div className="xl:hidden">
              <FilterSelect id="filter-type"   label="Job type" value={type}     onChange={v => setParam('type', v)}     options={TYPES} />
            </div>
            <div className="xl:hidden">
              <FilterSelect id="filter-level"  label="Level"    value={level}    onChange={v => setParam('level', v)}    options={LEVELS} />
            </div>
            {SALARY_FILTER_ENABLED && (
              <FilterSelect id="filter-salary" label="Salary"   value={salary}   onChange={v => setParam('salary', v)}   options={SALARY_RANGES} />
            )}
            <FilterSelect id="filter-timezone" label="Timezone" value={timezone} onChange={v => setParam('timezone', v)} options={TIMEZONES} />
            <div className="xl:hidden">
              <FilterSelect id="filter-posted" label="Date posted" value={posted} onChange={v => setParam('posted', v)}  options={POSTED_WITHIN} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className="max-w-[62ch] text-sm leading-relaxed text-ink-3">
              Location filters match text in the job listing. Confirm eligible hiring countries with the employer.
            </p>
            {activeFilterCount > 0 && (
              <Button variant="secondary" onClick={clearAll} className="w-full sm:w-auto">Clear all filters</Button>
            )}
            {/* The panel fills a phone screen; this puts the results back in view. */}
            <Button onClick={() => setShowFilters(false)} className="w-full sm:hidden">Show results</Button>
          </div>
        </div>
      )}

      {/* Active filter chips */}
      {hasActiveChips && (
        <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-5">
          <span className="sr-only">Active filters:</span>
          {category !== 'all' && (
            <FilterChip
              label={CATEGORY_META[category as keyof typeof CATEGORY_META]?.label}
              onRemove={() => setParam('category', 'all')}
            />
          )}
          {type    && <FilterChip label={TYPES.find(t => t.value === type)?.label}     onRemove={() => setParam('type',    '')} />}
          {level   && <FilterChip label={LEVELS.find(l => l.value === level)?.label}   onRemove={() => setParam('level',   '')} />}
          {country && <FilterChip label={COUNTRIES.find(c => c.value === country)?.label} onRemove={() => setParam('country', '')} />}
          {region  && <FilterChip label={REGIONS.find(r => r.value === region)?.label} onRemove={() => setParam('region', '')} />}
          {timezone && <FilterChip label={TIMEZONES.find(t => t.value === timezone)?.label} onRemove={() => setParam('timezone', '')} />}
          {salary && <FilterChip label={SALARY_RANGES.find(r => r.value === salary)?.label} onRemove={() => setParam('salary', '')} />}
          {posted  && <FilterChip label={POSTED_WITHIN.find(p => p.value === posted)?.label} onRemove={() => setParam('posted', '')} />}
        </div>
      )}
    </div>
  );
}

// Helper for the server component to expose Clear-all without a separate
// client roundtrip.
export function ClearAllButton() {
  const router = useRouter();
  return (
    <button onClick={() => router.push('/jobs')}
      className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'h-11 px-3 text-sm text-primary-ink hover:text-primary-ink')}>
      Clear all
    </button>
  );
}

// Remote-only inline toggle for the results header.
export function RemoteToggleLink() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const remoteOnly = (searchParams.get('remote') ?? 'true') !== 'false';
  function toggle() {
    const p = new URLSearchParams(searchParams.toString());
    if (remoteOnly) p.set('remote', 'false'); else p.delete('remote');
    p.delete('page');
    router.push(`/jobs?${p.toString()}`);
  }
  return (
    <button onClick={toggle}
      className="ml-2 rounded-sm text-[13px] font-semibold text-primary-ink underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      {remoteOnly ? 'Show on-site jobs too →' : 'Remote only →'}
    </button>
  );
}
