import Link from 'next/link';

export function CtaBand() {
  return (
    <section className="cta-band">
      <div className="wrap cta-inner">
        <h2>Build your shortlist</h2>
        <p>Create a free account to save interesting roles and return to them later.</p>
        <div className="cta-actions">
          <Link href="/register" className="btn btn-primary btn-lg">Create free account</Link>
          <Link href="/jobs" className="btn btn-lg" style={{ borderColor: 'rgba(255,255,255,0.35)', color: '#fff' }}>Browse Jobs</Link>
        </div>
      </div>
    </section>
  );
}
