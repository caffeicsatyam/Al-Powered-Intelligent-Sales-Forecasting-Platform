// Exact WebGL2 GLSL 300 es shaders faithful to the Energy Fibres reference engine.
// Camera distance matches CAMZ = 6 in EnergyFibresEngine.ts.

export const CAMZ = 6;

const STRAND_GLSL = /* glsl */ `
uniform mat4 uVP, uM;
uniform int uMode;
uniform vec4 uP0, uP1, uP2;
uniform float uRev, uTime;
#define PI 3.14159265
const vec3 KQ[16] = vec3[16](
  vec3(-3.802, -1.325,  0.000),
  vec3(-1.807, -0.553,  0.212),
  vec3(-1.193, -0.287,  0.113),
  vec3(-0.836, -0.349, -0.151),
  vec3(-0.457, -0.690, -0.194),
  vec3(-0.100, -0.182,  0.047),
  vec3( 0.425,  0.433,  0.220),
  vec3( 0.879,  0.944,  0.070),
  vec3( 1.303,  0.811, -0.182),
  vec3( 1.404,  0.223, -0.168),
  vec3( 1.129, -0.416,  0.092),
  vec3( 0.542, -0.785,  0.217),
  vec3(-0.033, -0.823,  0.024),
  vec3( 0.255, -0.618, -0.204),
  vec3( 1.272, -0.402, -0.133),
  vec3( 4.098,  0.167,  0.133)
);
vec3 squig(float u) {
  float t = clamp(u, 0., 1.) * 15.;
  int i = int(min(floor(t), 14.));
  float f = t - float(i);
  vec3 p0 = KQ[max(i - 1, 0)], p1 = KQ[i], p2 = KQ[i + 1], p3 = KQ[min(i + 2, 15)];
  return 0.5 * (
    (2. * p1) +
    (-p0 + p2) * f +
    (2. * p0 - 5. * p1 + 4. * p2 - p3) * f * f +
    (-p0 + 3. * p1 - 3. * p2 + p3) * f * f * f
  );
}
vec3 SP(float u, vec4 s1, vec4 s2) {
  float phi = s2.z * 2. * PI;
  if (uMode == 0) {
    float L = uP0.x, spr = uP0.y, droop = uP0.z, zs = uP0.w;
    float stem0 = uP1.z, kb = uP2.x > 0. ? uP2.x : 1.;
    float lf = stem0 + (1. - stem0) * mix(0.5, 1.0, s2.x);
    float S = min(u * lf, uRev);
    float stem = uP1.z;
    float th0 = s1.x * spr;
    float s0 = uP1.x * kb * mix(0.7, 1.35, fract(s2.y * 3.1));
    float wav = uP1.y * (0.4 + abs(s1.x));
    vec2 p = vec2(0.);
    float ds = S / 20.;
    for (int i = 0; i < 20; i++) {
      float s = (float(i) + 0.5) * ds;
      float sb = max(s - stem, 0.);
      float sn = sb / kb;
      float fr = mix(1.6, 3.6, fract(s2.w * 1.71)) * (1. + uP2.y);
      float sp = 0.35 + 0.55 * fract(s2.x * 9.13);
      float th = th0 * mix(1. - exp(-sb / s0), 1. - exp(-pow(sb / s0, 2.)), uP1.w)
        + uP1.w * (1. - uP2.z) * th0 * 0.55 * fract(s1.w * 5.3 + 0.2) * sn
        + (wav + uP1.w * mix(0.06, 0.2, fract(s2.y * 7.1))) * sin(sn * fr + s2.w - uTime * sp * 1.4) * smoothstep(0., 0.35, sn)
        - droop / kb * sb * (0.6 + 0.8 * s2.y) * smoothstep(0., 0.1 * kb, sb);
      if (droop > 0.) th = max(th, -1.62);
      p += vec2(cos(th), sin(th)) * ds;
    }
    p *= L;
    float az = (s2.z - 0.5) * 1.4;
    vec3 q = vec3(p.x, p.y * cos(az), p.y * sin(az) * zs);
    q.z += step(0.965, s1.y) * 1.7 * smoothstep(0., 0.3, S);
    return q;
  } else if (uMode == 1) {
    float X = uP0.x, R = uP0.y * (1. + uP0.w * (s2.x - 0.5)), D = uP0.z;
    float ph = mix((floor(s2.z * 72.) + 0.5) / 72. * 2. * PI, phi, uP2.x);
    vec3 A = vec3(-X, R * cos(ph), R * sin(ph));
    vec3 B = vec3( X, R * cos(ph + D), R * sin(ph + D));
    vec3 p = mix(A, B, u);
    float w = 1. - u, st = uP2.y;
    float t = clamp((w - st) / (1. - st), 0., 1.);
    float rr = uP2.z * pow(t, 1.15) * sqrt(s1.x) * (0.7 + 0.5 * s2.x);
    float ah = phi + 0.5 * t;
    vec3 h = vec3(mix(X, -X, w), rr * cos(ah) + uP2.w * t * t * (s2.x - 0.3), rr * sin(ah) * 0.45);
    p = mix(p, h, uP2.x);
    vec3 q = squig(u) * vec3(-1., -1., 1.) * uP1.w + vec3(0., uP1.y * cos(phi), uP1.y * sin(phi));
    return mix(p, q, uP1.x);
  } else {
    float r0 = uP0.x, r1 = uP0.y * (0.86 + 0.24 * s2.x);
    float r = mix(r0, r1, u);
    float a = phi + uP0.w * u * s1.x;
    return vec3(cos(a) * r, sin(a) * r, -uP0.z * (r - r0));
  }
}
`;

