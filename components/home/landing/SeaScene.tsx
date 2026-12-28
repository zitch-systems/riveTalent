'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Pause, Play } from 'lucide-react';
import eveningTerrace from '@/public/images/scenes/evening-terrace.jpg';
import seaDesk from '@/public/images/scenes/sea-desk-waves.jpg';
import { setMotionOff, useMotionOff } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { clipFor, savesData, type Clip } from './moving-sea';

// new URL() lets the build give each file a hashed address that browsers can
// keep, and keeps the requests out of the middleware.
const DAY: Clip = {
  wide: new URL('../../../public/videos/closing-sea-day.mp4', import.meta.url).href,
  phone: new URL('../../../public/videos/closing-sea-day-phone.mp4', import.meta.url).href,
};
const NIGHT: Clip = {
  wide: new URL('../../../public/videos/closing-sea-night.mp4', import.meta.url).href,
  phone: new URL('../../../public/videos/closing-sea-night-phone.mp4', import.meta.url).href,
};

// A silent loop laid exactly over its still photo: same framing, and only the
// water differs. It loads when the section comes near the screen and stops
// when it leaves. Hidden by CSS (other theme, reduced motion) it never loads,
// so the photo stands.
function MovingSea({ clip, still, onStart, className }: { clip: Clip; still: boolean; onStart: () => void; className: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || still || typeof IntersectionObserver === 'undefined') return;
    let near = false;
    const update = () => {
      // No width means hidden: it must not fetch a file for a size of zero.
      if (!near || !video.clientWidth) { video.pause(); return; }
      // With data saver on, a clip that is already here may go on.
      const file = savesData(navigator) ? video.getAttribute('src') : clipFor(clip, video.clientWidth, video.clientHeight);
      if (!file) return;
      // A clip that never arrived is asked for again.
      if (video.error || video.getAttribute('src') !== file) video.src = file;
      video.muted = true;
      // Refused in a phone's low-power mode: the photo stays.
      video.play().catch(() => {});
    };
    // A busy phone reports several sightings in one go; the last one is now.
    const seen = new IntersectionObserver((sightings) => { near = sightings[sightings.length - 1].isIntersecting; update(); }, { rootMargin: '200px 0px' });
    const turned = new ResizeObserver(() => { if (near) update(); });
    // Phones stop videos behind a locked screen and don't always start them again.
    const back = () => { if (!document.hidden) update(); };
    seen.observe(video);
    turned.observe(video);
    document.addEventListener('visibilitychange', back);
    return () => { seen.disconnect(); turned.disconnect(); document.removeEventListener('visibilitychange', back); video.pause(); };
  }, [clip, still]);

  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      disablePictureInPicture
      preload="none"
      tabIndex={-1}
      onPlaying={() => { setMoving(true); onStart(); }}
      className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-700 motion-reduce:hidden', moving ? 'opacity-100' : 'opacity-0', className)}
    />
  );
}

// The closing picture: a desk by the sea, or in dark mode a terrace after
// sunset. Both photos are lazy and the other theme's is display: none, so only
// one is ever fetched.
export function SeaScene() {
  const still = useMotionOff();
  // The switch comes with the first wave, or at once for whoever paused before.
  // Then it stays: a tap on it must not make it vanish.
  const [hasSwitch, setHasSwitch] = useState(false);
  if (still && !hasSwitch) setHasSwitch(true);
  const sea = { still, onStart: () => setHasSwitch(true) };

  return (
    <>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 top-20 -z-10 lg:top-0 dark:hidden">
        <Image src={seaDesk} alt="" placeholder="blur" fill sizes="(min-width: 1024px) 100vw, 240vw" className="object-cover object-[47%_30%]" />
        <MovingSea {...sea} clip={DAY} className="object-[47%_30%]" />
        <div className="absolute inset-x-0 top-0 h-[30%] bg-gradient-to-b from-[#cfe6fc] to-transparent lg:hidden" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 -z-10 hidden dark:block">
        <Image src={eveningTerrace} alt="" placeholder="blur" fill sizes="(min-width: 640px) 100vw, 140vw" className="object-cover object-[50%_56%]" />
        <MovingSea {...sea} clip={NIGHT} className="object-[50%_56%]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(7_14_28/0.5),rgb(7_14_28/0.12)_60%,rgb(7_14_28/0))]" />
      </div>
      {hasSwitch && (
        <button
          type="button"
          onClick={() => setMotionOff(!still)}
          aria-label={still ? 'Play animations' : 'Pause animations'}
          className="absolute bottom-4 right-4 grid h-11 w-11 place-items-center rounded-full border border-white/30 bg-navy/60 text-white transition-colors duration-150 hover:bg-navy/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:hidden sm:bottom-6 sm:right-6"
        >
          {still ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
        </button>
      )}
    </>
  );
}
