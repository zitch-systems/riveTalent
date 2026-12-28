# RiveTalent AI design system

The visual and interaction system for RiveTalent AI (formerly RemoteJobs44).
It covers the web app (Next.js + Tailwind) and maps onto the Expo app.
Code is the source of truth: tokens live in `app/globals.css` and
`tailwind.config.js`, components in `components/ui/` and `components/brand/`.

## 1. Principles

1. **Clarity before decoration.** Job seekers scan. Every screen leads with
   the decision the person is making (is this role for me? what do I do next?).
2. **Honest by design.** Show only what the data supports. No invented
   statistics, no stock photos presented as members, no "AI" label on features
   that do not call a model (see section 12).
3. **Real places.** Remote work happens somewhere. Pages open on a real
   photo of a city, a workplace or a view, in the light that place has now.
   The photos carry the colour, so everything around them stays quiet.
4. **One calm system.** Navy and blue carry the brand; cyan marks AI; colour
   is otherwise reserved for status.
5. **Accessible by default.** WCAG 2.2 AA contrast, visible focus, 44px touch
   targets, reduced-motion support, semantic HTML first.
6. **Phone first.** Most visitors are on a phone, so each page is composed at
   390px and then widened. Dark mode is a first-class theme, not an inversion.

What we leave out, because it makes a page look like a template: small labels
above headings, all-caps labels, one coloured word in a headline, facts strung
together with middle dots, arrows at the end of links and buttons, rows of
identical white cards, gradient washes and glows, and sections that fade in on
scroll.

## 2. Brand

### Logo: "Match Link"

Two interlocked rings: talent (navy) meets opportunity (blue). Wordmark set in
Plus Jakarta Sans Bold, "RiveTalent" in navy and "AI" in blue.

| Asset | Component / file |
| --- | --- |
| Full logo | `<Logo />` (`components/brand/Logo.tsx`), `public/brand/rivetalent-logo.svg`, `-on-dark.svg` |
| Mark only | `<LogoMark />`, `public/brand/rivetalent-mark.svg`, `-on-dark.svg` |
| App icon (navy tile) | `<AppIcon />`, `public/brand/rivetalent-icon.svg`, `public/icons/*` |
| Raster wordmark | `public/brand/rivetalent-wordmark-light.png` / `-dark.png` (emails, OG) |

`tone` prop: `auto` (navy, white in dark mode; the default), `light` (always
navy), `dark` (white, for navy or photo backgrounds), `mono` (inherits
`currentColor`). Pass `title=""` when the logo sits next to visible brand text,
so screen readers don't hear the name twice.

Rules:
- Clear space: at least the height of one ring on every side.
- Minimum size: logo 96px wide (22px tall); mark 16px tall.
- Never recolour the rings individually, stretch, outline, add effects, or set
  the wordmark in another font. Never put the `auto` logo on a photo; use
  `tone="dark"` on a navy scrim.
- In running text the name is "RiveTalent AI" (capital T, space before AI).

## 3. Colour

All colours are tokens. Components use semantic names, never raw hex. Each
semantic token is an `R G B` CSS variable, so Tailwind opacity modifiers work
(`bg-primary/15`).

### Semantic tokens

