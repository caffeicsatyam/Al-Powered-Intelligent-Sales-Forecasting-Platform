import { useEffect, useRef, useState } from "react";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smoothly interpolates a numeric value over `durationMs` with an exponential ease-out curve.
 * Automatically snaps immediately when `prefers-reduced-motion: reduce` is active.
 */
export function useAnimatedNumber(
  target: number | null,
  durationMs = 520
): number | null {
  const [display, setDisplay] = useState<number | null>(target);
  const currentRef = useRef<number | null>(target);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (target === null || !Number.isFinite(target)) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    if (prefersReducedMotion() || durationMs <= 0) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const from =
      currentRef.current !== null && Number.isFinite(currentRef.current)
        ? currentRef.current
        : 0;

    if (Math.abs(target - from) < 0.0001) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Exponential ease-out matching cubic-bezier(0.16, 1, 0.3, 1) feel
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const nextValue = from + (target - from) * eased;

      currentRef.current = nextValue;
      setDisplay(nextValue);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplay(target);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [target, durationMs]);

  return display;
}
