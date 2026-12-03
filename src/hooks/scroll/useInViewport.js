import { useEffect, useRef, useState } from 'react';

// Nothing may wait on a transition: with no observer, reduced motion, or a
// background tab that freezes transitions, `instant` shows the content at once.
export default function useInViewport({ rootMargin = '-12% 0px -8% 0px' } = {}) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  const [instant, setInstant] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const skip = () => {
      setInstant(true);
      setShown(true);
    };

    if (
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      skip();
      return;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        if (document.hidden) skip();
        else setShown(true);
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  return { ref, shown, instant };
}
