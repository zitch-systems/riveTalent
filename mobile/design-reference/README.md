# Archived: RemoteJobs44 mobile design reference

**Do not build from this folder.** It holds the design handoff for the retired
RemoteJobs44 brand: an orange accent, the old wordmark and logo tile, and copy
with numbers and claims the product cannot back. The app is now RiveTalent AI.

## Where the current design lives

- **Design system:** [`docs/RIVETALENT_DESIGN_SYSTEM.md`](../../docs/RIVETALENT_DESIGN_SYSTEM.md),
  section 16 "Mobile app (Expo)". The app shares the web's palette, semantic
  light and dark colours, type scale, shape, content and voice rules and
  accessibility checklist (sections 2 to 15). The app keeps its own fonts,
  Sora and DM Sans.
- **Tokens:** [`mobile/src/theme/tokens.ts`](../src/theme/tokens.ts): palette,
  light and dark colours, type scale, spacing, radii, touch target, motion and
  shadows. Screens read colours through `useTheme()` from `mobile/src/theme`.
- **Components:** [`mobile/src/components/ui.tsx`](../src/components/ui.tsx)
  (Txt, Button, IconButton, Chip, Pill, Field, Card, EmptyState and more) and
  [`mobile/src/components/BrandMark.tsx`](../src/components/BrandMark.tsx)
  (the Match Link mark, the app icon tile and the full logo, drawn from the
  web's outlined SVG paths).

## What is in this folder

| File | Status |
| --- | --- |
| `RemoteJobs44-Mobile-App.html` | Archived prototype of the old brand. History only. |
| `colors_and_type.css` | Archived RemoteJobs44 tokens. Replaced by `mobile/src/theme/tokens.ts`. |
| `fonts/` | Sora and DM Sans variable fonts. The app loads its fonts from the `@expo-google-fonts` packages, not from here. |

Nothing in the archived files is approved for the product: not the colours,
not the logo, and not the copy, numbers or claims.
