/**
 * When the server rendered this page, for the first paint of clocks and
 * photos that then follow the browser's own clock. Call it from server
 * components only: they render once, so reading the time there is safe.
 */
export function renderTime(): number {
  return Date.now();
}