| Token (Tailwind) | Light | Dark | Use |
| --- | --- | --- | --- |
| `canvas` | #F6F8FC | #070E1C | Page background |
| `surface` | #FFFFFF | #0F1B30 | Cards, sheets, menus |
| `surface-2` | #F1F5FA | #14223B | Insets, table heads, input fills |
| `surface-3` | #E8EEF6 | #192A46 | Hover and pressed states |
| `line` | #E2E8F0 | #1E3150 | Hairlines, card borders |
| `line-strong` | #CBD5E1 | #2A4066 | Dividers that must be seen, secondary buttons, disabled field borders |
| `line-control` | #7D8AA0 | #66758C | Form-control borders (`Input`, `Select`, `Textarea`): 3:1 against the field fill in both themes (3.5:1 on white, 3.4:1 on the dark fill `surface-2`). Hover deepens to `ink-4`; focus turns the border `primary` and adds a 3px `primary/35` ring (the jobs and hero search boxes use the same ring). Cards keep `line`. |
| `ink` | #0F1E38 | #EEF2F7 | Headings, primary text |
| `ink-2` | #435064 | #B6C2D4 | Body text |
| `ink-3` | #5B687C | #94A2B8 | Secondary text, descriptions |
| `ink-4` | #5F6C84 | #8090A7 | Meta text, inactive nav, table heads (AA: 5.3:1 on surface, 5.0:1 on canvas, 4.8:1 on surface-2) |
| `ink-5` | #9AA6B8 | #5D6B82 | Disabled text, input placeholders (fields always carry a visible label), decorative icons and separators. Never for readable text. |
| `primary` | #2563EB | #2563EB | Primary actions, selected states |
| `primary-hover` | #1D4ED8 | #1D4ED8 | Hover for primary fills (darkens in both themes so white text stays 6.7:1) |
| `primary-ink` | #1D4ED8 | #7DB2FF | Links and active nav text |
| `primary-soft` / `-soft-ink` | #EFF6FF / #1E40AF | #13254A / #93C5FD | Tinted chips, selected rows |
| `ai` | #06B6D4 | #06B6D4 | AI sparks and graphics (not text) |
| `ai-ink` / `ai-soft` | #0E7490 / #ECFEFF | #67E8F9 / #092838 | AI labels |
| `success` (`-ink`, `-soft`) | #16A34A | | Positive status |
| `warning` (`-ink`, `-soft`) | #F59E0B | | Needs attention |
| `danger` (`-hover`, `-ink`, `-soft`) | #DC2626 (hover #B91C1C) | | Errors, destructive actions; white text on the hover tone stays 6.5:1 |

### Brand palettes (fixed in both themes)

- `navy` #0F1E38 (`navy-deep` #070E1C): brand surfaces such as the footer,
  CTA bands and the app icon.
