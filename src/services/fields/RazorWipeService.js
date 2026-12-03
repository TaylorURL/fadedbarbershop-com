import { FieldContext } from '@app/context/fields/FieldContext.js';

let wipeRaf = 0;

// One pass of the clippers across the whole viewport, used when the route
// changes so a new page arrives cut rather than faded in.
export function razorWipe(duration = 1000) {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  cancelAnimationFrame(wipeRaf);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('faded:wipe'));
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    FieldContext.wipe = t < 1 ? t : 0;
    if (t < 1) wipeRaf = requestAnimationFrame(step);
  };
  wipeRaf = requestAnimationFrame(step);
}