export const VS_STRAND = /* glsl */ `#version 300 es
precision highp float;
in vec2 aB;
in vec4 aS1;
in vec4 aS2;
${STRAND_GLSL}
uniform vec2 uRes;
uniform float uDpr, uFill, uAlpha, uWidth, uFocus, uDof, uRevFrom;
uniform vec4 uCut;
uniform vec3 uHi, uMid, uDeep;
out vec3 vCol;
out float vA;
out float vX;
out float vCore;
vec2 scr(vec4 c) { return c.xy / c.w * 0.5 * uRes; }
void main() {
  float u = aB.x;
  float e = 0.006;
  vec4 c0 = uVP * uM * vec4(SP(u, aS1, aS2), 1.);
  vec4 ca = uVP * uM * vec4(SP(max(u - e, 0.), aS1, aS2), 1.);
  vec4 cb = uVP * uM * vec4(SP(min(u + e, 1.), aS1, aS2), 1.);
  if (c0.w < 0.08) {
    gl_Position = vec4(2., 2., 2., 1.);
    vA = 0.;
    return;
  }
  vec2 s0 = scr(c0), sa = scr(ca), sb = scr(cb);
  vec2 dir = sb - sa;
  dir = length(dir) > 1e-4 ? normalize(dir) : vec2(1., 0.);
  vec2 n = vec2(-dir.y, dir.x);
  float persp = ${CAMZ.toFixed(1)} / c0.w;
  float base = uWidth * uDpr * persp * (0.55 + 0.9 * aS1.y);
  float coc = abs(c0.w - uFocus) * uDof * uDpr;
  float wpx = base + coc;
  vec2 sp = s0 + n * aB.y * (wpx * 0.5 + uDpr * 0.9);
  gl_Position = vec4(sp / (0.5 * uRes) * c0.w, c0.z, c0.w);

  float vis = uAlpha * step(aS1.w, uFill);
  if (uMode == 0) {
    float kb = uP2.x > 0. ? uP2.x : 1.;
    float lfv = uP1.z + (1. - uP1.z) * mix(0.5, 1.0, aS2.x);
    float S = u * lfv;
    vis *= 1. - smoothstep(uRev - 0.06 * kb, uRev + 0.0001, S);
    float ub = clamp((S - uP1.z) / (1. - uP1.z), 0., 1.);
    vis *= 1. - smoothstep(0.55, 1.0, ub) * 0.9;
    vis *= uP1.z > 0.
      ? mix(0.012, 1., smoothstep(uP1.z, uP1.z + 0.3 * kb, S))
      : mix(0.1, 1., smoothstep(0., 0.35, S));
  } else {
    float along = uRevFrom > 0.5 ? 1. - u : u;
    vis *= 1. - smoothstep(uRev - 0.04, uRev, along);
    if (uMode == 1) {
      float w = 1. - u;
      vis *= mix(1., mix(0.02, 1., smoothstep(uP2.y, uP2.y + 0.05, w)), uP2.x);
    }
  }
  vis *= clamp(base / wpx, 0., 1.) * (0.3 + 0.9 * aS1.z * aS1.z);
  float xs = s0.x / uRes.x + 0.5;
  float side = uCut.y > 0.5 ? xs - uCut.x : uCut.x - xs;
  float roff = uMode == 0 ? (fract(aS2.w * 3.71 + aS1.w * 1.3) - 0.3) * 0.035 : 0.;
  float beyond = 1. - smoothstep(-0.022, 0.006, side + roff);
  vis *= mix(1., uCut.z, beyond);
  float edge = exp(-pow(side * uRes.x / (10. * uDpr), 2.)) * uCut.w;

  vec3 col;
  if (uMode == 0) {
    float m = abs(aS1.x) * 0.9 + u * 0.45;
    col = mix(uHi, uMid, smoothstep(0.05, 0.55, m));
    col = mix(col, uDeep, smoothstep(0.55, 1.25, m));
  } else if (uMode == 1) {
    float m = abs(u - 0.5) * 2.;
    col = mix(uHi, uMid, smoothstep(0., 0.6, m));
    col = mix(col, mix(uDeep, uMid * 1.1, aS2.w / 6.283), smoothstep(0.55, 1., m));
    col = mix(col, mix(uDeep * 1.3, uHi, step(0.7, fract(aS1.w * 7.7))), 0.35 * fract(aS1.w * 3.3) * (1. - uP1.x));
    float ph = aS2.z * 6.2832;
    float rim = pow(abs(cos(ph)), 2.);
    vec3 tc = mix(
      mix(uHi, uMid, 0.5 + 0.25 * sin(u * 5.)),
      mix(uMid, uDeep * 1.3, 0.5 + 0.5 * sin(u * 7. + 1.)),
      rim
    );
    col = mix(col, tc, uP1.x);
    vis *= mix(1., mix(1.5, 0.12, rim), uP1.x);
  } else {
    col = mix(uHi, uMid, smoothstep(0., 0.45, u));
    col = mix(col, uDeep, smoothstep(0.4, 1., u));
    vis *= mix(1.1, 0.7, u) * smoothstep(0., 0.08, u);
  }
  col += uHi * edge * 0.35;
  vCol = col;
  vA = vis;
  vX = aB.y;
  vCore = clamp(base / 3., 0., 1.);
}
`;

