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
import { useEffect, useRef, useState, useTransition, type ReactNode, type SelectHTMLAttributes } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search, SlidersHorizontal, X, MapPin, Banknote, Briefcase, TrendingUp,
  Clock, Globe2, Timer, Flag, Code2, Palette, Info,
  DollarSign, Handshake, Database, Users, Package, Scale, Settings2, Sparkles,
} from 'lucide-react';
import { parseWorkplace, WORKPLACE_OPTIONS } from '@/lib/jobs/workplace-filter';
import { cn, CATEGORY_META } from '@/lib/utils';
import { Button, Spinner, buttonVariants } from '@/components/ui/Button';
import { Field, Select } from '@/components/ui/Field';
import type { JobCategory, JobType, JobLevel } from '@/lib/types';

const CATEGORIES: (JobCategory | 'all')[] = ['all','engineering','design','marketing','finance','sales','data','hr','product','legal','operations','other'];
const CAT_ICONS: Record<string, React.ReactNode> = {
  all:         <Globe2     className="h-4 w-4 shrink-0" aria-hidden="true" />,
  engineering: <Code2      className="h-4 w-4 shrink-0" aria-hidden="true" />,
  design:      <Palette    className="h-4 w-4 shrink-0" aria-hidden="true" />,
  marketing:   <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />,
  finance:     <DollarSign className="h-4 w-4 shrink-0" aria-hidden="true" />,
  sales:       <Handshake  className="h-4 w-4 shrink-0" aria-hidden="true" />,
  data:        <Database   className="h-4 w-4 shrink-0" aria-hidden="true" />,
  hr:          <Users      className="h-4 w-4 shrink-0" aria-hidden="true" />,
  product:     <Package    className="h-4 w-4 shrink-0" aria-hidden="true" />,
  legal:       <Scale      className="h-4 w-4 shrink-0" aria-hidden="true" />,
  operations:  <Settings2  className="h-4 w-4 shrink-0" aria-hidden="true" />,
  other:       <Sparkles   className="h-4 w-4 shrink-0" aria-hidden="true" />,
};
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

// Compact pill select for the quick filters row (sm and up). leading-tight
// keeps the label centred inside the 36px pill with the forms plugin's
// vertical padding.
function PillSelect({ active, className, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { active: boolean }) {
  return (
    <select
      {...props}
      className={cn(
        'h-9 cursor-pointer rounded-full border pl-3.5 pr-8 text-[13px] font-medium leading-tight transition-colors duration-150',
        'focus:outline-none focus:ring-0 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
        active
          ? 'border-primary/40 bg-primary-soft text-primary-soft-ink focus:border-primary/40'
          : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink focus:border-line-strong dark:bg-surface-2',
        className,
      )}
    />
  );
}

function FilterSelect({ id, label, value, onChange, options, icon }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[]; icon?: ReactNode;
}) {
  return (
    <Field id={id} label={<span className="inline-flex items-center gap-1.5">{icon}{label}</span>}>
      <SelectControl id={id} aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </SelectControl>
    </Field>
  );
}

