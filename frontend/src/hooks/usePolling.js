import { useEffect, useRef } from 'react';

/**
 * Calls fn now and then every `ms` milliseconds while the tab is visible (and immediately when the tab
 * becomes visible again). Used for the store order queue, partner offers and live tracking.
 */
export function usePolling(fn, ms, enabled = true) {
  const saved = useRef(fn);
  useEffect(() => {
    saved.current = fn;
  }, [fn]);

  useEffect(() => {
    if (!enabled) return undefined;
    let timer;
    const tick = () => {
      if (document.visibilityState === 'visible') saved.current();
    };
    tick();
    timer = setInterval(tick, ms);
    const onVisible = () => document.visibilityState === 'visible' && saved.current();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ms, enabled]);
}

/** Short beep for new orders / offers. Silently does nothing where audio is blocked. */
export function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    o.start();
    o.stop(ctx.currentTime + 0.6);
  } catch {
    // audio not available
  }
}

/** Google Maps directions link (no API key needed). Destination is "lat,lng" or an address. */
export function directionsUrl(destination) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
