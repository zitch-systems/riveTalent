// Which file the closing sea plays, and when it should not play at all.
export interface Clip { wide: string; phone: string }

// Upright phones see the middle of the picture. Their file has the same
// framing, but water they cannot see stands still, which saves about a third
// of the data. In a wider box that still water would show.
const PHONE_SHAPE = 0.88;

export function clipFor(clip: Clip, width: number, height: number): string {
  return width / height < PHONE_SHAPE ? clip.phone : clip.wide;
}

/** Data saver is on, or the connection is 2G. Only some browsers say. */
export function savesData(nav: object): boolean {
  const { connection } = nav as { connection?: { saveData?: boolean; effectiveType?: string } };
  return !!connection?.saveData || !!connection?.effectiveType?.includes('2g');
}