function FilterChip({ label, onRemove }: { label: string | undefined; onRemove: () => void }) {
  if (!label) return null;
  return (
    <span className="inline-flex min-h-11 items-center gap-0.5 rounded-full bg-primary-soft pl-3.5 pr-1 text-[13px] font-semibold text-primary-soft-ink ring-1 ring-inset ring-primary/20 sm:min-h-8">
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
    <Field id="filter-country" label={<span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" />Country</span>}>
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

const fieldIcon = 'h-3.5 w-3.5 text-ink-4';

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
      <div className="rounded-xl border border-line bg-surface p-3 shadow-raised sm:p-4">
        {/* Work arrangement first: it decides which roles are in scope. */}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
          <div
            role="group"
            aria-label="Work arrangement and relocation"
            className="grid grid-cols-6 gap-1 rounded-[12px] bg-surface-2 p-1 ring-1 ring-inset ring-line sm:inline-flex sm:self-start"
          >
            {WORKPLACE_OPTIONS.map((option, index) => (
              <button key={option.value} type="button" aria-pressed={workplace === option.value}
                onClick={() => { if (!isPending) setParam('workplace', option.value); }}
                className={cn(
                  index < 3 ? 'col-span-2' : 'col-span-3',
                  'min-h-11 rounded-[9px] px-1.5 text-[12.5px] font-semibold transition-[background-color,color,box-shadow] duration-150 xs:text-[13px] sm:px-4',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:ring-offset-surface-2',
                  workplace === option.value
                    ? 'bg-surface text-primary-ink shadow-xs ring-1 ring-line dark:bg-surface-3'
                    : 'text-ink-3 hover:bg-surface/60 hover:text-ink',
                )}
              >{option.label}</button>
            ))}
          </div>
          {/* Below sm only the relocation note shows (it changes what the
              results mean); the general tip would push results off screen.
              The live region itself always stays rendered so the note is
              announced when it appears. */}
          <p className={cn('items-start gap-1.5 text-[13px] leading-snug text-ink-3 lg:flex-1', workplace === 'relocation' ? 'flex' : 'sr-only sm:not-sr-only sm:flex')} aria-live="polite">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-4" aria-hidden="true" />
            <span>
              {workplace === 'relocation'
                ? 'Roles that explicitly mention relocation assistance or visa sponsorship. Check the employer’s terms.'
                : 'Choose where you work, then narrow by role and hiring location. Remote does not always mean worldwide.'}
            </span>
          </p>
        </div>

        {/* Search row */}
        <div className="mt-3 flex flex-col gap-2 md:flex-row">
          <div className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-[12px] border border-line-control bg-surface pl-3.5 pr-1 shadow-xs transition-[border-color,box-shadow] duration-150 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/35 dark:bg-surface-2">
            {isPending
              ? <Spinner className="h-[18px] w-[18px] shrink-0 text-primary" />
              : <Search className="h-[18px] w-[18px] shrink-0 text-ink-4" aria-hidden="true" />}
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
              className="h-full min-w-0 flex-1 border-none bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-4"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => { setSearchInput(''); setParam('q', ''); }}
                aria-label="Clear search"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-ink-4 transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex">
            <SelectControl
              aria-label="Sort jobs"
              value={effectiveSort}
              onChange={e => setParam('sort', e.target.value)}
              className="h-12 min-w-0 rounded-[12px] pl-3 pr-8 text-sm font-medium md:w-[168px] md:pl-3.5 md:pr-9"
            >
              {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </SelectControl>
            <Button
              variant={showFilters || activeFilterCount > 0 ? 'soft' : 'secondary'}
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
              aria-controls="advanced-filters-panel"
              className={cn('h-12 rounded-[12px] px-4', (showFilters || activeFilterCount > 0) && 'ring-1 ring-inset ring-primary/25')}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters
              {activeFilterCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[12px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </Button>
            {searchInput && (
              <Button onClick={handleSearch} className="col-span-2 h-12 rounded-[12px] px-6">
                {isPending ? 'Searching…' : 'Search'}
              </Button>
            )}
          </div>
        </div>
        <span className="sr-only" aria-live="polite">{isPending ? 'Searching…' : ''}</span>

        {/* Quick filter pill row */}
        {/* Job Type / Level / Posted Within: quick pills from sm up. Below sm
            they are hidden and the same three fields live in the "Filters"
            panel instead, so each filter has exactly one control per
            breakpoint. */}
        <div className="mt-3 hidden flex-wrap items-center gap-2 sm:flex">
          <span className="mr-1 text-[13px] font-medium text-ink-4">Quick filters</span>
          <PillSelect aria-label="Filter by job type" value={type} active={!!type} onChange={e => setParam('type', e.target.value)}>
            {TYPES.map(o => <option key={o.value} value={o.value}>{o.value === '' ? 'Job Type' : o.label}</option>)}
          </PillSelect>
          <PillSelect aria-label="Filter by experience level" value={level} active={!!level} onChange={e => setParam('level', e.target.value)}>
            {LEVELS.map(o => <option key={o.value} value={o.value}>{o.value === '' ? 'Level' : o.label}</option>)}
          </PillSelect>
          <PillSelect aria-label="Filter by date posted" value={posted} active={!!posted} onChange={e => setParam('posted', e.target.value)}>
            {POSTED_WITHIN.map(o => <option key={o.value} value={o.value}>{o.value === '' ? 'Posted Within' : o.label}</option>)}
          </PillSelect>
        </div>

        {/* Active filter chips */}
        {hasActiveChips && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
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

        {/* Advanced filters panel */}
        {showFilters && (
          <div id="advanced-filters-panel" className="mt-3 rounded-lg border border-line bg-surface-2/60 p-4 animate-fade-in motion-reduce:animate-none sm:p-5">
            <p className="mb-4 flex items-start gap-1.5 text-[13px] leading-snug text-ink-3">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-4" aria-hidden="true" />
              Location filters match text in the job listing. Confirm eligible hiring countries with the employer.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              <div className="col-span-1 sm:col-span-2 lg:col-span-2">
                <CountrySelect value={country} onChange={v => setParam('country', v)} />
              </div>
              <FilterSelect id="filter-region"   label="Region"   value={region}   onChange={v => setParam('region', v)}   options={REGIONS}       icon={<Flag className={fieldIcon} aria-hidden="true" />} />
              {/* Job type, level and posted date are the quick-filter pills
                  from sm up, so the panel only carries them below sm. */}
              <div className="sm:hidden">
                <FilterSelect id="filter-type"   label="Job Type" value={type}     onChange={v => setParam('type', v)}     options={TYPES}         icon={<Briefcase className={fieldIcon} aria-hidden="true" />} />
              </div>
              <div className="sm:hidden">
                <FilterSelect id="filter-level"  label="Level"    value={level}    onChange={v => setParam('level', v)}    options={LEVELS}        icon={<TrendingUp className={fieldIcon} aria-hidden="true" />} />
              </div>
              {SALARY_FILTER_ENABLED && (
                <FilterSelect id="filter-salary" label="Salary"   value={salary}   onChange={v => setParam('salary', v)}   options={SALARY_RANGES} icon={<Banknote className={fieldIcon} aria-hidden="true" />} />
              )}
              <FilterSelect id="filter-timezone" label="Timezone" value={timezone} onChange={v => setParam('timezone', v)} options={TIMEZONES}     icon={<Timer className={fieldIcon} aria-hidden="true" />} />
              <div className="sm:hidden">
                <FilterSelect id="filter-posted" label="Posted"   value={posted}   onChange={v => setParam('posted', v)}   options={POSTED_WITHIN} icon={<Clock className={fieldIcon} aria-hidden="true" />} />
              </div>
              <div className="flex items-end">
                {activeFilterCount > 0 && (
                  <Button variant="secondary" block onClick={clearAll}>
                    <X className="h-4 w-4" aria-hidden="true" /> Clear all filters
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Category chips: one scrolling row below lg, with a fade on the
          right edge as the cue that more chips follow. */}
      <div className="relative">
        <div role="group" aria-label="Categories" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
          {CATEGORIES.map(cat => {
            const m = CATEGORY_META[cat as keyof typeof CATEGORY_META];
            const active = category === cat;
            return (
              <button key={cat} type="button" aria-pressed={active} onClick={() => setParam('category', cat)}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors duration-150 sm:min-h-9',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
                  active
                    ? 'border-ink bg-ink text-surface'
                    : 'border-line bg-surface text-ink-2 shadow-xs hover:border-primary/40 hover:bg-primary-soft hover:text-primary-soft-ink',
                )}>
                <span className={cn(active ? 'text-surface' : 'text-ink-4')}>{CAT_ICONS[cat]}</span>
                {m?.label}
              </button>
            );
          })}
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 -right-5 w-10 bg-gradient-to-l from-canvas to-transparent sm:-right-6 lg:hidden" />
      </div>
    </div>
  );
}

// Helper for the server component to expose Clear-all without a separate
// client roundtrip.
export function ClearAllButton() {
  const router = useRouter();
  return (
    <button onClick={() => router.push('/jobs')}
      className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'h-11 gap-1.5 px-3 text-ink-3 hover:text-ink sm:h-9')}>
      <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear all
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
