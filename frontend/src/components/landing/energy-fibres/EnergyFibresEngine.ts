import {
  CAMZ,
  FS_BEAD,
  FS_BLUR,
  FS_BOKEH,
  FS_COMP,
  FS_STRAND,
  VS_BEAD,
  VS_BOKEH,
  VS_Q,
  VS_STRAND,
} from "./shaders";
import {
  SMOOTH_TAU_MS,
  TR,
  clamp,
  eo,
  lerp,
  scrollYToStory,
  seg,
  storyToTau,
} from "./storyTracks";

export interface EngineFrameState {
  tau: number;
  sSm: number;
  introT: number;
  nowMs: number;
  reducedMotion: boolean;
  isPortrait: boolean;
}

export interface EnergyFibresEngineOptions {
  canvas: HTMLCanvasElement;
  onFrame?: (state: EngineFrameState) => void;
}

type Mat4 = readonly number[];
type Vec3 = readonly [number, number, number];
type Vec4 = readonly [number, number, number, number];

interface GlProgramBundle {
  prog: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

interface StrandSet {
  n: number;
  vao: WebGLVertexArrayObject;
  vaoB: WebGLVertexArrayObject | null;
  nb: number;
  buffers: WebGLBuffer[];
}

interface FboTarget {
  f: WebGLFramebuffer;
  t: WebGLTexture;
  w: number;
  h: number;
}

interface SceneObj {
  set: StrandSet;
  mode: 0 | 1 | 2;
  M: Mat4;
  p0: Vec4;
  p1: Vec4;
  p2?: Vec4;
  rev: number;
  revFrom?: number;
  fill: number;
  alpha: number;
  focus?: number;
  cut: Vec4;
  width: number;
  beads: number;
}

interface SceneState {
  objs: SceneObj[];
  glow: Vec4;
  glow2: Vec4;
  bokeh: number;
}

const FOV = (30 * Math.PI) / 180;
const HH = CAMZ * Math.tan(FOV / 2);
const SEG = 96;

/* ---------- column-major 4x4 matrix math ---------- */
const Mat = {
  persp(f: number, a: number, n: number, fa: number): Mat4 {
    const t = 1 / Math.tan(f / 2);
    return [
      t / a, 0, 0, 0,
      0, t, 0, 0,
      0, 0, (fa + n) / (n - fa), -1,
      0, 0, (2 * fa * n) / (n - fa), 0,
    ];
  },
  mul(a: Mat4, b: Mat4): Mat4 {
    const o = new Array<number>(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
    }
    return o;
  },
  tr(x: number, y: number, z: number): Mat4 {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  },
  rx(a: number): Mat4 {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  },
  ry(a: number): Mat4 {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  },
  rz(a: number): Mat4 {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  },
  sc(k: number): Mat4 {
    return [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
  },
  chain(...ms: Mat4[]): Mat4 {
    return ms.reduce((a, b) => Mat.mul(a, b));
  },
};

function hexToRgb(h: string): Vec3 {
  return [
    parseInt(h.slice(1, 3), 16) / 255,
    parseInt(h.slice(3, 5), 16) / 255,
    parseInt(h.slice(5, 7), 16) / 255,
  ];
}

function sqLinear(c: Vec3): Vec3 {
  return [c[0] * c[0], c[1] * c[1], c[2] * c[2]];
}

// Unified SalesGenie AI Obsidian-Teal & CRISPR Orange palette (linear space via squaring)
const C_HI = sqLinear(hexToRgb("#e6fffb"));   // ice-teal hot core
const C_MID = sqLinear(hexToRgb("#2dd4bf"));  // luminous dashboard teal
const C_DEEP = sqLinear(hexToRgb("#0e7490")); // deep petrol cyan
const C_ACC = sqLinear(hexToRgb("#ff7b29"));  // surgical orange spark accent
const C_BG = hexToRgb("#050c10");             // exact --bg-canvas dark

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  src: string
): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error("Failed to create shader");
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s) ?? "Unknown shader error";
    gl.deleteShader(s);
    throw new Error(info);
  }
  return s;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vSrc: string,
  fSrc: string
): GlProgramBundle {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error("Failed to create program");
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "aQ");
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) ?? "Unknown link error";
    gl.deleteProgram(prog);
    throw new Error(info);
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (info) u[info.name] = gl.getUniformLocation(prog, info.name);
  }
  return { prog, u };
}

