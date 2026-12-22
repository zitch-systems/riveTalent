import { HeroSearch } from './HeroSearch';

export function Hero() {
  return (
    <section className="discovery-hero" aria-labelledby="home-heading">
      <div className="wrap">
        <div className="discovery-copy">
          <p className="discovery-kicker">Global job board</p>
          <h1 id="home-heading">Find your next<br /><em>remote job.</em></h1>
          <p className="intro">See where employers hire, compare published salaries and save jobs that fit your skills.</p>
          <HeroSearch />
        </div>
      </div>
    </section>
  );
}
