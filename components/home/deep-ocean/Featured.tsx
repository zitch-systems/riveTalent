import { CATEGORY_META } from '@/lib/utils';
import Link from 'next/link';
import { LandingJob, payLabel, ageLabel, tintFor, workplaceLabel } from './data';

export function Featured({ jobs }: { jobs: LandingJob[] }) {
  const cards = jobs.slice(0, 6);
  if (cards.length === 0) return null;

  return (
    <section className="sec">
      <div className="wrap">
        <div className="discover-heading">
          <h2>Latest remote jobs</h2>
          <Link href="/jobs">See all <span aria-hidden>→</span></Link>
        </div>
        <div className="fcard-grid">
          {cards.map(job => {
            const tint = tintFor(job.category);
            const category = CATEGORY_META[job.category as keyof typeof CATEGORY_META]?.label ?? 'Other';
            return (
              <Link key={job.id} href={`/jobs/${job.id}`} prefetch={false} className={`fcard${job.featured ? ' fcard--featured' : ''}`}>
                <div className="fcard-top">
                  <span className="category-tag" style={{ ['--lm-bg' as string]: tint.bg, ['--lm-fg' as string]: tint.fg }}>
                    {category}
                  </span>
                </div>
                <h3 className="fcard-title">{job.title}</h3>
                <p className="fcard-co">{job.location}</p>
                <div className="fcard-tags">
                  <span className="fcard-type">
                    {job.type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-')}
                  </span>
                  <span className="fcard-type">{workplaceLabel(job)}</span>
                  {job.relocationSupported ? <span className="fcard-type">Relocation offered</span> : null}
                </div>
                <div className="fcard-foot">
                  {payLabel(job) ? <span className="fcard-pay">{payLabel(job)}</span> : <span />}
                  <span className="fcard-age">{ageLabel(job)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
