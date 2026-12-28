// Display labels for the /resources guide categories (lib/resources.ts), and
// the photos behind the country guides: a tile for the hub, a wide scene for
// the guide itself. Each photo shows the country it stands for.
import type { StaticImageData } from 'next/image';
import lagos from '@/public/images/cities/lagos.jpg';
import nairobi from '@/public/images/cities/nairobi.jpg';
import capeTown from '@/public/images/cities/cape-town.jpg';
import accra from '@/public/images/cities/accra.jpg';
import lagosLagoon from '@/public/images/scenes/lagos-lagoon.jpg';
import nairobiTowers from '@/public/images/scenes/nairobi-towers.jpg';
import capeTownWide from '@/public/images/scenes/cape-town.jpg';
import accraWide from '@/public/images/scenes/accra.jpg';

const RESOURCE_CATEGORIES: Record<string, string> = {
  'getting-started': 'Getting started',
  'salary':          'Salary',
  'tools':           'Tools',
  'country-guide':   'Country guides',
  'interview':       'Interview',
  'cv':              'CV & cover letter',
  'remote-life':     'Remote life',
  'skills':          'Skills & roadmaps',
};

export function resourceCategory(cat: string): { label: string } {
  return { label: RESOURCE_CATEGORIES[cat] ?? cat };
}

export const GUIDE_PHOTOS: Record<string, { tile: StaticImageData; wide: StaticImageData; position?: string }> = {
  'remote-jobs-nigeria-2026':      { tile: lagos,    wide: lagosLagoon },
  'remote-jobs-kenya-2026':        { tile: nairobi,  wide: nairobiTowers, position: 'object-[70%_40%]' },
  'remote-jobs-south-africa-2026': { tile: capeTown, wide: capeTownWide,  position: 'object-[60%_30%]' },
  'remote-jobs-ghana-2026':        { tile: accra,    wide: accraWide,     position: 'object-[52%_60%]' },
};
