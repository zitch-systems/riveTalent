import Link from 'next/link';

type Tier = {
  name: string;
  price: string;
  per: string;
  tag: string;
  features: string[];
  cta: string;
  primary?: boolean;
  pop?: boolean;
};

const TIERS: Tier[] = [
  {
    name: 'Free',
    price: '₦0',
    per: 'forever',
    tag: 'Start a shortlist and try applying.',
    features: [
      'Browse and filter remote roles',
      'Save jobs for later',
      '3 applications in your first 7 days',
    ],
    cta: 'Create free account',
  },
  {
    name: 'Day Pass',
    price: '₦500',
    per: '/ 24 hours',
    tag: 'For a focused day of applications.',
    features: [
      'Up to 10 applications',
      'Access application links for 24 hours',
      'No subscription, no auto-renew',
    ],
    cta: 'View Day Pass',
  },
  {
    name: 'Pro',
    price: '₦2,999',
    per: '/ month',
    tag: 'Unlimited applying, every day.',
    features: [
      'Unlimited apply-link unlocks',
      'Save your CV to apply faster',
      'Application tracker',
      'Employer profiles and daily alerts',
    ],
    cta: 'Compare Pro plans',
    primary: true,
    pop: true,
  },
];

export function Pricing() {
  return (
    <section className="sec sec--tint" id="pricing">
      <div className="wrap">
        <div className="section-head">
          <span className="section-kicker">Simple pricing</span>
          <h2>Choose how often you apply</h2>
          <p>
            Browse for free. Choose a Day Pass or Pro if you need more applications.
          </p>
        </div>
        <div className="price-grid">
          {TIERS.map((t) => (
            <div key={t.name} className={`ptier${t.pop ? ' ptier--pop' : ''}`}>
              {t.pop ? <span className="pt-badge">Most popular</span> : null}
              <div className="pt-name">{t.name}</div>
              <div className="pt-price">
                <b>{t.price}</b>
                <span>{t.per}</span>
              </div>
              <p className="pt-tag">{t.tag}</p>
              <ul className="pt-list">
                {t.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <Link href={t.name === 'Free' ? '/register' : '/pricing#' + (t.primary ? 'pro' : 'daily')} className={`btn ${t.primary ? 'btn-primary' : 'btn-ghost'} btn-lg pt-cta`}>
                {t.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