export const FS_STRAND = /* glsl */ `#version 300 es
precision highp float;
in vec3 vCol;
in float vA;
in float vX;
in float vCore;
out vec4 o;
void main() {
  float prof = exp(-vX * vX * 2.4);
  float hl = exp(-vX * vX * 14.) * vCore * 0.6;
  float a = (prof + hl) * vA;
  o = vec4(vCol * a, a);
}
`;

export const VS_BEAD = /* glsl */ `#version 300 es
precision highp float;
in vec4 aS1;
in vec4 aS2;
in vec2 aBd;
${STRAND_GLSL}
uniform vec2 uRes;
uniform float uDpr, uAlpha;
uniform vec4 uCut;
out float vA;
out float vSpark;
void main() {
  float u = aBd.x;
  vSpark = step(0.68, fract(aS1.w * 7.13 + aBd.y * 2.9));
  if (uMode == 0 && uCut.w > 0.001 && aBd.y < 0.45) {
    float wx0 = uCut.x - (fract(aS2.w * 3.71 + aS1.w * 1.3) - 0.3) * 0.035 - 0.008;
    float up = 0., xp = 2., uc = -1.;
    for (int i = 1; i <= 28; i++) {
      float uu = float(i) / 28.;
      vec4 cc = uVP * uM * vec4(SP(uu, aS1, aS2), 1.);
      if (cc.w < 0.08) {
        up = uu;
        continue;
      }
      float xx = cc.x / cc.w * 0.5 + 0.5;
      if (xx < wx0 && xp < 1.9) {
        uc = mix(up, uu, clamp((xp - wx0) / max(xp - xx, 1e-4), 0., 1.));
        break;
      }
      up = uu;
      xp = xx;
    }
    if (uc < 0.) {
      gl_Position = vec4(2., 2., 2., 1.);
      vA = 0.;
      return;
    }
    vec4 cw = uVP * uM * vec4(SP(uc, aS1, aS2), 1.);
    float r1 = fract(aS2.w * 7.31 + aBd.y * 3.7);
    float r2 = fract(aS2.w * 13.7 + aBd.x * 5.3);
    cw.x += (r1 - 0.5) * 0.006 * 2. * cw.w;
    vA = uAlpha * uCut.w * mix(0.7, 1.9, r2) * (0.55 + 0.45 * aS1.z);
    float wsz = min(uRes.x, uRes.y * 1.6) / (1440. * uDpr);
    gl_PointSize = min((3.0 + r2 * r2 * 10.) * (${CAMZ.toFixed(1)} / cw.w) * mix(0.6, 1., clamp(wsz, 0., 1.)), 13.) * uDpr;
    vA *= mix(0.55, 1., clamp(wsz * 1.6, 0., 1.));
    if (r1 > 0.93) {
      gl_PointSize = min(gl_PointSize * 7., 110. * uDpr);
      vA *= 0.16;
    }
    gl_Position = cw;
    return;
  }
  vec4 c = uVP * uM * vec4(SP(u, aS1, aS2), 1.);
  if (c.w < 0.08) {
    gl_Position = vec4(2., 2., 2., 1.);
    vA = 0.;
    return;
  }
  float xs = c.x / c.w * 0.5 + 0.5;
  float side = uCut.y > 0.5 ? xs - uCut.x : uCut.x - xs;
  float vis = uAlpha * smoothstep(-0.002, 0.01, side);
  float edge = exp(-pow(side * uRes.x / (16. * uDpr), 2.));
  vis *= mix(0.35, 1.6, edge) * (1. - smoothstep(uRev - 0.04, uRev, u)) * smoothstep(0.2, 0.45, u);
  vA = vis;
  gl_PointSize = (1.4 + aBd.y * 2.4) * uDpr * (${CAMZ.toFixed(1)} / c.w);
  gl_Position = c;
}
`;