export function checkIsPortrait(): boolean {
  return window.innerWidth / Math.max(1, window.innerHeight) < 1 || window.innerWidth <= 820;
}

export class EnergyFibresEngine {
  public readonly isWebGLAvailable: boolean;

  private readonly canvas: HTMLCanvasElement;
  private readonly onFrame?: (state: EngineFrameState) => void;
  private readonly gl: WebGL2RenderingContext | null = null;
  private readonly hasFloat: boolean = false;
  private readonly motionQuery: MediaQueryList | null = null;

  private reducedMotion = false;
  private disposed = false;
  private rafId = 0;
  private t0: number | null = null;
  private lastMs: number | null = null;
  private sSm = 0;
  private targetScrollY = 0;
  private smoothScrollY = 0;
  private lastWrittenY = 0;
  private prevWrittenY = 0;
  private dpr = 1;
  private w = 1;
  private h = 1;
  private hw = HH;
  private gTime = 0;
  private vp: Mat4 = Mat.persp(FOV, 16 / 9, 0.05, 60);

  private pS: GlProgramBundle | null = null;
  private pB: GlProgramBundle | null = null;
  private pK: GlProgramBundle | null = null;
  private pBl: GlProgramBundle | null = null;
  private pC: GlProgramBundle | null = null;

  private fanA: StrandSet | null = null;
  private fanB: StrandSet | null = null;
  private hyp: StrandSet | null = null;
  private iris: StrandSet | null = null;
  private vaoK: WebGLVertexArrayObject | null = null;
  private bokehCount = 30;
  private bokehBuf: WebGLBuffer | null = null;
  private vaoQ: WebGLVertexArrayObject | null = null;
  private quadBuf: WebGLBuffer | null = null;

  private fS: FboTarget | null = null;
  private fA: FboTarget | null = null;
  private fB: FboTarget | null = null;
  private fC: FboTarget | null = null;
  private fD: FboTarget | null = null;

