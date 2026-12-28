// The site's search field: one rounded bar with the button inside it. Used by
// the landing hero, the jobs page and the "not found" pages.
export const searchPill =
  'flex items-center rounded-full border border-line-control bg-surface p-1.5 pl-5 shadow-raised transition-[border-color,box-shadow] duration-150 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/35 sm:pl-6';
export const searchPillInput =
  'h-12 w-0 min-w-0 flex-1 border-0 bg-transparent p-0 text-[16px] text-ink placeholder:text-ink-4 focus:outline-none focus:ring-0 sm:text-md';
// A round icon button on phones; its label shows from sm (wrap the label in
// `sr-only sm:not-sr-only`).
export const searchPillButton =
  'ml-2 inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-[14px] text-[15px] font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:px-6';
