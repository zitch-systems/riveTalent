// Display labels and icons for the /resources guide categories (lib/resources.ts).
import { BookOpen, Compass, Banknote, Wrench, Globe2, Mic, FileText, Coffee, GraduationCap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export const RESOURCE_CATEGORIES: Record<string, { label: string; icon: LucideIcon }> = {
  'getting-started': { label: 'Getting started',   icon: Compass },
  'salary':          { label: 'Salary',            icon: Banknote },
  'tools':           { label: 'Tools',             icon: Wrench },
  'country-guide':   { label: 'Country guides',    icon: Globe2 },
  'interview':       { label: 'Interview',         icon: Mic },
  'cv':              { label: 'CV & cover letter', icon: FileText },
  'remote-life':     { label: 'Remote life',       icon: Coffee },
  'skills':          { label: 'Skills & roadmaps', icon: GraduationCap },
};

export function resourceCategory(cat: string): { label: string; icon: LucideIcon } {
  return RESOURCE_CATEGORIES[cat] ?? { label: cat, icon: BookOpen };
}
