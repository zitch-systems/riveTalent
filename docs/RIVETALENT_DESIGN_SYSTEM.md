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
3. **One calm system.** Navy and blue carry the brand; cyan marks AI; colour
   is otherwise reserved for status. Surfaces are quiet so content stands out.
4. **Accessible by default.** WCAG 2.2 AA contrast, visible focus, 44px touch
   targets, reduced-motion support, semantic HTML first.
5. **Built for every screen.** Mobile is designed, not shrunk. Dark mode is a
   first-class theme, not an inversion.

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
- `mist` #EFF6FF: soft brand wash for hero backgrounds.
- `accent` (cyan #06B6D4, `accent-light` #67E8F9, `accent-dark` #0E7490):
  the AI accent. Replaces the old orange, which is retired.
- `night-950…600`: navy surfaces for dark-mode bands.
- `bg-ai-gradient` / `text-ai-gradient`: blue → cyan, for one hero word or one
  AI moment per screen at most.

### Rules

- Text on `canvas`/`surface` uses `ink`, `ink-2` or `ink-3`. Use `ink-4` for
  meta text only; never for anything a person must read to act.
- Status colour always comes with a word or icon, never colour alone.
- `stone-*` and `slate-*` classes still work (they alias the neutral scale with
  readable dark-mode values) but new code uses the semantic tokens.

## 4. Typography

Plus Jakarta Sans for everything (`font-sans`, `font-display`, `font-body` all
resolve to it), loaded with `next/font` as `--font-jakarta`.

| Role | Class | Size / weight |
| --- | --- | --- |
| Display 1 (landing H1) | `text-display-1 font-extrabold` | fluid 40–72px, tight tracking |
| Display 2 (section titles) | `text-display-2 font-extrabold` | fluid 32–52px |
| Display 3 | `text-display-3 font-bold` | fluid 26–36px |
| Page title (app) | via `<PageHeader>` | 26/30px extrabold |
| Card title | `text-lg font-bold tracking-[-0.015em]` | 18px |
| Lead | `text-fluid-lead text-ink-3` | fluid 17–20px |
| Body | `text-[15px]` or `text-base`, `leading-relaxed` | 15–16px |
| Meta | `text-[13px] text-ink-4` | 13px |
| Small | `text-xs` | 12px, line height 1.5 |
| Eyebrow | `<Eyebrow>` | 12px bold, uppercase, 0.14em tracking |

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
- Marketing sections: `py-20 sm:py-28`, alternating `canvas` and `surface`
  backgrounds (`dark:bg-night-900` for the alternate band).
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
(hover, popovers), `shadow-float` (menus, floating UI), `shadow-glow` (rare
brand emphasis). In dark mode borders do most of the work; shadows are subtle.

## 7. Iconography

- `lucide-react` only, outline style, `strokeWidth` 1.8–2 (default 2 is fine
  for 16px). Sizes: 16px inline, 18–20px in buttons and nav, 24px in feature
  tiles.
- Icons that carry meaning need a text label or `aria-label`; decorative icons
  get `aria-hidden="true"`.
- Inside a tinted tile use `<IconBadge tone=…>`.
- No emoji in product UI.

## 8. Imagery

- Photography: warm, natural, real working contexts with diverse people,
  especially African and global remote professionals. Files live in
  `public/images/` with sources in `public/images/CREDITS.md` (Pexels licence).
- Always `next/image` with a static import (`placeholder="blur"`), correct
  `sizes`, and `alt=""` when decorative.
- **Never** pair stock photography with a name, quote, job title or outcome.
  Testimonials require a real, consenting member.
- UI mock cards layered on photos are illustrations: mark them `aria-hidden`
  and keep their numbers plausible and generic.

## 9. Illustration

`components/brand/Illustrations.tsx` provides ring-motif spot illustrations
for empty and error states: `SearchArt`, `UnlinkedArt` (errors, 404),
`SavedArt`, `ApplicationsArt`, `DocumentArt`, `InterviewArt`, `AlertsArt`.
They use theme tokens, so they adapt to dark mode. Use one per state, at
120–160px wide.

## 10. Motion

- Easing: `ease-out` = `cubic-bezier(0.16, 1, 0.3, 1)` for entrances and hover.
- Durations: 150ms (colour), 200ms (hover lift, menus), 300–500ms (section
  reveals). Nothing loops except loaders and the logo marquee.
- Hover lift on interactive cards: `-translate-y-0.5` plus `shadow-raised`.
- Scroll reveals: `rt-reveal` (CSS scroll-driven, progressive enhancement).
- Reduced motion: global rules shorten all animation; add
  `motion-reduce:animate-none` / `motion-reduce:hover:translate-y-0` on any
  bespoke motion.
- Loading: `<BrandLoader>` (two rings pulsing in turn) for page-level waits,
  `<Skeleton>` for content placeholders, `<Spinner>` inside buttons.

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
| `IconBadge` | `tone`: primary, ai, success, warning, danger, neutral, navy. `size` | Icon in a tinted tile |
| `Eyebrow` | `tone`: primary, ai, light | Section kicker. `light` is for navy panels (light blue dot); only `ai` takes the cyan dot |
| `SectionHeading` | `eyebrow`, `title`, `description`, `align` | Marketing sections |
| `PageHeader` | `title`, `description`, `actions`, `eyebrow` | Top of every app page |
| `Stat` | `label`, `value`, `hint`, `icon`, `tone` | Dashboard metrics |
| `MatchRing` | `value` 0–100, `size`, `label` | Fit scores; colour by band, value always printed |
| `Skeleton` | | Loading placeholders |
| `EmptyState` | `art`, `icon`, `title`, `description`, `actions`, `compact` | Every list needs one |
| `InlineAlert` | `tone`, `title`, `icon` | Form and page messages |
| `Field`, `Label`, `Input`, `Textarea`, `Select` | `Field`: `id`, `label`, `hint`, `error`, `optional` | 44px controls with `line-control` borders; errors use `role="alert"` |
| `toast()` (`useUIStore`) | `message`, `type`: success, error, info, warning. `duration` in ms (default 4000; 0 keeps it until dismissed) | Errors are announced assertively (`role="alert"`) and stay at least 10s; the rest are polite (`role="status"`) and stay at least 6s. Hovering or focusing the stack holds every toast until 2s after the pointer and focus leave. |
| `StatusScreen`, `StatusJobSearch` (`components/system`) | `art`, `eyebrow`, `title`, `titleId`, `description`, `actions` | Full-page 404 and error states. `titleId` makes the h1 focusable for error boundaries; `StatusJobSearch` is a no-JS GET search to `/jobs?q=` |
| `Logo`, `LogoMark`, `AppIcon` | `tone`, `title` | See section 2 |
| `BrandLoader`, `BrandLoaderScreen` | `size`, `label` | `role="status"` built in |

Legacy CSS component classes (`.card`, `.input`, `.badge`, `.chip`,
`.skeleton`, `.job-prose`) are restyled with the new tokens so older pages stay
consistent; prefer the React components in new code.

## 12. Content and voice

- Plain, direct, warm. Speak to one person ("you"). Sentence case everywhere.
- Name things the same way every time: "Find jobs", "Career tools",
  "Job Match", "CV Builder", "Cover Letters", "AI Interview",
  "Interview Prep", "CV review", "Day Pass", "Pro". Tool names are product
  names, so they keep their capitals inside sentence-case copy.
- Buttons say what happens ("Create free account", "Unlock apply link"), not
  "Submit" or "Click here".
- **AI honesty rule.** On the web, only Interview Prep
  (`/api/ai/interview-prep`) and CV review (`/api/ai/cv-review`) call an AI
  model. Job Match, the CV score, the cover-letter generator and the mock
  interview score run in the browser. In the mobile app, CV review,
  interview prep and the cover letter call model-backed Supabase edge
  functions, so those three rows may carry the AI label there. Describe what
  each tool does; label only model-backed features with `AIBadge`. Update
  this list when that changes.
- **Daily AI limits.** Both AI routes allow 1 use a day on a free account
  and 20 a day on a Day Pass or Pro. Quote those numbers, not "Pro only".
- **Numbers.** Show live counts from the database, or no number. Never
  hard-code audience size, success rates or employer endorsements.
- **Employer identity** on public pages follows the paywall rules already in
  the code ("Hidden Company"); do not reveal it in design mocks either.
- Prices come from `lib/paystack/plans.ts`; never type a price into a
  component.

## 13. Patterns

- **Page anatomy (app):** `PageHeader` → primary content → secondary panels.
  Actions sit top right on desktop and stack under the title on mobile.
- **Forms:** one column, labels above fields, hint text under the label,
  errors under the field in `danger-ink` with `role="alert"`, primary button
  at the end, full width on mobile.
- **Empty states:** illustration, one-line title, one sentence of help, one
  primary action.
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
- **Loading:** skeletons that match the final layout; avoid layout shift.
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
for brand bands (`dark:bg-night-900`) or imagery. Check every screen in both
themes.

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
