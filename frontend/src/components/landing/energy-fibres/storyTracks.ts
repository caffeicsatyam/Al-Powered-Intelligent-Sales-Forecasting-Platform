export const STORY_UNITS = 18;
export const SCROLL_FACTOR = 0.22;
export const SMOOTH_TAU_MS = 150;

export type Keyframe = readonly [x: number, y: number];
export type TrackFn = (x: number) => number;

export function clamp(x: number, a = 0, b = 1): number {
  return Math.min(b, Math.max(a, x));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function seg(s: number, a: number, b: number): number {
  return clamp((s - a) / (b - a));
}

export function eo(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Monotone cubic (Fritsch–Carlson) keyframe track with flat tangents at both ends.
 * Never overshoots; scrolling backward reverses motion identically.
 */
export function makeTrack(keys: ReadonlyArray<Keyframe>): TrackFn {
  const n = keys.length;
  if (n === 0) return () => 0;
  if (n === 1) {
    const val = keys[0][1];
    return () => val;
  }

  const xs = keys.map((k) => k[0]);
  const ys = keys.map((k) => k[1]);
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);

  for (let i = 0; i < n - 1; i++) {
    d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  }
  m[0] = d[0] || 0;
  m[n - 1] = d[n - 2] || 0;
  for (let i = 1; i < n - 1; i++) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  // Flat ends so every move starts and settles softly
  m[0] = 0;
  m[n - 1] = 0;

  return (x: number): number => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

/* ---------- scroll -> story time mapping ---------- */
export const MAP_S: readonly number[] = [0, 2.5, 3.0, 10.5, 11.1, 18.0];
export const MAP_T: readonly number[] = [3.2, 5.7, 7.0, 14.5, 15.7, 22.6];
export const STORY_END = MAP_S[MAP_S.length - 1];

export function storyToTau(s: number): number {
  for (let i = 0; i < MAP_S.length - 1; i++) {
    if (s <= MAP_S[i + 1]) {
      return lerp(
        MAP_T[i],
        MAP_T[i + 1],
        (s - MAP_S[i]) / (MAP_S[i + 1] - MAP_S[i])
      );
    }
  }
  return MAP_T[MAP_T.length - 1];
}

export function tauToStory(tau: number): number {
  for (let i = 0; i < MAP_T.length - 1; i++) {
    if (tau <= MAP_T[i + 1]) {
      return lerp(
        MAP_S[i],
        MAP_S[i + 1],
        (tau - MAP_T[i]) / (MAP_T[i + 1] - MAP_T[i])
      );
    }
  }
  return MAP_S[MAP_S.length - 1];
}

export function scrollYToStory(scrollY: number, viewportHeight: number): number {
  const k = Math.max(1, viewportHeight * SCROLL_FACTOR);
  return clamp(scrollY / k, 0, STORY_END);
}

/* ---------- exact reference scene tracks ---------- */
export const TR = {
  // hero fan
  aGrow: makeTrack([
    [0.2, 0],
    [0.4, 0.26],
    [0.6, 0.43],
    [1.0, 0.72],
    [1.5, 0.9],
    [2.1, 1],
  ]),
  aCut: makeTrack([
    [3.2, 0.47],
    [3.6, 0.48],
    [4.6, 0.53],
    [7.0, 0.55],
    [8.6, 0.47],
    [9.2, 0.48],
    [9.6, 0.55],
  ]),
  aBeyond: makeTrack([
    [3.2, 0.3],
    [3.45, 0.06],
    [3.7, 0],
  ]),
  aDolly: makeTrack([
    [3.2, 0],
    [3.6, 0.5],
    [4.0, 2.4],
    [4.4, 3.2],
    [5.4, 3.5],
  ]),
  aYaw: makeTrack([
    [3.2, 0],
    [4.6, 0.18],
    [8.6, 0.3],
  ]),
  aShift: makeTrack([
    [9.2, 0],
    [9.6, 0.03],
    [10.2, 0.08],
    [11.5, 0.35],
  ]),
  aAlpha: makeTrack([
    [10.2, 1],
    [11.6, 0],
  ]),
  w2X: makeTrack([
    [8.5, 0.38],
    [9.1, 0.49],
    [9.25, 0.52],
    [9.8, 0.58],
    [10.5, 0.62],
    [11.5, 0.7],
  ]),
  aOx: makeTrack([
    [7.0, 0],
    [9.2, 0],
  ]),

  // node fan (line -> node -> brush)
  nX: makeTrack([
    [4.6, 0.545],
    [5.3, 0.565],
    [7.0, 0.6],
    [7.4, 0.65],
    [7.8, 0.73],
    [8.2, 0.79],
    [8.6, 0.86],
    [8.9, 0.92],
    [9.2, 0.98],
    [9.6, 1.08],
  ]),
  nY: makeTrack([
    [4.6, 0.49],
    [8.2, 0.5],
    [8.6, 0.42],
    [8.9, 0.33],
    [9.2, 0.25],
    [9.6, 0.18],
  ]),
  bTip: makeTrack([
    [4.15, 0],
    [4.4, 0.6],
    [4.6, 1],
  ]),
  bRev: makeTrack([
    [4.6, 0],
    [4.7, 0.2],
    [4.85, 0.38],
    [5.0, 0.52],
    [5.2, 0.68],
    [5.5, 0.86],
    [5.9, 1],
  ]),
  bLen: makeTrack([
    [4.6, 1.3],
    [7.0, 1.3],
    [7.8, 1.12],
    [8.2, 1.15],
    [9.2, 1.3],
  ]),
  bSpr: makeTrack([
    [4.6, 1.0],
    [7.0, 1.1],
    [7.8, 1.8],
    [8.2, 2.2],
    [9.2, 2.2],
  ]),
  bDroop: makeTrack([
    [4.6, 2.2],
    [7.0, 2.0],
    [7.6, 0.9],
    [8.2, 0.2],
    [9.2, 0.1],
  ]),
  bAlpha: makeTrack([
    [9.2, 1],
    [10.5, 0.6],
    [11.6, 0],
  ]),

  // beam -> twist -> hourglass -> satin tube
  cRev: makeTrack([
    [9.0, 0],
    [9.3, 0.2],
    [9.6, 0.45],
    [10.0, 0.8],
    [10.4, 1],
  ]),
  cHorn: makeTrack([
    [13.0, 1],
    [13.7, 0],
  ]),
  cRb: makeTrack([
    [9.0, 0.04],
    [9.6, 0.16],
    [10.0, 0.38],
    [11.0, 0.4],
    [11.6, 0.25],
    [12.0, 0.1],
    [13.1, 0.09],
  ]),
  cAx: makeTrack([
    [9.0, 0.52],
    [9.8, 0.58],
    [10.5, 0.62],
    [11.0, 0.66],
    [12.0, 0.5],
  ]),
  cAy: makeTrack([
    [9.0, 0.5],
    [11.0, 0.5],
    [12.0, 0.5],
    [15.7, 0.47],
    [16.0, 0.5],
  ]),
  cOff: makeTrack([
    [9.0, 1],
    [11.0, 1],
    [12.0, 0],
  ]),
  cRoll: makeTrack([
    [9.0, 0],
    [10.0, -0.04],
    [11.5, -0.17],
    [12.0, -0.35],
    [12.4, -0.52],
    [12.8, -0.7],
    [13.1, -1.15],
    [13.4, -1.8],
    [13.7, -2.62],
    [14.0, -3.1],
    [14.5, -3.1416],
    [15.7, -3.1416],
    [16.0, -3.33],
  ]),
  cYaw: makeTrack([
    [9.0, 0.2],
    [11.0, 0.5],
    [12.0, 0.3],
    [13.4, 0.45],
    [14.0, 0.12],
    [15.7, 0.1],
    [16.0, 0.2],
  ]),
  cR: makeTrack([
    [9.0, 0.3],
    [13.0, 0.3],
    [13.4, 0.62],
    [13.7, 1.0],
    [14.0, 1.2],
    [14.5, 1.35],
    [15.7, 1.35],
    [16.0, 0.03],
  ]),
  cD: makeTrack([
    [9.0, 0.3],
    [13.0, 0.6],
    [13.7, 2.4],
    [14.0, 2.75],
    [16.0, 2.75],
  ]),
  cW: makeTrack([
    [9.0, 0.9],
    [11.0, 1.2],
    [12.0, 1.0],
    [13.1, 1.0],
    [13.7, 2.4],
    [14.0, 3.6],
    [15.7, 3.6],
    [16.0, 2.0],
    [16.4, 3.4],
  ]),
  cSq: makeTrack([
    [16.0, 0],
    [16.4, 1],
  ]),
  cSqS: makeTrack([
    [16.0, 0.7],
    [16.4, 0.82],
    [16.8, 0.98],
    [17.2, 1.08],
    [17.6, 1.22],
    [18.0, 1.5],
    [18.4, 1.9],
  ]),
  cSqZ: makeTrack([
    [16.4, 0],
    [16.8, 0.6],
    [17.2, 0.9],
    [17.6, 1.4],
    [18.0, 3.0],
    [18.4, 4.4],
  ]),
  cSqX: makeTrack([
    [17.4, 0],
    [18.0, 0.6],
    [18.4, 0.7],
  ]),
  cSqY: makeTrack([
    [17.3, 0],
    [17.6, 0.04],
    [18.0, -0.12],
    [18.4, 0.2],
  ]),
  cSqRx: makeTrack([
    [16.0, 0],
    [16.8, 0.25],
    [17.6, 0.38],
    [18.0, 0.75],
    [18.4, 0.9],
  ]),
  cAlpha: makeTrack([
    [8.95, 0],
    [9.0, 1],
    [18.2, 1],
    [18.6, 0],
  ]),

  // ring -> radial iris
  dAlpha: makeTrack([
    [18.55, 0],
    [18.8, 1],
  ]),
  dR0: makeTrack([
    [18.6, 0.03],
    [18.8, 0.04],
    [19.2, 0.09],
    [19.6, 0.16],
    [20.2, 0.32],
  ]),
  dR1: makeTrack([
    [18.6, 0.05],
    [18.8, 0.09],
    [19.2, 0.19],
    [19.6, 0.45],
    [20.2, 0.95],
  ]),
  dY: makeTrack([
    [18.6, 0.5],
    [19.2, 0.5],
    [19.6, 0.47],
    [20.2, 0.4],
  ]),
  dTilt: makeTrack([
    [18.6, 0.8],
    [19.6, 0.75],
    [20.2, 0.5],
  ]),

  // DOM tracks
  heroUp: makeTrack([
    [3.2, 0],
    [3.9, 1],
  ]),
  bUp: makeTrack([
    [7.0, 0],
    [7.9, 1],
  ]),
  cUp: makeTrack([
    [15.75, 0],
    [16.4, 1],
  ]),
  dIn: makeTrack([
    [19.3, 0],
    [20.2, 1],
  ]),
  dRise: makeTrack([
    [19.3, 0],
    [20.2, 0.45],
    [21.4, 0.85],
    [22.6, 1],
  ]),
} as const;

/* ---------- XSS-safe text scrambler matching reference timing (0.028s/glyph) ---------- */
const GL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export interface Scrambler {
  reset: () => void;
  play: (nowMs: number) => void;
  done: () => void;
  tick: (nowMs: number) => void;
  t0: number;
}

export function createScrambler(
  container: HTMLElement | null,
  spans: Array<HTMLElement | null>,
  lines: readonly string[],
  lineDelays: readonly number[]
): Scrambler {
  let start: number | null = null;
  const lineCaches = spans.map((sp, i) => ({
    sp,
    txt: lines[i] ?? "",
    resolvedNode: null as Text | null,
    tailNode: null as HTMLSpanElement | null,
    built: false,
    lastState: "",
  }));

  const ensureNodes = (idx: number): void => {
    const c = lineCaches[idx];
    if (!c.sp || c.built) return;
    c.sp.textContent = "";
    const resolved = document.createTextNode("");
    const tail = document.createElement("span");
    tail.className = "sc";
    c.sp.appendChild(resolved);
    c.sp.appendChild(tail);
    c.resolvedNode = resolved;
    c.tailNode = tail;
    c.built = true;
  };

  const controller: Scrambler = {
    t0: 1e12,
    reset() {
      start = null;
      lineCaches.forEach((c) => {
        if (!c.sp) return;
        c.lastState = "empty";
        if (c.built && c.resolvedNode && c.tailNode) {
          c.resolvedNode.textContent = "";
          c.tailNode.textContent = "";
        } else {
          c.sp.textContent = "";
        }
      });
      if (container) container.style.opacity = "0";
    },
    play(nowMs: number) {
      start = nowMs;
      if (container) container.style.opacity = "1";
    },
    done() {
      start = -1e9;
      if (container) container.style.opacity = "1";
      lineCaches.forEach((c) => {
        if (!c.sp) return;
        c.lastState = "done";
        c.built = false;
        c.resolvedNode = null;
        c.tailNode = null;
        c.sp.textContent = c.txt;
      });
    },
    tick(nowMs: number) {
      if (start === null) return;
      const t = (nowMs - start) / 1000;
      for (let i = 0; i < lineCaches.length; i++) {
        const c = lineCaches[i];
        if (!c.sp) continue;
        const txt = c.txt;
        const lt = t - (lineDelays[i] ?? 0);
        const dur = Math.max(0.028, 0.028 * txt.length);
        if (lt < 0) {
          if (c.lastState !== "pre") {
            c.lastState = "pre";
            if (c.built && c.resolvedNode && c.tailNode) {
              c.resolvedNode.textContent = "";
              c.tailNode.textContent = "";
            } else {
              c.sp.textContent = "";
            }
          }
          continue;
        }
        const resolved = Math.floor(clamp(lt / dur) * txt.length * 1.0001);
        if (resolved >= txt.length) {
          if (c.lastState !== "done") {
            c.lastState = "done";
            c.built = false;
            c.resolvedNode = null;
            c.tailNode = null;
            c.sp.textContent = txt;
          }
          continue;
        }
        const seed = Math.floor(t * 30);
        const key = `${resolved}:${seed}`;
        if (c.lastState === key) continue;
        c.lastState = key;
        ensureNodes(i);
        let tail = "";
        for (let k = resolved; k < txt.length; k++) {
          const ch = txt[k];
          tail += ch === " " ? " " : GL[(k * 7 + seed * 13 + i * 3) % GL.length];
        }
        if (c.resolvedNode) c.resolvedNode.textContent = txt.slice(0, resolved);
        if (c.tailNode) c.tailNode.textContent = tail;
      }
    },
  };

  return controller;
}