- `brand-50…950`: the blue scale (600 = #2563EB). Prefer `primary` in UI.
- `mist` #EFF6FF: soft brand tint (hover on white buttons, badges).
- `accent` (cyan #06B6D4, `accent-light` #67E8F9, `accent-dark` #0E7490):
  the AI accent. Replaces the old orange, which is retired.
- `night-950…600`: navy surfaces for dark-mode bands.

### Rules

- Text on `canvas`/`surface` uses `ink`, `ink-2` or `ink-3`. Use `ink-4` for
  meta text only; never for anything a person must read to act.
- Status colour always comes with a word or icon, never colour alone.
- `stone-*` and `slate-*` classes still work (they alias the neutral scale with
  readable dark-mode values) but new code uses the semantic tokens.

## 4. Typography

Plus Jakarta Sans for everything (`font-sans`, the default), loaded with
`next/font` as `--font-jakarta`.

| Role | Class | Size / weight |
| --- | --- | --- |
| Landing headline | `text-hero font-extrabold` | fluid 30–72px, one short sentence per line |
| Display 1 (hub pages, closing scenes) | `text-display-1 font-extrabold` | fluid 36–68px, tight tracking |
| Display 2 (landing sections, articles, jobs) | `text-display-2 font-extrabold` | fluid 30–52px |
| Display 3 | `text-display-3 font-bold` | fluid 24–36px |
| Section heading (content pages) | `text-xl sm:text-2xl font-extrabold tracking-[-0.025em]` | 24/30px |
| Item title (list rows, steps) | `text-md font-bold tracking-[-0.015em]` | 17px |
| Page title (app) | via `<PageHeader>` | 26/30px extrabold |
| Card title | `text-lg font-bold tracking-[-0.015em]` | 20px |
| Lead | `text-fluid-lead text-ink-3` | fluid 17–20px |
| Body | `text-[15px]` or `text-base`, `leading-relaxed` | 15–16px |
| Meta | `text-[13px] text-ink-4` | 13px |
| Small | `text-xs` | 12px, line height 1.5 |

- Labels are sentence case and sit beside the thing they describe. A heading
  never gets a small label above it; `MarketingHero` takes a `label` only for
  an article's category, which the title does not carry.
- **12px is the floor** for anything a person reads, badges and captions
  included. `text-xs` is 12px and is the smallest step in the scale; do not
  reach for `text-[9px]`–`text-[11px]`.
- Headings use negative tracking (built into the display sizes) and
  `text-wrap: balance` (global).
- Numbers that change or align use `tabular` (tabular-nums).
- Line length: 60–75 characters for reading text (`max-w-2xl`).

## 5. Layout and spacing

- 4px base grid; Tailwind spacing scale only.
- `<Container>`: `narrow` (768px, articles and forms), `default` (1200px),
  `wide` (1360px, dashboards and admin tables). Gutters 20/24/32px.
- Marketing sections: `<MarketingSection>` (`py-16 sm:py-24`), alternating
  `canvas` and `surface` backgrounds (`dark:bg-night-900` for the alternate
  band).
- Lists of similar things are ruled rows on phones and become cards or columns
  from `md` only where there is something to compare (jobs, plans).
- Phone chrome: a 68px header and a 72px tab bar, both solid. From `md` the
  header is frosted (`.glass-nav`), solid again under
  `prefers-reduced-transparency`.
- App pages: 24–32px between blocks, 16px inside cards.
- Breakpoints: `xs` 480, `sm` 640, `md` 768, `lg` 1024, `xl` 1280.

## 6. Shape and elevation

| Radius | Value | Use |
| --- | --- | --- |
| `rounded-sm` | 6px | Small chips inside dense UI |
| `rounded-md` | 10px | Buttons, inputs, menu items |
| `rounded-lg` | 16px | Cards, panels |
| `rounded-xl` | 24px | Feature cards, pricing, hero media |
| `rounded-2xl` | 32px | Large marketing media |
| `rounded-full` | | Badges, pills, avatars |

Shadows: `shadow-xs` (inputs), `shadow-card` (resting cards), `shadow-raised`
(hover, popovers, the search field) and `shadow-float` (menus, floating UI).
In dark mode borders do most of the work; shadows are subtle.

## 7. Iconography

- `lucide-react` only, outline style, `strokeWidth` 1.8–2 (default 2 is fine
  for 16px). Sizes: 16px inline, 18–20px in buttons and nav, 24px in feature
  tiles.
- Icons that carry meaning need a text label or `aria-label`; decorative icons
  get `aria-hidden="true"`.
- Icons sit next to the text they explain. `<IconBadge>` (an icon in a tinted
  tile) is for the signed-in app, admin, dialogs and form confirmations;
  public pages use photos instead.
- No emoji in product UI.

## 8. Imagery

Real photos of real places are the main visual element. They live in
`public/images/`, and every file has a row in `public/images/CREDITS.md`. The
one video, the closing sea, is in `public/videos/` and credited there too.

| Folder | What | Used by |
| --- | --- | --- |
| `cities/` | One photo per city, by day | Hero rings, country wall, country, city and timezone pages, job pages |
| `cities/ring/` | Closer day crops of Lagos and London, with open sky behind the clock | Hero rings only |
| `cities/night/` | The same cities after dark | The same places, when it is night there |
| `scenes/` | Workplaces, buildings and views; the whole Earth for roles that hire worldwide | Page headers, closing scenes, sign-in, status screens, worldwide jobs |
| `work/` | One desk or room per job category | Category wall, category pages, job pages |

**Choosing a photo**

- World scenes: skylines, offices, desks with a view, streets, water. No
  portraits; people appear only small or out of focus.
- Free for commercial use (Pexels licence). Leave out or paint out company
  logos, adverts and political posters, and say so in the credits.
- Name a place only when the photo's own page confirms it. If no confirmed
  photo exists, use a neutral workplace instead (Port Harcourt does this).
- **Never** pair a photo of a person with a name, quote, job title, salary or
  outcome. Testimonials require a real, consenting member. A job may carry a
  photo of the place it names, or of its kind of work.
- Do not suggest that a photo is live. The clock is live; the picture is not.
- No invented listings, match scores or results on public pages, not even
  labelled as examples. Show a real open job, or leave the card out.

**Day and night**

A photo of a place follows the sun there, not the clock: at 5 pm in December
London is dark while Lagos, at 6 pm, is still light. `sun.ts` in
`components/home/landing/` works out the height of the sun from the place and
the date, and `lightNow()` in `time-fit.ts` turns it into one of three states:
the day photo, the day photo dimmed for dusk, or the night photo, which takes
over shortly after sunset. The server picks one with `renderTime()` and the
browser corrects it, so a phone rarely downloads both. Fifteen of the cities
have a night photo (`night` in `cities.ts`); the rest stay on the dimmed day
photo. A place in a new time zone needs a row in `SUN_AT`.

**Text on photos**

- The shade belongs to the text, not to the photo. Put `bg-shade` on the element
  that holds the copy, with `pt-24` above it, and the shade always reaches as
  high as the text does, however long the title is. Tiles and captions use
  `bg-shade-tile` with `pt-12`. Desktop headers with the copy on the left use
  `bg-shade-side`, which follows the 1200px page column.
- Never set a shade as a percentage of the photo: a longer title climbs out of
  it onto a bright sky.
- Automatic checkers skip text on images, so measure it: 4.5:1 for text, 3:1
  for large text, from 320px up, and for places at dawn, midday and night.
- The hero clock is the exception. By day a blue is multiplied into the photo
  (`.rt-sky`), so sky and cloud turn blue and buildings keep their detail. Each
  city sets how much it needs (`sky` in `cities.ts`): after changing a photo,
  raise it until the small am/pm line reaches 4.5:1 on both sides. By night a
  soft shadow does the same job (`.rt-shade`).
- On phones the title sits on the photo and longer copy moves below it.

**Technical**

- Always `next/image` with a static import (`placeholder="blur"`), correct
  `sizes`, and `alt=""` when decorative. Only the header's photos load
  eagerly.
- Sources are at most 1800px wide and about 300KB; `next/image` serves AVIF or
  WebP at the size needed.
- For a light and a dark version of a scene, render both with `dark:hidden` and
  `hidden dark:block`. Both are lazy, so only the visible one is downloaded.

## 9. Illustration

`components/brand/Illustrations.tsx` provides ring-motif spot illustrations
for empty and error states inside a page: `SearchArt`, `UnlinkedArt`,
`SavedArt`, `ApplicationsArt`, `DocumentArt`, `InterviewArt`, `AlertsArt`.
They use theme tokens, so they adapt to dark mode. Use one per state, at
120–160px wide. Full-page states (404, closed role, crash) use a photo through
`StatusScreen`.

## 10. Motion

- Easing: `ease-out` = `cubic-bezier(0.16, 1, 0.3, 1)` for entrances and hover.
- Durations: 150ms (colour), 200ms (hover lift, menus).
- Four things keep moving. Do not add a fifth without taking one away:
  - **People behind the rings** (`RingPeople`): drawn people look out from behind
    the two circles of the landing page and say hello the way it is said in the
    chosen cities, one voice at a time. The owner chose them over water rings, a
    flat city and flowing lines. Greetings are in `cities.ts`: at most eleven
    characters, so that the bubble fits a 320px screen. The drawings are twelve
    on one sheet, `public/images/people.svg`. They are nobody in particular:
    never give them a name, a claim or a quote about the service.
  - **Logo**, wherever it is drawn (`Logo`, `LogoMark`, `AppIcon` and the
    loader): every 4 seconds the two links part, turn once and lock. The owner
    asked for it to move often and everywhere, also while someone reads. It
    turns only once where there is no button to pause it: on the way back to the
    app after a payment, and on the last-resort error page.
  - **Mark behind the footer** (`.rt-wheel`): one turn every 48 seconds.
  - **Closing sea** (`SeaScene`): real waves behind the photo at the end of the
    landing page. It starts when the visitor gets there and stops when it leaves
    the screen. A new clip must be silent, loop without a visible cut, match its
    photo exactly and stay under 500 KB for phones and 700 KB for wide screens.
- One switch stops them all: "Pause animations" in the footer, on the sea, in
  the members' settings and in the admin menu.
  `lib/motion.ts` keeps the choice on the device and sets `data-motion="off"` on
  `<html>`; a line in `app/layout.tsx` does so before the first paint. Anything
  new that loops must obey it.
- With reduced motion everything stands still. The sea also stays a photo in a
  phone's low-power mode, and on data saver or 2G where the browser says so
  (Chrome and other Chromium browsers; not iPhone or Firefox).
- Loops move only `transform` and `opacity`, and pause off screen
  (`content-visibility: auto`; the people leave the page, for older iPhones).
  The logo keeps going there: `content-visibility` would cut its rings off, and
  all of them together keep a phone busy for only about 1% of the time.
- On the landing page the two rings slide together once on load, and slide again
  when a visitor changes a city, because the overlap is the information.
  Sections do not animate in on scroll.
- Hover lift on interactive cards: `-translate-y-0.5` plus `shadow-raised`.
- Reduced motion: global rules shorten all animation; add
  `motion-reduce:animate-none` / `motion-reduce:hover:translate-y-0` on any
  bespoke motion.
- Loading: `<BrandLoader>` (the turning mark inside an orbit) for page-level
  waits, `<Skeleton>` for content placeholders, `<Spinner>` inside buttons.
- Where a loading screen may go: only beside pages built on request (`/jobs`,
  a job, `/companies`, the admin area). A `loading.tsx` covers its whole folder,
  and on a page built ahead React paints it first and holds the finished page
  back for at least 300 ms. `app/loading-screens.test.ts` keeps the list. For
  taps that beat the prefetch, `RouteProgress` draws a thin line along the top.
- The first frame should already be right: the rings carry their photo's base
  colour, and a few inline lines in `TimeRings` set both clocks before the
  page's code arrives.

## 11. Components

Import from `@/components/ui/primitives`, `@/components/ui/Button`,
`@/components/ui/Field`, `@/components/brand/*`. All are server-safe except
where noted.

| Component | Key props | Notes |
| --- | --- | --- |
| `Button` / `buttonVariants` | `variant`: primary, navy, secondary, soft, ghost, danger, link, light, outline-light. `size`: sm (36), md (44), lg (48), xl (56), icon, icon-sm. `block`, `loading` | Use `buttonVariants()` on `<Link>`. One primary action per view. Client component. |
| `Container` | `size`: narrow, default, wide; `as` | Page width and gutters |
| `Card` / `cardVariants` | `variant`: default, flat, raised, inset, interactive. `padding`: none, sm, md, lg | `interactive` for clickable cards |
| `Badge` | `tone`: neutral, primary, ai, success, warning, danger, solid, outline. `size`: sm (20px tall), md (24px tall) | Short labels only; both sizes use 12px text |
| `AIBadge`, `AISpark` | | Only for features that call an AI model |
| `IconBadge` | `tone`: primary, ai, success, warning, danger, neutral, navy. `size` | Icon in a tinted tile (see section 7) |
| `PageHeader` | `title`, `description`, `actions`, `eyebrow` | Top of every app page. `eyebrow` is a slot for a badge or back link, not a label |
| `Stat` | `label`, `value`, `hint`, `icon`, `tone` | Dashboard metrics |
| `MatchRing` | `value` 0–100, `size`, `label` | Fit scores; colour by band, value always printed |
| `Skeleton` | | Loading placeholders |
| `EmptyState` | `art`, `icon`, `title`, `description`, `actions`, `compact` | Every list needs one |
| `InlineAlert` | `tone`, `title`, `icon` | Form and page messages |
| `Field`, `Label`, `Input`, `Textarea`, `Select` | `Field`: `id`, `label`, `hint`, `error`, `optional` | 44px controls with `line-control` borders; errors use `role="alert"` |
| `toast()` (`useUIStore`) | `message`, `type`: success, error, info, warning. `duration` in ms (default 4000; 0 keeps it until dismissed) | Errors are announced assertively (`role="alert"`) and stay at least 10s; the rest are polite (`role="status"`) and stay at least 6s. Hovering or focusing the stack holds every toast until 2s after the pointer and focus leave. |
| `searchPill`, `searchPillInput`, `searchPillButton` (`ui/search-pill`) | class strings | The one search field: landing hero, jobs page, not-found pages |
| `MarketingHero` | `title`, `lead`, `image`, `imageClassName`, `size`, `narrow`, `back`, `label`, `actions` | Page opener. With `image` it is a full-bleed scene; without, a plain heading |
| `MarketingSection` | `tone`: canvas, surface. `size` | Section band |
| `MarketingCta` | `title`, `description`, `actions`, `scene`: rooftop, lagos | Closing scene, with a day and a night photo |
| `ChipRow` | `label`, `items` | In-page links: one swipeable row on phones, wraps from `sm` |
| `Byline`, `ArticleToc`, `BlogPostShell` | | Articles and guides |
| `RangeBar` | `low`, `high`, `max` | Pay ranges. Decorative: the figures are always printed beside it |
| `ProGate` | `title`, `children` | Locked page for Pro-only sections |
| `SliceListing`, `PhotoIndex` (`components/jobs`) | | Job listing pages (country, city, skill…) and their index pages |
| `PlacePhoto`, `PlaceTime` (`jobs/PlaceClock`) | `photo`, `timeZone`, `renderedAt` | A place in its current light, and the time there. Client components |
| `slicePhoto()`, `jobPhoto()` (`jobs/slice-photos`) | | The photo for a listing page or a job. A job shows a place only when its location names exactly one |
| `StatusScreen`, `StatusJobSearch` (`components/system`) | `photo`, `photoClassName`, `title`, `titleId`, `description`, `actions` | Full-page 404, closed role and error states. `titleId` makes the h1 focusable for error boundaries; `StatusJobSearch` is a no-JS GET search to `/jobs?q=` |
| `AuthScreen`, `BackToLogin` (`components/auth`) | `photo`: river, lagoon. `title`, `lead` | Sign-in, sign-up and password screens |
| `Logo`, `LogoMark`, `AppIcon` | `tone`, `title` | See section 2 |
| `BrandLoader`, `BrandLoaderScreen` | `size`, `label` | `role="status"` built in |

Legacy CSS component classes (`.card`, `.input`, `.badge`, `.chip`,
`.skeleton`, `.job-prose`) are restyled with the new tokens so older pages stay
consistent; prefer the React components in new code.

## 12. Content and voice

- Plain, direct, warm. Speak to one person ("you"). Sentence case everywhere.
- Name things the same way every time: "Find jobs", "Rive AI",
  "Courses", "Job Match", "CV Builder", "Cover Letters", "Mock Interview",
  "Interview Prep", "CV review", "Day Pass", "Pro". Tool names are product
  names, so they keep their capitals inside sentence-case copy.
- Buttons say what happens ("Create free account", "Unlock apply link"), not
  "Submit" or "Click here".
- **AI honesty rule.** "Rive AI" is the family name for Job Match, CV
  Builder, Cover Letters, Mock Interview and Interview Prep, and all five call
  an AI model (`app/api/ai`), as does the CV review on the profile. The family
  name says so, so menu and list rows need no AI chip. Job Match, Cover
  Letters and Mock Interview also keep a quick version without AI; say so
  there and never call that output AI. In the mobile app, CV review, interview
  prep and the cover letter call model-backed Supabase edge functions.
  Describe what each tool does. Update this list when that changes.
- **Daily AI limits.** Each tool allows 1 use a day on a free account and 20
  a day on a Day Pass or Pro; reading a CV for Rive AI allows 3 a day free
  (`RIVE_LIMITS` in `lib/rive/types.ts`). Quote those numbers, not "Pro only".
- **Numbers.** Show live counts from the database, or no number. Never
  hard-code audience size, success rates or employer endorsements. Call a
  count "remote" only when it filters on remote: `fetchRemoteTotal()` gives
  the same number `/jobs` opens on.
- **Employer identity** on public pages follows the paywall rules already in
  the code. A masked employer reads "Employer name with Pro", so the row says
  how to see it; do not reveal names in design mocks either.
- Prices come from `lib/paystack/plans.ts`; never type a price into a
  component.

## 13. Patterns

- **Page anatomy (public):** a photo scene with the title on it, plain sections
  divided by space and rules, and a closing scene with one primary action.
- **Landing hero (signature):** the logo's two rings as windows on two cities:
  where you live and where the team works. Each shows that city's photo and
  clock, and the more of a 9-to-5 the two share, the deeper the rings link.
  This is the one bold element; keep the rest of the page quiet, and do not
  link two rings anywhere else.
- **Landing role cards:** where the job is comes first. One small blue ring
  shows the place the listing names, beside its location and local time; a
  role that hires worldwide shows the Earth. Then title, pay when published,
  type and age, employer line. `pickRoles()` chooses the six: featured,
  worldwide, then roles that name a place, one picture each.
- **Locations** are printed as the listing writes them, but never "Unknown":
  `statedLocation()` turns placeholders into "Location not stated".
- **Listing pages:** about a place, the header shows that place and its local
  time; about a kind of work, it shows a workplace.
- **Job rows:** ruled rows on phones, cards from `md`. Order: status and age,
  title, employer line, location, pay, then save and apply.
- **Job page:** the title sits on the photo on phones; from `lg` the photo caps
  the apply panel. Key facts are a ruled grid, not tiles.
- **Closing scenes:** `CtaBand` on the landing page and `MarketingCta`
  elsewhere. Below `xl` the copy sits on the photo's sky colour and the photo
  fades in underneath, so copy of any length stays readable.
- **Plans:** one panel split into plans in price order, with Pro on navy.
  They stack in the same panel on phones.
- **Sign-in screens:** on phones the form is a sheet over the photo's lower
  edge; from `md` the photo is a window beside it.
- **Page anatomy (app):** `PageHeader` → primary content → secondary panels.
  Actions sit top right on desktop and stack under the title on mobile.
- **Forms:** one column, labels above fields, hint text under the label,
  errors under the field in `danger-ink` with `role="alert"`, primary button
  at the end, full width on mobile.
- **Empty states (app):** illustration, one-line title, one sentence of help,
  one primary action.
- **Errors:** say what happened and what to do next; offer retry and a way
  home. Never show raw error codes as the headline. Error boundaries
  (`app/error.tsx`, `app/global-error.tsx`) wire "Try again" to Next's
  `retry()`, which re-fetches before re-rendering (`reset()` only
  re-renders), and move focus to the h1 on mount.
- **Not found:** lead with a job search (`StatusJobSearch`), then ways to
  browse and a way home. A job id with no record shows "This role is no
  longer available" with search and category links; a closed role we still
  know about keeps its "position closed" view.
- **Toasts:** short confirmations and errors only; anything a person must
  act on belongs on the page. See `toast()` in section 11 for timing.
- **Loading:** skeletons use the page's own grid, including the photo band, so
  nothing moves when the content arrives.
- **Tables (admin):** `surface` card, `surface-2` header row, 13–14px text,
  numeric columns right-aligned and `tabular`, row hover `surface-2`, sticky
  header when the table scrolls.
- **Status:** `Badge` with a status tone and a word ("Applied", "Interview",
  "Offer", "Rejected").

## 14. Accessibility checklist

- Text contrast 4.5:1 (3:1 for 18px+ or bold 14px+); UI boundaries 3:1
  (form controls use `line-control`). Readable text is 12px or larger.
- Focus: global `:focus-visible` ring; never remove outlines without a
  replacement.
- Touch targets at least 44 × 44px on mobile.
- Landmarks: one `h1` per page, logical heading order, `nav` labels, skip link.
- Forms: every control has a label; errors are announced.
- Motion: honour `prefers-reduced-motion`.
- Dialogs and menus: Radix primitives (focus trap, Escape, `aria-*`).

## 15. Dark mode

`class` strategy via `next-themes` (default light). Semantic tokens switch
automatically, so most components need no `dark:` classes. Use `dark:` only
for brand bands (`dark:bg-night-900`) or imagery. Closing scenes switch to an
evening photo; city photos follow the clock, not the theme. Check every screen
in both themes.

## 16. Mobile app (Expo)

The Expo app uses the same palette and type: navy `#0F1E38`, blue `#2563EB`,
mist `#EFF6FF`, AI cyan `#06B6D4`, and the same semantic light/dark values.
App identifiers in `mobile/app.json` are managed by the technical rebrand and
must not change here.

## 17. Migrating older screens

| Old | New |
| --- | --- |
| `bg-white`, `dark:bg-stone-900` | `bg-surface` |
| `bg-stone-50`, page `bg-[#f8faff]` | `bg-canvas` or `bg-surface-2` |
| `border-stone-200 dark:border-stone-800` | `border-line` |
| `text-stone-900 dark:text-white` | `text-ink` |
| `text-stone-600/500` | `text-ink-2` / `text-ink-3` |
| `text-stone-400` | `text-ink-4` (meta only) |
| `bg-brand-600 hover:bg-brand-700` | `<Button>` or `bg-primary hover:bg-primary-hover` |
| `text-brand-600` links | `text-primary-ink` |
| orange accent, `accent-*` used as a CTA | `primary` for actions; `ai`/`accent` only for AI moments |
| Hand-made spinners or "Loading..." text | `Spinner`, `Skeleton`, `BrandLoader` |
| Emoji as icons | lucide icon or `IconBadge` |
| "RemoteJobs44" in UI copy | "RiveTalent AI" (legal identity, legacy email addresses and social URLs stay until the technical migration changes them) |