  constructor({ canvas, onFrame }: EnergyFibresEngineOptions) {
    this.canvas = canvas;
    this.onFrame = onFrame;

    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.reducedMotion = this.motionQuery.matches;
      this.motionQuery.addEventListener("change", this.handleMotionChange);
    }

    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      premultipliedAlpha: false,
    });

    if (gl) {
      this.gl = gl;
      this.hasFloat = Boolean(gl.getExtension("EXT_color_buffer_float"));
      try {
        this.initGL(gl);
        this.isWebGLAvailable = true;
      } catch {
        this.isWebGLAvailable = false;
        this.cleanupGL();
      }
    } else {
      this.isWebGLAvailable = false;
    }

    this.resize();
    this.targetScrollY = window.scrollY;
    this.smoothScrollY = window.scrollY;
    this.lastWrittenY = window.scrollY;
    this.prevWrittenY = window.scrollY;
    this.sSm = scrollYToStory(window.scrollY, window.innerHeight);
    window.addEventListener("resize", this.resize, { passive: true });
    window.addEventListener("wheel", this.handleWheel, { passive: false });
    window.addEventListener("scroll", this.handleNativeScroll, { passive: true });
    this.rafId = requestAnimationFrame(this.frame);
  }

  public scrollTo(y: number): void {
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const clamped = clamp(y, 0, maxScroll);
    this.targetScrollY = clamped;
    if (this.reducedMotion) {
      this.smoothScrollY = clamped;
      this.prevWrittenY = clamped;
      this.lastWrittenY = clamped;
      window.scrollTo({ top: clamped, behavior: "instant" as ScrollBehavior });
    }
  }

  private readonly handleWheel = (e: WheelEvent): void => {
    if (this.reducedMotion || e.ctrlKey || e.metaKey || e.defaultPrevented) {
      return;
    }
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    if (maxScroll <= 0) return;

    let delta = e.deltaY;
    if (e.deltaMode === 1) {
      delta *= 32;
    } else if (e.deltaMode === 2) {
      delta *= window.innerHeight;
    }
    if (delta === 0) return;

    e.preventDefault();
    this.targetScrollY = clamp(this.targetScrollY + delta, 0, maxScroll);
  };

  private readonly handleNativeScroll = (): void => {
    const sy = window.scrollY;
    const expectedMin = Math.min(this.prevWrittenY, this.lastWrittenY) - 4;
    const expectedMax = Math.max(this.prevWrittenY, this.lastWrittenY) + 4;
    if (sy < expectedMin || sy > expectedMax) {
      this.targetScrollY = sy;
      this.smoothScrollY = sy;
      this.prevWrittenY = sy;
      this.lastWrittenY = sy;
    }
  };

  private readonly handleMotionChange = (e: MediaQueryListEvent): void => {
    this.reducedMotion = e.matches;
  };

  private bindAttrBuffer(
    gl: WebGL2RenderingContext,
    data: Float32Array,
    loc: number,
    size: number,
    div: number
  ): WebGLBuffer | null {
    const b = gl.createBuffer();
    if (!b) return null;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    if (loc >= 0) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      if (div) gl.vertexAttribDivisor(loc, div);
    }
    return b;
  }

  private makeSet(
    gl: WebGL2RenderingContext,
    n: number,
    seed: number,
    kfn: (r: () => number, rn: () => number) => number,
    nb: number
  ): StrandSet {
    if (!this.pS || !this.pB) throw new Error("Programs not initialized");
    const rnd = mulberry32(seed);
    const randn = (): number => {
      let u = 0;
      let v = 0;
      while (!u) u = rnd();
      while (!v) v = rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v);
    };

    const s1 = new Float32Array(n * 4);
    const s2 = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      s1.set([kfn(rnd, randn), rnd(), rnd(), rnd()], i * 4);
      s2.set([rnd(), 0.8 + rnd() * 0.45, rnd(), rnd() * 6.2832], i * 4);
    }
    const base = new Float32Array((SEG + 1) * 4);
    for (let i = 0; i <= SEG; i++) {
      base.set([i / SEG, -1, i / SEG, 1], i * 4);
    }

    const buffers: WebGLBuffer[] = [];
    const vao = gl.createVertexArray();
    if (!vao) throw new Error("Failed to create VAO");
    gl.bindVertexArray(vao);
    const bBase = this.bindAttrBuffer(gl, base, gl.getAttribLocation(this.pS.prog, "aB"), 2, 0);
    const bS1 = this.bindAttrBuffer(gl, s1, gl.getAttribLocation(this.pS.prog, "aS1"), 4, 1);
    const bS2 = this.bindAttrBuffer(gl, s2, gl.getAttribLocation(this.pS.prog, "aS2"), 4, 1);
    if (bBase) buffers.push(bBase);
    if (bS1) buffers.push(bS1);
    if (bS2) buffers.push(bS2);

    let vaoB: WebGLVertexArrayObject | null = null;
    if (nb > 0) {
      const b1 = new Float32Array(nb * 4);
      const b2 = new Float32Array(nb * 4);
      const bd = new Float32Array(nb * 2);
      for (let i = 0; i < nb; i++) {
        const k = Math.floor(rnd() * n);
        b1.set(s1.subarray(k * 4, k * 4 + 4), i * 4);
        b2.set(s2.subarray(k * 4, k * 4 + 4), i * 4);
        bd.set([0.15 + 0.85 * Math.pow(rnd(), 0.6), rnd()], i * 2);
      }
      vaoB = gl.createVertexArray();
      if (!vaoB) throw new Error("Failed to create bead VAO");
      gl.bindVertexArray(vaoB);
      const bb1 = this.bindAttrBuffer(gl, b1, gl.getAttribLocation(this.pB.prog, "aS1"), 4, 1);
      const bb2 = this.bindAttrBuffer(gl, b2, gl.getAttribLocation(this.pB.prog, "aS2"), 4, 1);
      const bbd = this.bindAttrBuffer(gl, bd, gl.getAttribLocation(this.pB.prog, "aBd"), 2, 1);
      if (bb1) buffers.push(bb1);
      if (bb2) buffers.push(bb2);
      if (bbd) buffers.push(bbd);
    }

    gl.bindVertexArray(null);
    return { n, vao, vaoB, nb, buffers };
  }

  private initGL(gl: WebGL2RenderingContext): void {
    this.pS = createProgram(gl, VS_STRAND, FS_STRAND);
    this.pB = createProgram(gl, VS_BEAD, FS_BEAD);
    this.pK = createProgram(gl, VS_BOKEH, FS_BOKEH);
    this.pBl = createProgram(gl, VS_Q, FS_BLUR);
    this.pC = createProgram(gl, VS_Q, FS_COMP);

    const heroK = (r: () => number, rn: () => number): number => {
      const sg = r() < 0.5 ? -1 : 1;
      let a = Math.pow(r(), 0.55);
      if (r() < 0.55) a = Math.round(a * 7) / 7 + rn() * 0.03;
      return clamp(sg * (0.04 + 0.7 * a), -0.8, 0.8);
    };

    this.fanA = this.makeSet(gl, 300, 11, heroK, 700);
    this.fanB = this.makeSet(
      gl,
      460,
      23,
      (r) => {
        const sg = r() < 0.5 ? -1 : 1;
        return sg * (0.03 + 0.72 * Math.pow(r(), 0.85));
      },
      260
    );
    this.hyp = this.makeSet(gl, 250, 37, (r) => r(), 0);
    this.iris = this.makeSet(gl, 720, 51, (_r, rn) => rn() * 0.5, 0);

    const kp = new Float32Array(this.bokehCount * 4);
    const rnd = mulberry32(77);
    for (let i = 0; i < this.bokehCount; i++) {
      kp.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    }
    this.vaoK = gl.createVertexArray();
    if (!this.vaoK) throw new Error("Failed to create bokeh VAO");
    gl.bindVertexArray(this.vaoK);
    this.bokehBuf = this.bindAttrBuffer(
      gl,
      kp,
      gl.getAttribLocation(this.pK.prog, "aP"),
      4,
      1
    );

    this.vaoQ = gl.createVertexArray();
    if (!this.vaoQ) throw new Error("Failed to create quad VAO");
    gl.bindVertexArray(this.vaoQ);
    this.quadBuf = this.bindAttrBuffer(
      gl,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      0,
      2,
      0
    );
    gl.bindVertexArray(null);
  }

  private mkFbo(gl: WebGL2RenderingContext, w: number, h: number): FboTarget {
    const rw = Math.max(2, w);
    const rh = Math.max(2, h);
    const t = gl.createTexture();
    const f = gl.createFramebuffer();
    if (!t || !f) throw new Error("Failed to create FBO");
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      this.hasFloat ? gl.RGBA16F : gl.RGBA8,
      rw,
      rh,
      0,
      gl.RGBA,
      this.hasFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      t,
      0
    );
    if (
      gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE &&
      this.hasFloat
    ) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        rw,
        rh,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null
      );
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        t,
        0
      );
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { f, t, w: rw, h: rh };
  }

  private delFbo(gl: WebGL2RenderingContext, target: FboTarget | null): void {
    if (!target) return;
    gl.deleteFramebuffer(target.f);
    gl.deleteTexture(target.t);
  }

  private readonly resize = (): void => {
    const cssW = Math.max(1, window.innerWidth);
    const cssH = Math.max(1, window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    this.w = Math.max(2, Math.round(cssW * this.dpr));
    this.h = Math.max(2, Math.round(cssH * this.dpr));
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.hw = (HH * cssW) / cssH;

    const gl = this.gl;
    if (!gl || !this.isWebGLAvailable) return;
    this.delFbo(gl, this.fS);
    this.delFbo(gl, this.fA);
    this.delFbo(gl, this.fB);
    this.delFbo(gl, this.fC);
    this.delFbo(gl, this.fD);
    this.fS = this.mkFbo(gl, this.w, this.h);
    this.fA = this.mkFbo(gl, this.w >> 2, this.h >> 2);
    this.fB = this.mkFbo(gl, this.w >> 2, this.h >> 2);
    this.fC = this.mkFbo(gl, this.w >> 3, this.h >> 3);
    this.fD = this.mkFbo(gl, this.w >> 3, this.h >> 3);
  };

  private wx(sx: number): number {
    return (sx - 0.5) * 2 * this.hw;
  }

  private wy(sy: number): number {
    return (0.5 - sy) * 2 * HH;
  }

  private fanM(ox: number, oy: number, ang: number, yaw: number, z: number): Mat4 {
    return Mat.chain(
      Mat.tr(this.wx(ox), this.wy(oy), z),
      [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      Mat.rz(ang),
      Mat.ry(yaw)
    );
  }

  private scene(tau: number, introT: number): SceneState {
    const P = checkIsPortrait();
    const out: SceneObj[] = [];
    const grow = this.reducedMotion ? 1 : TR.aGrow(introT);
    const fill = this.reducedMotion
      ? 1
      : lerp(0.3, 1, eo(clamp((introT - 0.3) / 1.7)));
    const settle = this.reducedMotion ? 1 : seg(introT, 1.9, 3.0);
    let glow: Vec4 = [0, 0, 0, 0.02];
    let glow2: Vec4 = [0, 0, 0, 0.02];

    if (tau < 11.6 && this.fanA) {
      const beyond = tau <= 3.2 ? lerp(1, 0.3, settle) : TR.aBeyond(tau);
      const sh = TR.aShift(tau);
      const cutX = (tau <= 3.2 ? 0.47 : TR.aCut(tau)) + sh;
      const oy =
        (P ? 0.36 : 0.55) + 0.25 * seg(tau, 3.4, 4.4) * (1 - seg(tau, 7.0, 8.4));
      out.push({
        set: this.fanA,
        mode: 0,
        M: this.fanM(1.0 + sh + TR.aOx(tau), oy, 0, TR.aYaw(tau), TR.aDolly(tau)),
        p0: [
          2.1 * this.hw * (P ? 1.5 : 1),
          (P ? 2.0 : 2.05) * lerp(1, 0.38, seg(tau, 7.0, 8.4)),
          0.35 * seg(tau, 3.4, 4.4) * (1 - seg(tau, 7.0, 8.4)),
          0.45,
        ],
        p1: [
          0.3,
          0.012 + 0.22 * seg(tau, 3.4, 4.4) - 0.17 * seg(tau, 7.0, 8.4),
          0,
          1,
        ],
        p2: [0, 2.2 * seg(tau, 3.4, 4.4) - 1.6 * seg(tau, 7.0, 8.4), 0, 0],
        rev: grow,
        fill: fill * lerp(1, 0.3, seg(tau, 7.0, 8.0)),
        alpha:
          TR.aAlpha(tau) *
          lerp(1, 0.8, seg(tau, 3.4, 4.2)) *
          lerp(1, 0.75, seg(tau, 7.0, 8.0)),
        focus: CAMZ - TR.aDolly(tau) * 0.9,
        cut: [
          cutX,
          1,
          beyond,
          tau > 3.2
            ? seg(tau, 3.2, 3.4) * (1 - seg(tau, 7.2, 8.2))
            : settle * 0.6,
        ],
        width: 2.1,
        beads: tau > 3.2 ? 0.9 : settle * 0.6,
      });
    }

    if (tau > 4.1 && tau < 11.7 && this.fanB) {
      const L = TR.bLen(tau) * this.hw * (P ? 1.5 : 1);
      const nx = TR.nX(tau);
      const ny = P
        ? lerp(0.42, TR.nY(tau), seg(tau, 8.2, 9.2))
        : TR.nY(tau);
      const ox = Math.max(1.06, nx + 0.03);
      const stemW = (ox - nx) * 2 * this.hw;
      const Lt = L + stemW;
      const st = stemW / Lt;
      out.push({
        set: this.fanB,
        mode: 0,
        M: this.fanM(ox, ny, 0, 0.15 * seg(tau, 5.2, 7.0), 0),
        p0: [Lt, TR.bSpr(tau) * (P ? 0.85 : 1), TR.bDroop(tau), 0.55],
        p1: [0.3, 0.03, st, 1],
        p2: [L / Lt, 0, 0.85 * seg(tau, 7.2, 8.2), 0],
        rev: st * TR.bTip(tau) + (1 - st) * TR.bRev(tau),
        fill: lerp(0.55, 0.9, seg(tau, 7.0, 8.2)),
        alpha: TR.bAlpha(tau) * lerp(0.75, 0.8, seg(tau, 7.0, 8.0)),
        cut:
          tau > 8.45
            ? [
                TR.w2X(tau),
                1,
                1 - seg(tau, 8.5, 9.05),
                seg(tau, 8.55, 9.0) * (1 - seg(tau, 10.4, 11.2)),
              ]
            : [-1, 1, 1, 0],
        width: lerp(2.8, 1.9, seg(tau, 7.0, 8.2)),
        beads: tau > 8.45 ? 0.9 : 0.6,
        focus: CAMZ + 2.8 * (1 - seg(tau, 7.0, 8.0)),
      });
      glow = [
        (nx + 0.06) * this.w,
        ny * this.h,
        0.5 * seg(TR.bTip(tau), 0.85, 1) * TR.bAlpha(tau),
        0.012,
      ];
    }

    if (tau >= 9.0 && tau < 18.6 && this.hyp) {
      const X =
        2 *
        this.hw *
        (tau > 13.4 ? lerp(0.62, 0.56, seg(tau, 13.4, 14.0)) : 0.62) *
        (P ? 1.3 : 1);
      const roll = TR.cRoll(tau);
      const off = TR.cOff(tau) * X;
      const axs = TR.cAx(tau);
      const ays = P && tau > 12 ? 0.44 : TR.cAy(tau);
      const ax = this.wx(axs);
      const ay = this.wy(ays);
      const sq = TR.cSq(tau);
      const horn = TR.cHorn(tau);
      const stem = 0.12;
      let Mx = Mat.chain(
        Mat.tr(ax, ay, 0),
        Mat.rz(roll),
        Mat.tr(-off, 0, 0),
        Mat.ry(TR.cYaw(tau))
      );
      if (sq > 0) {
        const s = TR.cSqS(tau) * (P ? 0.75 : 1);
        Mx = Mat.chain(
          Mat.tr(
            lerp(ax, 0, sq) + TR.cSqX(tau),
            lerp(ay, 0, sq) + TR.cSqY(tau),
            TR.cSqZ(tau)
          ),
          Mat.rz(lerp(roll, -0.25 - Math.PI, sq)),
          Mat.rx(TR.cSqRx(tau)),
          Mat.sc(lerp(1, s, sq))
        );
      }
      const Reff = lerp(TR.cR(tau), TR.cRb(tau), horn);
      out.push({
        set: this.hyp,
        mode: 1,
        M: Mx,
        p0: [
          X * (sq > 0 ? lerp(1, 1 / Math.max(TR.cSqS(tau), 1), sq) : 1),
          TR.cR(tau) * (P ? 0.75 : 1),
          TR.cD(tau),
          0.3 * horn,
        ],
        p1: [sq, lerp(0.045, 0.05, sq), 0, 1],
        p2: [horn, stem, TR.cRb(tau) * (P ? 0.75 : 1), 0.06],
        rev: TR.cRev(tau),
        revFrom: 1,
        fill: 1,
        alpha:
          TR.cAlpha(tau) *
          (Reff < 0.5
            ? lerp(0.25, 0.85, clamp(Reff / 0.45))
            : lerp(0.85, 0.45, clamp((Reff - 0.5) / 0.8))) *
          lerp(lerp(0.42, 1, horn), 0.3, sq),
        cut: [-1, 1, 1, 0],
        width: TR.cW(tau) * lerp(lerp(3.8, 0.8, horn), 1.9, sq),
        beads: 0,
        focus:
          CAMZ + 9 * seg(tau, 12.7, 13.2) * (1 - seg(tau, 13.5, 13.9)),
      });
      if (tau < 12) {
        const nxs = axs - (stem * 2 * X) / (2 * this.hw);
        glow2 = [
          nxs * this.w,
          ays * this.h,
          0.5 * seg(TR.cRev(tau), 0.08, 0.16) * (1 - seg(tau, 10.6, 11.6)),
          0.012,
        ];
      }
    }

    if (tau >= 18.5 && this.iris) {
      const r1 = TR.dR1(tau) * (P ? 0.62 : 1);
      out.push({
        set: this.iris,
        mode: 2,
        M: Mat.chain(
          Mat.tr(
            0,
            this.wy(P ? lerp(0.5, 0.24, seg(tau, 19.2, 20.2)) : TR.dY(tau)),
            0
          ),
          Mat.rx(TR.dTilt(tau))
        ),
        p0: [TR.dR0(tau) * (P ? 0.62 : 1), r1, 0.25, 0.4],
        p1: [0, 0, 0, 0],
        rev: 1,
        fill: lerp(0.45, 1, seg(tau, 19.2, 20.2)),
        alpha: TR.dAlpha(tau),
        cut: [-1, 1, 1, 0],
        width: 1.6,
        beads: 0,
      });
    }

    return {
      objs: out,
      glow,
      glow2,
      bokeh:
        (this.reducedMotion ? 1 : seg(introT, 0.9, 1.8)) *
        (1 - seg(tau, 3.3, 4.6)),
    };
  }

  private setCommon(gl: WebGL2RenderingContext, p: GlProgramBundle, o: SceneObj): void {
    gl.uniformMatrix4fv(p.u.uVP, false, this.vp);
    gl.uniformMatrix4fv(p.u.uM, false, o.M);
    gl.uniform1i(p.u.uMode, o.mode);
    gl.uniform4fv(p.u.uP0, o.p0);
    gl.uniform4fv(p.u.uP1, o.p1);
    gl.uniform4fv(p.u.uP2, o.p2 ?? [0, 0, 0, 0]);
    gl.uniform1f(p.u.uRev, o.rev);
    gl.uniform1f(p.u.uTime, this.gTime);
    gl.uniform2f(p.u.uRes, this.w, this.h);
    gl.uniform1f(p.u.uDpr, this.dpr);
    gl.uniform4fv(p.u.uCut, o.cut);
  }

  private drawObj(gl: WebGL2RenderingContext, o: SceneObj): void {
    if (o.alpha <= 0.003 || !this.pS || !this.pB) return;
    gl.useProgram(this.pS.prog);
    this.setCommon(gl, this.pS, o);
    gl.uniform1f(this.pS.u.uRevFrom, o.revFrom ?? 0);
    gl.uniform1f(this.pS.u.uFill, o.fill);
    gl.uniform1f(this.pS.u.uAlpha, o.alpha);
    gl.uniform1f(this.pS.u.uWidth, o.width);
    gl.uniform1f(this.pS.u.uFocus, o.focus ?? CAMZ);
    gl.uniform1f(this.pS.u.uDof, o.mode === 1 ? 1.2 : 2.2);
    gl.uniform3fv(this.pS.u.uHi, C_HI);
    gl.uniform3fv(this.pS.u.uMid, C_MID);
    gl.uniform3fv(this.pS.u.uDeep, C_DEEP);
    gl.bindVertexArray(o.set.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, o.set.n);

    if (o.beads > 0.01 && o.set.vaoB) {
      gl.useProgram(this.pB.prog);
      this.setCommon(gl, this.pB, o);
      gl.uniform1f(this.pB.u.uAlpha, o.beads * o.alpha);
      gl.uniform3fv(this.pB.u.uHi, C_HI);
      gl.uniform3fv(this.pB.u.uAcc, C_ACC);
      gl.bindVertexArray(o.set.vaoB);
      gl.drawArraysInstanced(gl.POINTS, 0, 1, o.set.nb);
    }
  }

  private blur(
    gl: WebGL2RenderingContext,
    src: FboTarget,
    dst: FboTarget,
    dx: number,
    dy: number
  ): void {
    if (!this.pBl || !this.vaoQ) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
    gl.viewport(0, 0, dst.w, dst.h);
    gl.useProgram(this.pBl.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.t);
    gl.uniform1i(this.pBl.u.uT, 0);
    gl.uniform2f(this.pBl.u.uD, dx / src.w, dy / src.h);
    gl.bindVertexArray(this.vaoQ);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private render(st: SceneState, timeSec: number, story: number): void {
    const gl = this.gl;
    if (
      !gl ||
      !this.fS ||
      !this.fA ||
      !this.fB ||
      !this.fC ||
      !this.fD ||
      !this.pK ||
      !this.pC ||
      !this.vaoK ||
      !this.vaoQ
    ) {
      return;
    }

    this.gTime = this.reducedMotion ? 0 : timeSec;
    this.vp = Mat.mul(Mat.persp(FOV, this.w / this.h, 0.05, 60), Mat.tr(0, 0, -CAMZ));

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fS.f);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (const o of st.objs) this.drawObj(gl, o);

    if (st.bokeh > 0.01) {
      gl.useProgram(this.pK.prog);
      gl.uniform2f(this.pK.u.uRes, this.w, this.h);
      gl.uniform1f(this.pK.u.uTime, this.gTime);
      gl.uniform1f(this.pK.u.uAlpha, st.bokeh);
      gl.uniform1f(this.pK.u.uDpr, this.dpr);
      gl.uniform1f(this.pK.u.uShift, story);
      gl.uniform3fv(this.pK.u.uMid, C_MID);
      gl.bindVertexArray(this.vaoK);
      gl.drawArraysInstanced(gl.POINTS, 0, 1, this.bokehCount);
    }

    gl.disable(gl.BLEND);
    this.blur(gl, this.fS, this.fA, 1, 0);
    this.blur(gl, this.fA, this.fB, 0, 1);
    this.blur(gl, this.fB, this.fA, 2, 0);
    this.blur(gl, this.fA, this.fB, 0, 2);

    this.blur(gl, this.fB, this.fC, 1, 0);
    this.blur(gl, this.fC, this.fD, 0, 1);
    this.blur(gl, this.fD, this.fC, 2, 0);
    this.blur(gl, this.fC, this.fD, 0, 2);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.pC.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fS.t);
    gl.uniform1i(this.pC.u.uS, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.fB.t);
    gl.uniform1i(this.pC.u.uB1, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.fD.t);
    gl.uniform1i(this.pC.u.uB2, 2);
    gl.uniform3fv(this.pC.u.uBg, C_BG);
    gl.uniform3fv(this.pC.u.uHi, C_HI);
    gl.uniform4f(this.pC.u.uGlow, st.glow[0], st.glow[1], st.glow[2], st.glow[3]);
    gl.uniform4f(this.pC.u.uGlow2, st.glow2[0], st.glow2[1], st.glow2[2], st.glow2[3]);
    gl.uniform2f(this.pC.u.uRes, this.w, this.h);
    gl.bindVertexArray(this.vaoQ);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  private readonly frame = (nowMs: number): void => {
    if (this.disposed) return;
    if (this.t0 === null) this.t0 = nowMs;
    const dt = this.lastMs === null ? 16.7 : Math.min(64, nowMs - this.lastMs);
    this.lastMs = nowMs;

    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    this.targetScrollY = clamp(this.targetScrollY, 0, maxScroll);

    if (this.reducedMotion) {
      this.smoothScrollY = window.scrollY;
      this.targetScrollY = window.scrollY;
      this.prevWrittenY = window.scrollY;
      this.lastWrittenY = window.scrollY;
    } else {
      const wheelTauMs = 135;
      this.smoothScrollY =
        this.targetScrollY +
        (this.smoothScrollY - this.targetScrollY) * Math.exp(-dt / wheelTauMs);
      if (Math.abs(this.targetScrollY - this.smoothScrollY) < 0.25) {
        this.smoothScrollY = this.targetScrollY;
      }
      const nextY = Math.round(this.smoothScrollY);
      if (nextY !== this.lastWrittenY) {
        this.prevWrittenY = this.lastWrittenY;
        this.lastWrittenY = nextY;
        window.scrollTo({
          top: nextY,
          behavior: "instant" as ScrollBehavior,
        });
      }
    }

    const target = scrollYToStory(this.smoothScrollY, window.innerHeight);
    this.sSm = this.reducedMotion
      ? target
      : target + (this.sSm - target) * Math.exp(-dt / SMOOTH_TAU_MS);
    if (Math.abs(target - this.sSm) < 0.0004) this.sSm = target;

    const introT = this.reducedMotion ? 9 : (nowMs - this.t0) / 1000;
    const tau = storyToTau(this.sSm);

    this.onFrame?.({
      tau,
      sSm: this.sSm,
      introT,
      nowMs,
      reducedMotion: this.reducedMotion,
      isPortrait: checkIsPortrait(),
    });

    if (this.gl && this.isWebGLAvailable && this.pS) {
      this.render(this.scene(tau, introT), nowMs / 1000, this.sSm);
    }

    this.rafId = requestAnimationFrame(this.frame);
  };

  private deleteSet(gl: WebGL2RenderingContext, set: StrandSet | null): void {
    if (!set) return;
    for (const b of set.buffers) gl.deleteBuffer(b);
    gl.deleteVertexArray(set.vao);
    if (set.vaoB) gl.deleteVertexArray(set.vaoB);
  }

  private cleanupGL(): void {
    const gl = this.gl;
    if (!gl) return;
    this.deleteSet(gl, this.fanA);
    this.deleteSet(gl, this.fanB);
    this.deleteSet(gl, this.hyp);
    this.deleteSet(gl, this.iris);
    if (this.bokehBuf) gl.deleteBuffer(this.bokehBuf);
    if (this.quadBuf) gl.deleteBuffer(this.quadBuf);
    if (this.vaoK) gl.deleteVertexArray(this.vaoK);
    if (this.vaoQ) gl.deleteVertexArray(this.vaoQ);
    this.delFbo(gl, this.fS);
    this.delFbo(gl, this.fA);
    this.delFbo(gl, this.fB);
    this.delFbo(gl, this.fC);
    this.delFbo(gl, this.fD);
    if (this.pS) gl.deleteProgram(this.pS.prog);
    if (this.pB) gl.deleteProgram(this.pB.prog);
    if (this.pK) gl.deleteProgram(this.pK.prog);
    if (this.pBl) gl.deleteProgram(this.pBl.prog);
    if (this.pC) gl.deleteProgram(this.pC.prog);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("wheel", this.handleWheel);
    window.removeEventListener("scroll", this.handleNativeScroll);
    this.motionQuery?.removeEventListener("change", this.handleMotionChange);
    this.cleanupGL();
  }
}
