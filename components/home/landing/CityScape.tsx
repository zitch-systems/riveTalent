// The flat city behind the headline says it twice: homes in front ("Live
// here"), office towers behind ("Find work there"). Plain shapes in one colour
// each. It is drawn on the server, so no code of it reaches the browser.
// Colours, speeds and the pause: .rt-city in app/globals.css.
import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Roof = 'flat' | 'crown' | 'slant' | 'mast' | 'step' | 'dome';
/** Lit windows: one group of digits a floor, from the top down. */
type Tower = [width: number, height: number, roof: Roof, windows?: string];
/** A home, or a tree when there is only a width. */
type Home = [width: number, height: number, roof: number, chimney: boolean] | [width: number];

const FAR: Tower[] = [
  [44, 200, 'flat'], [53, 201, 'flat'], [53, 174, 'slant'], [80, 226, 'step'], [44, 152, 'crown'], [71, 170, 'flat'],
  [89, 168, 'flat'], [62, 229, 'step'], [53, 198, 'mast'], [53, 142, 'mast'], [71, 216, 'slant'], [53, 203, 'step'],
  [44, 213, 'dome'], [80, 158, 'dome'], [71, 211, 'crown'], [62, 150, 'slant'], [62, 153, 'flat'], [62, 153, 'slant'],
  [80, 218, 'mast'], [62, 189, 'slant'], [71, 187, 'step'], [71, 228, 'mast'], [53, 180, 'flat'], [56, 185, 'dome'],
];

const NEAR: Tower[] = [
  [44, 85, 'slant', '10 00 11'], [62, 144, 'dome', '010 010 111 110 100 010'], [89, 123, 'flat', '01110 10111 01110 00111 00101'],
  [89, 113, 'flat', '11010 00111 10001 10110'], [89, 111, 'flat', '11111 10001 11100 10110'], [71, 94, 'mast', '1011 0110 0111'],
  [89, 90, 'slant', '01101 10001 11111'], [62, 121, 'mast', '111 010 011 010 110'], [62, 151, 'dome', '011 111 111 011 000 110 100'],
  [62, 86, 'slant', '111 111 111'], [71, 143, 'flat', '0111 0110 1111 0101 0001 1100'], [44, 116, 'slant', '01 10 00 11 01'],
  [62, 121, 'crown', '011 001 001 101 111'], [53, 85, 'flat', '110 111 100'], [44, 96, 'dome', '11 11 11'],
  [89, 142, 'dome', '01110 11100 11100 10011 10001'], [71, 106, 'flat', '0001 1011 1001 0111'], [89, 103, 'flat', '00111 11001 11111 11111'],
  [58, 128, 'step', '011 001 110 110'],
];

const HOMES: Home[] = [
  [60, 48, 30, true], [92, 48, 30, false], [24], [36], [36], [24], [36], [84, 48, 20, true], [36], [30], [30], [24],
  [84, 42, 30, true], [36], [76, 42, 20, true], [92, 48, 20, true], [60, 24, 20, true], [68, 42, 30, false], [76, 30, 25, true],
];

/** Across in %, down in px, and the only screens it shows on: never behind text. */
const STARS: [x: number, y: number, on?: 'wide' | 'phone'][] = [
  [4, 14], [22, 12], [41, 9], [52, 13], [70, 24], [83, 12], [91, 32], [97, 16],
  [13, 30, 'wide'], [33, 26, 'wide'], [61, 14, 'wide'], [3, 190, 'wide'], [6, 330, 'wide'], [50, 96, 'wide'], [94, 120, 'wide'], [97, 260, 'wide'], [91, 390, 'wide'],
  [2, 306, 'phone'], [97, 300, 'phone'], [95, 470, 'phone'], [4, 478, 'phone'],
];

const TOWERS_HEIGHT = 300;
const HOMES_HEIGHT = 120;
const GROUND = 98;
const GAP = 10;

/** Where each part starts, and the length of the whole strip. */
function lineUp<Part extends readonly [number, ...unknown[]]>(parts: Part[], gap = 0) {
  let length = 0;
  const placed = parts.map((part) => {
    const x = length + gap / 2;
    length += part[0] + gap;
    return { x, part };
  });
  return { placed, length };
}

function drawTower(x: number, [w, h, roof]: Tower) {
  const y = TOWERS_HEIGHT - h;
  const walls = `M${x} ${TOWERS_HEIGHT}V${roof === 'slant' ? y + 20 : y}L${x + w} ${y}V${TOWERS_HEIGHT}Z`;
  switch (roof) {
    case 'crown': return `${walls}M${x + 9} ${y}v-12h${w - 18}v12Z`;
    case 'mast': return `${walls}M${x + 8} ${y}v-9h${w - 16}v9ZM${x + w / 2 - 1.5} ${y - 9}v-28h3v28Z`;
    case 'step': return `${walls}M${x} ${y}v-16h${Math.round(w * 0.55)}v16Z`;
    case 'dome': return `${walls}M${x + 6} ${y}a${w / 2 - 6} ${Math.min(24, w / 2 - 6)} 0 0 1 ${w - 12} 0Z`;
    default: return walls;
  }
}

