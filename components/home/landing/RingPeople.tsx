'use client';
// Drawn people who look out from behind the hero rings and say hello. First
// someone where you live, then someone where the team works answers, then a
// stranger pops up between them: one voice at a time. CSS does the moving
// (.rt-people in app/globals.css). After each round, while nobody is in sight,
// the next three take over.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import sheet from '@/public/images/people.svg';
import { cn } from '@/lib/utils';
import { CITIES, type City } from './cities';

/** Drawings on the sheet, in three rows of four. */
const PEOPLE = 12;

export function RingPeople({ here, there }: { here: City; there: City }) {
  const stage = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  // Off screen the stage is empty: not every browser rests what it cannot show.
  const [seen, setSeen] = useState(true);
  // Rounds are counted; `since` is the one these two cities began with.
  const [now, setNow] = useState({ here, there, round: 0, since: 0, rightFirst: false });

  useEffect(() => {
    const image = new Image();
    image.onload = () => setLoaded(true);
    image.src = sheet.src;
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver(sightings => setSeen(sightings[sightings.length - 1].isIntersecting));
    watch.observe(stage.current!);
    return () => watch.disconnect();
  }, []);

  // Another city: everyone ducks, then somebody from the new place comes first.
  const ducking = now.here !== here || now.there !== there;
  useEffect(() => {
    if (!ducking) return;
    const timer = setTimeout(() => setNow(was => ({ here, there, round: was.round + 1, since: was.round + 1, rightFirst: was.here === here })), 240);
    return () => clearTimeout(timer);
  }, [ducking, here, there]);

  // In seconds. When the page opens, the rings link up before anyone shows.
  const start = now.since ? 0 : 1.1;
  const first = { up: start, say: start + 0.6, onRound: () => setNow(was => ({ ...was, round: was.round + 1 })) };
  const second = { up: start + 1.2, say: start + 3, answers: true };
  const [left, right] = now.rightFirst ? [second, first] : [first, second];
  // Steps of five bring all twelve people round, never the same one twice in a
  // row, and jump to a city far from the last one.
  const who = now.round * 5;
  const elsewhere = CITIES.filter(city => city !== now.here && city !== now.there);
  const say = (words: string[]) => words[(now.round - now.since) % words.length];
  return (
    <div ref={stage} className={cn('rt-people', ducking && 'rt-ducking')}>
      {loaded && seen && (
        <>
          <Person className="rt-person-left" since={now.since} who={who} word={say(now.here.hello)} {...left} />
          <Person className="rt-person-right" since={now.since} who={who + 2} word={say(now.there.hello)} {...right} />
          <Person className="rt-person-middle" since={now.since} who={who + 6} word={elsewhere[(who + 2) % elsewhere.length].hello[0]} up={start + 6.2} say={start + 6.8} />
        </>
      )}
    </div>
  );
}

function Person({ className, since, who, word, up, say, answers, onRound }: {
  className: string;
  /** A new number starts the movement from the beginning. */
  since: number;
  who: number;
  word: string;
  /** Seconds until the person comes up, and until they speak. */
  up: number;
  say: number;
  /** Speaks second, so says nothing while the picture stands still. */
  answers?: boolean;
  /** Called when this person's round starts again. */
  onRound?: () => void;
}) {
  const drawing = who % PEOPLE;
  const face = { backgroundImage: `url(${sheet.src})`, backgroundPosition: `${(drawing % 4) / 0.03}% ${Math.floor(drawing / 4) * 50}%` };
  return (
    <div className={cn('rt-person', className)} style={{ '--up': `${up}s`, '--say': `${say}s` } as CSSProperties}>
      <div className="rt-seat">
        <div key={since} className="rt-peek" style={face} onAnimationIteration={onRound} />
      </div>
      <div key={since} className={cn('rt-hello', answers && 'rt-answer')}>
        {word}
        <svg viewBox="0 0 18 17" fill="#fff" stroke="#0b1220" strokeWidth="2" strokeLinejoin="round"><path d="M4 0 1 16 17 3" /></svg>
      </div>
    </div>
  );
}
