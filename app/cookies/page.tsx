import type { Metadata } from 'next';
import { LegalDoc, type LegalSection } from '@/components/legal/LegalDoc';
export const metadata: Metadata = { title: 'Cookie Policy' };

const SECTIONS: LegalSection[] = [
  { id: 'what-are-cookies', heading: 'What Are Cookies', body: <p>Cookies are small text files stored on your device. We use them to keep you logged in and remember your preferences.</p> },
  { id: 'cookies-we-use', heading: 'Cookies We Use', body: <p>Session cookies (authentication), preference cookies (theme, language), and analytics cookies (anonymous usage data to improve the platform).</p> },
  { id: 'managing-cookies', heading: 'Managing Cookies', body: <p>You can disable cookies in your browser settings. Note that disabling cookies may prevent you from staying logged in.</p> },
  { id: 'contact', heading: 'Contact', body: <p>Questions? Email us at <a href="mailto:hello@remotejobs44.com">hello@remotejobs44.com</a>.</p> },
];

export default function CookiesPage() {
  return (
    <LegalDoc
      title="Cookie Policy"
      updated="January 2025"
      sections={SECTIONS}
    />
  );
}