/** Every window is a short stroke, 7 wide and as tall as the stroke is thick. */
function drawWindows(x: number, [w, h, roof, windows = '']: Tower) {
  const top = TOWERS_HEIGHT - h + (roof === 'slant' ? 34 : 18);
  return windows.split(' ').flatMap((floor, row) => {
    const left = x + (w - floor.length * 13 + 5) / 2;
    return [...floor].map((lit, column) => (lit === '1' ? `M${left + column * 13} ${top + row * 17}h7` : ''));
  }).join('');
}

function drawHome(x: number, home: Home) {
  if (home.length === 1) {
    const [w] = home;
    const r = w / 2;
    return `M${x + r - 2} ${GROUND}v-14h4v14ZM${x} ${GROUND - 9 - r}a${r} ${r} 0 1 1 ${w} 0a${r} ${r} 0 1 1 ${-w} 0Z`;
  }
  const [w, h, roof, chimney] = home;
  const y = GROUND - h;
  return `M${x + 5} ${GROUND}V${y}H${x + w - 5}V${GROUND}ZM${x - 2} ${y + 1}L${x + w / 2} ${y - roof}L${x + w + 2} ${y + 1}Z`
    + (chimney ? `M${Math.round(x + w * 0.7)} ${y}v${2 - roof}h8v${roof - 2}Z` : '');
}

/** Slides past for ever: five copies cover the widest screens, and one copy's
    length further on the picture is the same again. */
function Strip({ id, length, height, seconds, className, children }: { id: string; length: number; height: number; seconds: number; className: string; children: ReactNode }) {
  return (
    <svg className={cn('rt-city-strip', className)} style={{ '--length': `${length}px`, '--height': `${height}px`, '--seconds': seconds } as CSSProperties}>
      <defs><g id={id}>{children}</g></defs>
      <g>{[0, 1, 2, 3, 4].map((copy) => <use key={copy} href={`#${id}`} x={copy * length} />)}</g>
    </svg>
  );
}

function Cloud({ className, width, seconds, from, children }: { className: string; width: number; seconds: number; from: number; children: ReactNode }) {
  return (
    <svg viewBox="0 0 260 98" className={cn('rt-city-cloud', className)} style={{ width, '--seconds': seconds, '--from': from } as CSSProperties}>{children}</svg>
  );
}

export function CityScape() {
  const far = lineUp(FAR);
  const near = lineUp(NEAR);
  const homes = lineUp(HOMES, GAP);

  return (
    <div aria-hidden="true" className="rt-city">
      {[0, 1, 2].map((group) => (
        <svg key={group} className="rt-city-stars" style={{ animationDelay: `${group * -2}s` }}>
          {STARS.filter((_, i) => i % 3 === group).map(([x, y, on]) => (
            <circle key={`${x} ${y}`} cx={`${x}%`} cy={y} r="2" className={on === 'wide' ? 'max-[1359px]:hidden' : on === 'phone' ? 'md:hidden' : undefined} />
          ))}
        </svg>
      ))}
      {/* On phones the clouds stay behind the big headline: lower down they would
          cross the small text or show as a bar under the search field. */}
      <Cloud className="top-1.5 md:top-[7%]" width={150} seconds={110} from={0.2}>
        <circle cx="58" cy="58" r="27" /><circle cx="102" cy="48" r="34" /><rect x="4" y="56" width="172" height="40" rx="20" />
      </Cloud>
      <Cloud className="top-[30px] md:top-[15%]" width={190} seconds={125} from={0.66}>
        <circle cx="74" cy="52" r="34" /><circle cx="122" cy="40" r="40" /><circle cx="166" cy="60" r="26" /><rect x="4" y="52" width="212" height="44" rx="22" />
      </Cloud>
      <Cloud className="top-[32%] max-lg:hidden" width={170} seconds={118} from={0.95}>
        <circle cx="62" cy="60" r="28" /><circle cx="112" cy="46" r="38" /><circle cx="168" cy="56" r="32" /><circle cx="212" cy="68" r="20" /><rect x="4" y="54" width="250" height="42" rx="21" />
      </Cloud>
      <Strip id="rt-far" length={far.length} height={TOWERS_HEIGHT} seconds={150} className="rt-city-far">
        <path d={far.placed.map(({ x, part }) => drawTower(x, part)).join('')} />
      </Strip>
      <Strip id="rt-near" length={near.length} height={TOWERS_HEIGHT} seconds={85} className="rt-city-near">
        <path d={near.placed.map(({ x, part }) => drawTower(x, part)).join('')} />
        <path d={near.placed.map(({ x, part }) => drawWindows(x, part)).join('')} className="rt-city-windows" />
      </Strip>
      {/* The ground reaches a pixel over the joint, so no hairline shows there. */}
      <Strip id="rt-homes" length={homes.length} height={HOMES_HEIGHT} seconds={46} className="rt-city-homes">
        <path d={`M-1 ${HOMES_HEIGHT}V${GROUND}H${homes.length + 1}V${HOMES_HEIGHT}Z${homes.placed.map(({ x, part }) => drawHome(x, part)).join('')}`} />
      </Strip>
    </div>
  );
}