export const FS_BEAD = /* glsl */ `#version 300 es
precision highp float;
in float vA;
in float vSpark;
out vec4 o;
uniform vec3 uHi, uAcc;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.0, length(d)) * vA;
  vec3 col = mix(uHi, uAcc, vSpark);
  o = vec4(col * a * 1.8, a);
}
`;

export const VS_BOKEH = /* glsl */ `#version 300 es
precision highp float;
in vec4 aP;
uniform vec2 uRes;
uniform float uTime, uAlpha, uDpr, uShift;
out float vA;
void main() {
  float sp = 0.35 + aP.w;
  vec2 p = vec2(
    fract(aP.x - uTime * 0.012 * sp - uShift * 0.05 * sp),
    fract(aP.y + sin(uTime * 0.3 + aP.w * 9.) * 0.01 - uShift * 0.03 * sp)
  );
  vA = uAlpha * (0.3 + 0.7 * aP.w);
  gl_PointSize = (10. + aP.z * aP.z * 150.) * uDpr * uRes.y / (900. * uDpr);
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
}
`;

export const FS_BOKEH = /* glsl */ `#version 300 es
precision highp float;
in float vA;
out vec4 o;
uniform vec3 uMid;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.;
  float a = (smoothstep(1., 0.55, d) * 0.5 + smoothstep(1., 0.85, d) * 0.2) * vA * 0.42;
  o = vec4(uMid * a, a);
}
`;

export const VS_Q = /* glsl */ `#version 300 es
in vec2 aQ;
out vec2 vUv;
void main() {
  vUv = aQ * 0.5 + 0.5;
  gl_Position = vec4(aQ, 0., 1.);
}
`;

export const FS_BLUR = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uT;
uniform vec2 uD;
void main() {
  vec4 c = texture(uT, vUv) * 0.227027;
  c += (texture(uT, vUv + uD * 1.3846) + texture(uT, vUv - uD * 1.3846)) * 0.316216;
  c += (texture(uT, vUv + uD * 3.2308) + texture(uT, vUv - uD * 3.2308)) * 0.070270;
  o = c;
}
`;

export const FS_COMP = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uS, uB1, uB2;
uniform vec3 uBg, uHi;
uniform vec4 uGlow, uGlow2;
uniform vec2 uRes;
void main() {
  vec3 s = texture(uS, vUv).rgb;
  vec3 b1 = texture(uB1, vUv).rgb;
  vec3 b2 = texture(uB2, vUv).rgb;
  vec3 c = s + b1 * 0.26 + b2 * 0.34;
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  float d = length(px - uGlow.xy) / (uGlow.w * uRes.y + 1.);
  c += uHi * (exp(-d * d) * 0.9 + exp(-d * d * 0.08) * 0.08) * uGlow.z;
  float d2 = length(px - uGlow2.xy) / (uGlow2.w * uRes.y + 1.);
  c += uHi * (exp(-d2 * d2) * 0.9 + exp(-d2 * d2 * 0.08) * 0.08) * uGlow2.z;
  c = vec3(1.) - exp(-c * 0.95);
  o = vec4(uBg + c * (1. - uBg), 1.);
}
`;
