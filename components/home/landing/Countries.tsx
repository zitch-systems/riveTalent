import { Container } from '@/components/ui/primitives';
import { CountryWall } from './CountryWall';

export function Countries({ renderedAt }: { renderedAt: number }) {
  return (
    <section aria-labelledby="countries-title" className="py-14 sm:py-24">
      <Container>
        <div className="max-w-[60ch]">
          <h2 id="countries-title" className="text-display-2 font-extrabold text-ink">Jobs by country</h2>
          <p className="mt-3 text-balance text-base leading-relaxed text-ink-3 sm:mt-4 sm:text-md">
            Each window opens on roles that list that country, or work from anywhere. Where it’s night, the lights are on.
          </p>
        </div>
        <CountryWall renderedAt={renderedAt} />
      </Container>
    </section>
  );
}
