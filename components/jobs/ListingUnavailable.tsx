import Link from 'next/link';
import { CloudOff } from 'lucide-react';

export function ListingUnavailable({ title, retry }: { title: string; retry: string }) {
  return (
    <section className="max-w-xl mx-auto px-5 py-20 text-center" role="status">
      <CloudOff aria-hidden className="mx-auto text-brand-600 dark:text-brand-400 mb-5" size={36} />
      <h1 className="text-2xl font-display font-bold mb-3">{title}</h1>
      <p className="text-stone-600 dark:text-stone-300 mb-6">We couldn’t load the latest information. Please try again in a moment.</p>
      <a href={retry} className="inline-block bg-brand-700 hover:bg-brand-800 text-white rounded-xl px-6 py-3 font-semibold">Try again</a>
      <Link href="/resources" className="block underline mt-5">Explore career guides</Link>
    </section>
  );
}
