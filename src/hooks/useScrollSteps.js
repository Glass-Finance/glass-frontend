import { useEffect, useRef, useState } from "react";

/**
 * Scroll-driven steps for the "How it works" cards.
 *
 * Layout contract (see the .hiw-track / .hiw-pin rules in index.css):
 *   <div ref={trackRef} class="hiw-track">      ← tall; its extra height is the scroll distance
 *     <div class="hiw-pin"> …card… </div>      ← position: sticky, one viewport tall
 *   </div>
 *
 * While the track scrolls past, the pin stays put and the pinned distance
 * (track height − pin height) is split into `count` equal zones — one per
 * step. Once the last zone ends the pin releases and the page scrolls on.
 *
 * Returns:
 *   trackRef – attach to the tall wrapper
 *   active   – index of the step for the current scroll position
 *   started  – true once the track has come into view (drives the card's
 *              entrance wipe); never goes back to false
 */
export default function useScrollSteps(count) {
  const trackRef = useRef(null);
  const [active, setActive] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const pin = track.firstElementChild;
    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = track.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.4) setStarted(true);

      const pinned = rect.height - (pin ? pin.offsetHeight : window.innerHeight);
      const scrolled = Math.min(Math.max(-rect.top, 0), Math.max(pinned, 0));
      const next = pinned > 0 ? Math.min(count - 1, Math.floor((scrolled / pinned) * count)) : 0;
      setActive(next);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [count]);

  return { trackRef, active, started };
}
