/* ฟิลเตอร์ทั้งหมด รันบน GPU ด้วย WebGL2
   แก้ค่าเริ่มต้นและช่วงสไลเดอร์ได้ที่ FILTERS, แก้สีหมึก/กระดาษได้ที่ INKS และ PAPERS */

// ==================== สี ====================
export const PAPERS = {
  blue: [[127, 170, 207]], pink: [[219, 135, 168]], green: [[149, 203, 153]],
  orange: [[219, 120, 35]], newsprint: [[205, 192, 148]], lavender: [[170, 146, 210]],
  riso: [[235, 197, 161], [157, 6, 11]],            // riso มีหมึกแดงประจำชุด
};
const INKS = {
  paper: [232, 232, 232], c: [30, 165, 216], m: [212, 28, 138], y: [221, 211, 30], k: [28, 32, 30],
  cm: [60, 64, 142], cy: [35, 158, 88], my: [203, 48, 50], cmy: [32, 32, 30],
};

// ==================== พารามิเตอร์ ====================
const S = (key, label, def, min, max, step = 0.01) => ({ type: 'range', key, label, def, min, max, step });
const B = (key, label, def) => ({ type: 'bool', key, label, def });
const C = (key, label, def, when) => ({ type: 'color', key, label, def, when });
const O = (key, label, def, options, when) => ({ type: 'choice', key, label, def, options, when });

const ink4 = (scale, hard, cmy, k) => [
  S('pattern', 'Pattern Scale', scale, 0.3, 2), S('hardness', 'Hardness', hard, 0, 1),
  S('cmy', 'CMY Strength', cmy, 0, 2), S('k', 'K Strength', k, 0, 2)];
const plates = (yellow, purity, hard) => [
  ...ink4(0.7, hard, 1.2, 1.15), S('purity', 'Dye Purity', purity, 0, 1),
  S('pivotX', 'Pivot X', 50, 0, 100, 1), S('pivotY', 'Pivot Y', 50, 0, 100, 1),
  B('onC', 'Cyan Channel', true), B('onM', 'Magenta Channel', true), B('onY', 'Yellow Channel', yellow),
  B('invert', 'Invert', false)];
const xerox = (exposure, contrast, border, colored) => [
  S('exposure', 'Exposure', exposure, 0, 1), S('contrast', 'Contrast', contrast, 0.1, 3),
  B('border', 'Border', border), { ...S('borderScale', 'Border Scale', 0.95, 0.5, 1), when: p => p.border },
  B('colored', 'Colored Paper', colored),
  O('preset', 'Paper Preset', 'custom', ['custom', ...Object.keys(PAPERS)], p => p.colored),
  C('paper', 'Paper', '#f2f2e6', p => p.colored && p.preset === 'custom'),
  C('ink', 'Ink Color', '#000000', p => p.preset !== 'riso' || !p.colored)];
const slow = (tint, light, v) => [
  C('tint', 'Ambient Tint', tint), C('light', 'Light Color', light),
  S('ambient', 'Ambient', v[0], -6, 8, 0.1), S('flash', 'Flash', v[1], -8, 8, 0.1),
  S('shutter', 'Shutter', v[2], 0, 2), S('shake', 'Shake', v[3], 0, 3),
  S('drift', 'Drift Speed', v[4], 0, 3000, 10), S('direction', 'Drift Direction', v[5], -180, 180, 1),
  S('tremor', 'Tremor Speed', v[6], 1, 20, 0.1), S('variation', 'Variation', v[7], 0, 999, 1),
  S('lift', 'Background Lift', v[8], 0, 1.5), S('glow', 'Lamp Glow', v[9], 0, 10, 0.1),
  S('threshold', 'Lamp Threshold', v[10], 0.25, 1), S('noise', 'Noise', v[11], 0, 9, 0.1),
  S('grain', 'Grain Size', v[12], 0.5, 6), S('crush', 'Crushed Blacks', v[13], 0, 0.2, 0.005),
  S('saturation', 'Saturation', v[14], 0, 3)];

const OFF_CM = { c: [-0.024, -0.005, 2.5], m: [0, -0.0535, 0], y: [0.024, 0.005, -2.5] };
const OFF_MIS = { c: [-0.053, 0, 1.5], m: [0, -0.016, -0.7], y: [0.05, 0.009, -2.7] };

export const GROUPS = [['cmyk', 'CMYK'], ['xerox', 'Xerox'], ['slow', 'Slow Sync']];
export const FILTERS = [
  { id: 'halftone', name: 'Halftone', group: 'cmyk', mode: 0, params: ink4(0.6, 0.5, 1.2, 1.2) },
  { id: 'misprint', name: 'Misprint', group: 'cmyk', mode: 1, shift: OFF_MIS, params: plates(true, 0.72, 0.01) },
  { id: 'cyan_magenta', name: 'Cyan + Magenta', group: 'cmyk', mode: 1, shift: OFF_CM, params: plates(false, 0, 0.7) },
  { id: 'collage', name: 'Collage', group: 'cmyk', mode: 2, params: [
    S('pattern', 'Pattern Scale', 1.7, 0.3, 2), S('contrast', 'Contrast', 1.3, 0, 3),
    S('pivot', 'Contrast Pivot', 0.5, 0, 1), B('gap', 'Gap', true)] },
  { id: 'mono_ink', name: 'Mono Ink', group: 'cmyk', mode: 3, params: [
    O('ink', 'Ink', 'magenta', ['cyan', 'magenta', 'yellow', 'custom']),
    C('inkColor', 'Ink Color', '#ec008c', p => p.ink === 'custom'), ...ink4(0.5, 0.44, 1, 1)] },
  { id: 'ink', name: 'Ink', group: 'xerox', mode: 0, params: xerox(0.6, 0.62, true, true) },
  { id: 'evil', name: 'Evil', group: 'xerox', mode: 1, params: xerox(0.66, 1.5, false, false) },
  { id: 'noisy', name: 'Noisy', group: 'xerox', mode: 2, params: xerox(0.51, 1.99, false, false) },
  { id: 'ink_halftone', name: 'Halftone', group: 'xerox', mode: 3, params: xerox(0, 1.12, false, false) },
  { id: 'printed', name: 'Printed', group: 'xerox', mode: 4, params: xerox(0.51, 1.99, false, false) },
  { id: 'threshold', name: 'Threshold', group: 'xerox', mode: 5, params: xerox(0.51, 0.53, false, false) },
  { id: 'solarized_flash', name: 'Solarized Flash', group: 'slow',
    params: slow('#4d8cfe', '#ffb427', [-1, 0.8, 0.4, 1, 260, 80, 5.5, 5, 0.7, 6, 0.85, 6, 0.72, 0.04, 2.4]) },
  { id: 'boric_acid', name: 'Boric Acid', group: 'slow',
    params: slow('#4dff39', '#d9fff2', [-1, 1.2, 0.5, 1, 220, -160, 5.5, 11, 0.9, 6, 0.85, 4.7, 1.08, 0.045, 2]) },
  { id: 'sodium_sweep', name: 'Sodium Sweep', group: 'slow',
    params: slow('#ff9d2e', '#ffc059', [-2.5, 0, 0.8, 1, 500, 30, 9, 3, 1, 7, 0.85, 5, 1.26, 0.045, 1.8]) },
];
export const defaultsOf = f => Object.fromEntries(f.params.map(p => [p.key, p.def]));

// ==================== เชดเดอร์ ====================
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uSrc, uLut, uNoise, uNoise2;
uniform vec2 uRes, uGrainOff;
uniform float uFlip, uUnit, uSrcScale;
layout(location=0) out vec4 o;
const vec3 LUMA = vec3(.2126, .7152, .0722);
vec2 pix() { return vec2(gl_FragCoord.x, uFlip > .5 ? uRes.y - gl_FragCoord.y : gl_FragCoord.y); }
vec3 at(vec2 uv, float px) { return textureLod(uSrc, uv, max(0., log2(uSrcScale * max(px, .001)))).rgb; }
vec3 toLin(vec3 v) { return mix(v / 12.92, pow((v + .055) / 1.055, vec3(2.4)), step(.04045, v)); }
vec4 noise(sampler2D t, vec2 p) { return (texture(t, (2. * (p / uUnit - .5) + .5) / 1024. + uGrainOff) - .5) * 8.; }
float gray(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
// เม็ดสกรีน: plate = ปริมาณหมึก 0-1
float dots(float plate, float deg, float pitch, float hard, vec2 p) {
  float soft = .04 + .56 * (1. - hard);
  float tone = clamp(plate, 0., 1.) * (1. + soft) - soft * .5;
  int ss = int(clamp(ceil(7. / pitch), 2., 5.));
  float a = radians(deg), f = 6.2831853 / pitch, sum = 0.;
  vec2 ca = vec2(cos(a), sin(a));
  for (int j = 0; j < ss; j++) for (int i = 0; i < ss; i++) {
    vec2 q = p - .5 + (vec2(i, j) + .5) / float(ss);
    float w = cos((q.x * ca.x + q.y * ca.y) * f) + cos((q.y * ca.x - q.x * ca.y) * f);
    float thr = texture(uLut, vec2((w + 2.) * .25 * (255. / 256.) + .5 / 256., .5)).r;
    sum += clamp((tone - thr) / soft + .5, 0., 1.);
  }
  return sum / float(ss * ss);
}
`;

const CMYK = COMMON + `
uniform int uMode, uInk;
uniform vec4 uStr;               // pattern, hardness, cmy, k
uniform vec3 uShift[3], uOn, uCustom;
uniform vec2 uPivot;
uniform float uPurity, uInvert, uGap, uContrast, uCPivot;
uniform vec3 uP[9];              // paper c m y cm cy my cmy k
const vec4 ANG = vec4(22., 67., 0., 45.);
vec4 separate(vec3 v, float purity) {
  vec3 d = -log(max(toLin(v), .003));
  float x = 1. - purity;
  vec3 k = 1. - exp(-vec3(.85 * d.r + x * .06 * (d.g + d.b), (.75 - .3 * x) * d.g + x * .3 * d.b, .8 * d.b));
  return vec4(k, min(min(k.x, k.y), k.z));
}
float plate(float ink, float k) { return clamp((uStr.z * (ink - .5 * k) + uStr.w * .5 * k) / 1.15, 0., 1.); }
vec3 overprint(vec3 a) {
  vec3 b = 1. - a;
  return b.x*b.y*b.z*uP[0] + a.x*b.y*b.z*uP[1] + b.x*a.y*b.z*uP[2] + b.x*b.y*a.z*uP[3]
       + a.x*a.y*b.z*uP[4] + a.x*b.y*a.z*uP[5] + b.x*a.y*a.z*uP[6] + a.x*a.y*a.z*uP[7];
}
void main() {
  vec2 p = pix(); float pitch = 4.47 * uStr.x * uUnit; vec3 col;
  if (uMode == 0) {
    vec4 s = separate(at(p / uRes, 1.), 1.); vec3 a;
    for (int i = 0; i < 3; i++) a[i] = dots(uStr.z * (s[i] - .35 * s.w), ANG[i], pitch, uStr.y, p);
    float k = dots(uStr.w * 1.1 * pow(s.w, 2.2), ANG.w, pitch, uStr.y, p);
    col = mix(overprint(a), uP[8], k);
  } else if (uMode == 1) {
    vec3 a = vec3(0.); vec2 c = uRes * uPivot;
    for (int i = 0; i < 3; i++) {
      if (uOn[i] < .5) continue;
      float r = radians(uShift[i].z); vec2 d = p - c - uShift[i].xy * uRes;
      vec2 q = vec2(cos(r) * d.x - sin(r) * d.y, sin(r) * d.x + cos(r) * d.y) + c;
      vec3 v = at(q / uRes, 1.); if (uInvert > .5) v = 1. - v;
      vec4 s = separate(v, uPurity);
      a[i] = dots(plate(s[i], s.w), ANG[i], pitch, uStr.y, p);
    }
    col = overprint(a);
  } else if (uMode == 2) {
    float gap = uGap * max(2., 8. * uUnit); vec2 cell = (uRes - gap) * .5;
    vec2 id = step(cell + gap * .5, p), q = p - id * (cell + gap);
    col = uP[0];
    if (q.x >= 0. && q.y >= 0. && q.x < cell.x && q.y < cell.y) {
      vec3 v = at(q / cell, 2.); int n = int(id.x + 2. * id.y);
      float ink = n == 3 ? separate(vec3(gray(v)), 1.).y : separate(v, 1.)[n];
      float t = clamp((ink - uCPivot) * uContrast + uCPivot, 0., 1.);
      col = mix(uP[0], n == 3 ? uP[8] : uP[n + 1], dots(t, ANG[n], pitch * .5, .7, q));
    }
  } else {
    vec4 s = separate(at(p / uRes, 1.), 1.); int n = uInk == 3 ? 1 : uInk;
    vec3 ink = uInk == 3 ? uCustom : uP[n + 1], paper = uInk == 3 ? 1. + .11 * (uCustom - 1.) : uP[0];
    col = mix(paper, ink, dots(plate(s[n], s.w), ANG[n], pitch, uStr.y, p));
  }
  o = vec4(clamp(col + noise(uNoise, p).r * .012, 0., 1.), 1.);
}`;

const DEVELOP = COMMON + `
uniform int uMode; uniform float uExp, uCon, uScale;
float g(vec2 q, vec2 size, float px) { return gray(at(q / size, px / uScale)); }
float soft3(vec2 q, vec2 size, float sigma) {     // เบลอเล็ก
  float s = 0., w = 0., st = max(1., sigma * 1.25);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 d = vec2(i, j) * st; float k = exp(-dot(d, d) / (2. * sigma * sigma)); s += k * g(q + d, size, 1.); w += k; }
  return s / w;
}
float wide(vec2 q, vec2 size, float sigma) {      // เบลอกว้าง
  float s = 0., w = 0.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 d = vec2(i, j); float k = exp(-dot(d, d) * .5); s += k * g(q + d * sigma, size, sigma * .8); w += k; }
  return s / w;
}
void main() {
  vec2 p = pix(), size = uRes * uScale, q = p - floor((uRes - size) * .5);
  if (q.x < 0. || q.y < 0. || q.x >= size.x || q.y >= size.y) { o = vec4(1.); return; }
  float gain = pow(4., uExp - .5), l;
  if (uMode == 0) {
    float t = (soft3(q, size, .8 * uUnit) * gain - .5) * uCon + .053 * noise(uNoise, q).r;
    l = clamp(t / .035 + .5, 0., 1.);
  } else if (uMode == 1) {
    vec4 n = noise(uNoise, q);
    vec2 j = q + vec2(2.8 * uUnit * n.b, 0.);
    float v = g(j, size, 1.); v += .6 * (v - wide(j, size, 5. * uUnit));
    l = clamp((v * gain - .67 + .125 * noise(uNoise2, q).r) * uCon + .5, 0., 1.);
  } else if (uMode == 2 || uMode == 4) {
    float c = 1. / (1. + exp(-3.6 * uCon * (g(q, size, 1.) * gain - .5)));
    l = clamp((c - .05) / .9, 0., 1.);
  } else if (uMode == 3) {
    float t = clamp((g(q, size, 1.) * pow(4., uExp) - .52) * uCon + .5, 0., 1.), pitch = 3.98 * uUnit;
    float d = 1. - .6 * dots(1. - t, 67., pitch, .5, q) - .4 * dots(1. - t, 22., pitch, .5, q);
    l = mix(t, d, .55);
  } else {
    float t = (g(q, size, 1.) * gain - .5) * uCon + .055 * noise(uNoise, q).r;
    l = clamp(t / .02 + .5, 0., 1.);
  }
  o = vec4(vec3(l), 1.);
}`;

const PRINT = COMMON + `
uniform sampler2D uLight; uniform float uBlur, uColored; uniform vec2 uLevels, uGrain; uniform vec3 uPaper, uInkC;
void main() {
  vec2 p = pix(); float l;
  if (uBlur > 0.) {
    float s = 0., w = 0., st = max(1., uUnit);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      float k = exp(-float(i*i + j*j) / (2. * uBlur * uBlur)); s += k * texture(uLight, (p + vec2(i, j) * st) / uRes).r; w += k; }
    l = s / w;
  } else l = texture(uLight, p / uRes).r;
  if (uGrain.x > 0.) l += (uGrain.y + (uGrain.x - uGrain.y) * 4. * l * (1. - l)) * noise(uNoise, p).r;
  vec3 col = uColored > .5 ? (uPaper + (1. - l) * .88 * (uInkC - uPaper)) * (1. + .023 * noise(uNoise, p + 171.).g)
                           : vec3(mix(uLevels.x, uLevels.y, l));
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

const LAMP = `
float lampOf(vec3 c, float from) {
  float peak = max(c.r, max(c.g, c.b));
  float a = clamp((peak - from * .8) / max(.001, 1.02 - from * .8), 0., 1.);
  return a * (.35 + .65 * clamp(2.5 * (c.r - c.b) / max(peak, .01), 0., 1.));
}`;
const LAMPMAP = COMMON + LAMP + `
uniform float uFrom;
void main() { o = vec4(vec3(lampOf(toLin(at(pix() / uRes, 1.)), uFrom)), 1.); }`;
const SMEAR = COMMON + LAMP + `
layout(location=1) out vec4 o1;
uniform vec2 uPath[96]; uniform float uFrom, uLift, uStep;
void main() {
  vec2 p = pix(); vec3 a = vec3(0.), b = vec3(0.);
  for (int i = 0; i < 96; i++) {
    vec2 uv = clamp((p - uPath[i] * uUnit) / uRes, .5 / uRes, 1. - .5 / uRes);
    vec3 c = toLin(at(uv, uStep)); a += pow(c, vec3(1. - .1 * uLift)); b += c * lampOf(c, uFrom);
  }
  o = vec4(sqrt(a / 96.), 1.); o1 = vec4(sqrt(b / 96.), 1.);
}`;
const EXPOSE = COMMON + `
uniform sampler2D uBlurT, uTrailT, uLampT;
uniform vec3 uFlashG, uAmbG, uTrailG; uniform float uSoft, uNoiseAmt, uCrush, uSat;
void main() {
  vec2 p = pix(); vec3 c = vec3(0.); float w = 0., st = max(.7, uSoft * .9);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 d = vec2(i, j) * st; float k = exp(-dot(d, d) / (2. * uSoft * uSoft));
    c += k * toLin(at((p + d) / uRes, st)); w += k; }
  c /= w;
  vec3 b = texture(uBlurT, p / uRes).rgb, t = texture(uTrailT, p / uRes).rgb; b *= b; t *= t;
  float mean = textureLod(uLampT, vec2(.5), 10.).r;
  vec3 l = (c * uFlashG + b * uAmbG) * vec3(.8, 1.2, 1.);
  l *= pow(max(dot(l, LUMA), 1e-4), .95);
  l += t * uTrailG * .16 / (.08 + mean);
  vec3 v = pow(1. - exp(-l), vec3(1. / 2.2));
  vec3 mid = clamp(4. * v * (1. - v), 0., 1.) + .35 * (1. - v);
  v += uNoiseAmt * mid * noise(uNoise, p).rgb;
  v = (v - uCrush) / (1. - uCrush);
  v = clamp(mix(vec3(dot(v, LUMA)), v, uSat), 0., 1.);
  o = vec4(v * vec3(1., .969, .996), 1.);
}`;
const COPY = COMMON + `void main() { o = vec4(at(pix() / uRes, 1.), 1.); }`;
const VERT = `#version 300 es
void main() { vec2 v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(v * 2. - 1., 0., 1.); }`;

// ==================== ตัวช่วย ====================
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const n255 = a => a.map(v => v / 255);
const lin = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
function rand(seed) {                               // mulberry32
  let a = (seed + 1) * 0x9E3779B9 | 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function lightGain(hex, strength) {
  const g = rgb(hex).map(v => (lin(v) + .005) ** strength), m = (g[0] + g[1] + g[2]) / 3;
  return g.map(v => v / m);
}
// เกรน 512x512 ที่ต่อกันได้ ขยายเป็น 1024 ให้ภาพใหญ่ยังเนียน; sigmas = [[sx, sy], ...] ต่อช่องสี
function noiseTile(sigmas, seed) {
  const N = 512, r = rand(seed), out = new Uint8Array(N * N * 16);
  for (let ch = 0; ch < 4; ch++) {
    const [sx, sy] = sigmas[Math.min(ch, sigmas.length - 1)];
    let a = new Float32Array(N * N);
    for (let i = 0; i < a.length; i += 2) {
      const m = Math.sqrt(-2 * Math.log(1 - r())), t = 6.2831853 * r();
      a[i] = m * Math.cos(t); a[i + 1] = m * Math.sin(t);
    }
    for (const [s, dx] of [[sx, 1], [sy, 0]]) {
      const R = Math.max(1, Math.ceil(s * 3)), k = [];
      for (let i = -R; i <= R; i++) k.push(Math.exp(-i * i / (2 * s * s)));
      const b = new Float32Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let v = 0;
        for (let i = -R; i <= R; i++) v += k[i + R] * (dx ? a[y * N + ((x + i) & 511)] : a[((y + i) & 511) * N + x]);
        b[y * N + x] = v;
      }
      a = b;
    }
    let sq = 0; for (const v of a) sq += v * v;
    const g = 1 / Math.sqrt(sq / a.length), M = N * 2, wide = new Float32Array(M * N);
    const mid = (p, q, s, t) => (-p + 9 * q + 9 * s - t) / 16;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = y * N; wide[y * M + 2 * x] = a[o + x];
      wide[y * M + 2 * x + 1] = mid(a[o + ((x - 1) & 511)], a[o + x], a[o + ((x + 1) & 511)], a[o + ((x + 2) & 511)]);
    }
    const put = (x, y, v) => { out[(y * M + x) * 4 + ch] = Math.max(0, Math.min(255, Math.round((v * g / 8 + .5) * 255))); };
    for (let y = 0; y < N; y++) for (let x = 0; x < M; x++) {
      const w = j => wide[((y + j) & 511) * M + x];
      put(x, 2 * y, w(0)); put(x, 2 * y + 1, mid(w(-1), w(0), w(1), w(2)));
    }
  }
  return out;
}
function screenLut() {                              // แปลงคลื่นเม็ดสกรีนให้พื้นที่หมึกตรงกับโทนจริง
  const c = Float32Array.from({ length: 256 }, (_, i) => Math.cos(i / 256 * 6.2831853)), v = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) v[i] = c[i & 255] + c[i >> 8];
  v.sort();
  const out = new Float32Array(256);
  for (let i = 0, j = 0; i < 256; i++) { const w = -2 + 4 * i / 255; while (j < 65536 && v[j] < w) j++; out[i] = j / 65536; }
  return out;
}
// เส้นทางกล้องสั่น 96 จุด (หน่วย: พิกเซลที่ภาพกว้าง 1080)
function shakePath(p) {
  const r = rand(p.variation), n = 96, a = p.direction * Math.PI / 180, dist = .8 * p.drift * p.shutter * p.shake;
  const cyc = 6.2831853 * Math.max(.5, p.tremor * p.shutter), ph0 = r() * 6.2831853, pts = [];
  const waves = [[1, 1], [2.3, .5], [4.1, .25]].map(([h, m]) => [h, m, r() * 6.2831853, r() * 6.2831853]);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), d = t - .9 * (Math.sin(cyc * t + ph0) - Math.sin(ph0)) / cyc;
    let x = -Math.cos(a) * dist * d, y = Math.sin(a) * dist * d;
    for (const [h, m, px, py] of waves) {
      const w = 6.2831853 * p.tremor * h * p.shutter * t, g = 9 * m * p.shake;
      x += (Math.sin(w + px) - Math.sin(px)) * g; y += (Math.sin(w + py) - Math.sin(py)) * g;
    }
    pts.push(x, y);
  }
  const reach = Math.max(1e-6, ...pts.map(Math.abs)), k = Math.min(1, 540 / reach);
  let len = 0; const out = pts.map(v => v * k);
  for (let i = 2; i < out.length; i += 2) len += Math.hypot(out[i] - out[i - 2], out[i + 1] - out[i - 1]);
  return { points: new Float32Array(out), step: Math.max(1, len / n) };
}

// ==================== เครื่องยนต์ ====================
export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no-webgl2');
    this.reset();
  }
  reset() {                                          // เรียกใหม่หลัง context กลับมา
    const gl = this.gl;
    this.programs = {}; this.noises = {}; this.targets = {};
    gl.bindVertexArray(gl.createVertexArray());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.src = this.texture(gl.MIRRORED_REPEAT, gl.LINEAR_MIPMAP_LINEAR);
    this.lut = this.texture(gl.CLAMP_TO_EDGE, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 256, 1, 0, gl.RED, gl.FLOAT, screenLut());
    this.maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.srcW = this.srcH = 0;
  }
  texture(wrap, min) {
    const gl = this.gl, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  setSource(el, w, h) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.src);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, el);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.srcW = w; this.srcH = h;
  }
  noise(sigmas, seed) {
    const key = JSON.stringify([sigmas, seed]);
    if (!this.noises[key]) {
      const gl = this.gl, keys = Object.keys(this.noises);
      if (keys.length > 9) { gl.deleteTexture(this.noises[keys[0]]); delete this.noises[keys[0]]; }
      this.noises[key] = this.texture(gl.REPEAT, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTile(sigmas, seed));
    }
    return this.noises[key];
  }
  target(name, w, h, count = 1, mip = false) {
    const gl = this.gl; let t = this.targets[name];
    if (t && t.w === w && t.h === h) return t;
    if (t) { t.tex.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(t.fbo); }
    t = this.targets[name] = { w, h, tex: [], fbo: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    for (let i = 0; i < count; i++) {
      const x = this.texture(gl.CLAMP_TO_EDGE, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); t.tex.push(x);
      gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
    }
    gl.drawBuffers(t.tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return t;
  }
  program(name, frag) {
    if (this.programs[name]) return this.programs[name];
    const gl = this.gl, pr = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getProgramInfoLog(pr));
    const info = { pr, u: {} };
    for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) {
      const a = gl.getActiveUniform(pr, i); info.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(pr, a.name), a.type];
    }
    return this.programs[name] = info;
  }
  draw(name, frag, target, uniforms) {
    const gl = this.gl, { pr, u } = this.program(name, frag);
    const w = target ? target.w : this.canvas.width, h = target ? target.h : this.canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, w, h); gl.useProgram(pr);
    let unit = 0;
    const all = { uSrc: this.src, uLut: this.lut, uRes: [w, h], uFlip: target ? 0 : 1, uUnit: Math.max(w, h) / 1080,
      uSrcScale: Math.max(this.srcW, this.srcH) / Math.max(w, h), uGrainOff: this.grainOff, ...uniforms };
    for (const [k, v] of Object.entries(all)) {
      if (!u[k]) continue; const [loc, type] = u[k];
      if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(loc, unit++); }
      else if (type === gl.INT) gl.uniform1i(loc, v);
      else if (type === gl.FLOAT) gl.uniform1f(loc, v);
      else gl[{ [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv' }[type]](loc, v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // frame: หมายเลขเฟรมเกรน (0 = เกรนนิ่ง)
  render(filter, p, w, h, frame = 0) {
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    const r = rand(frame * 7919); this.grainOff = frame ? [Math.floor(r() * 512) / 512, Math.floor(r() * 512) / 512] : [0, 0];
    if (!filter) return this.draw('copy', COPY, null, {});
    this[filter.group](filter, p, w, h);
  }
  cmyk(f, p) {
    const pal = ['paper', 'c', 'm', 'y', 'cm', 'cy', 'my', 'cmy', 'k'].flatMap(k => n255(INKS[k]));
    this.draw('cmyk', CMYK, null, {
      uNoise: this.noise([[.35, .35]], 1), uMode: f.mode, uP: pal,
      uStr: [p.pattern, p.hardness ?? .7, p.cmy ?? 1, p.k ?? 1],
      uShift: f.shift ? ['c', 'm', 'y'].flatMap(k => f.shift[k]) : new Array(9).fill(0),
      uOn: [p.onC, p.onM, p.onY].map(Number), uPivot: [(p.pivotX ?? 50) / 100, (p.pivotY ?? 50) / 100],
      uPurity: p.purity ?? 1, uInvert: +!!p.invert, uGap: +!!p.gap, uContrast: p.contrast ?? 1, uCPivot: p.pivot ?? .5,
      uInk: Math.max(0, ['cyan', 'magenta', 'yellow', 'custom'].indexOf(p.ink)), uCustom: rgb(p.inkColor ?? '#000000'),
    });
  }
  xerox(f, p, w, h) {
    const size = [.9, .5, .5, .5, .5, .3][f.mode], isEvil = f.mode === 1;
    const noise = this.noise([[size, size], [.7, .7], [.5, .5]], 2), light = this.target('light', w, h);
    this.draw('develop', DEVELOP, light, { uNoise: noise, uNoise2: isEvil ? this.noise([[1, .7]], 3) : noise,
      uMode: f.mode, uExp: p.exposure, uCon: p.contrast, uScale: p.border ? p.borderScale : 1 });
    let paper = n255(INKS.paper), ink = rgb(p.ink);
    if (p.colored) {
      if (p.preset === 'custom') paper = rgb(p.paper).map(v => v * .86);
      else { const [a, b] = PAPERS[p.preset]; paper = n255(a); if (b) ink = n255(b); }
    }
    this.draw('print', PRINT, null, { uNoise: noise, uLight: light.tex[0],
      uBlur: [.5, .5, 0, 0, 0, .4][f.mode], uColored: +(p.colored || f.mode === 0), uPaper: paper, uInkC: ink,
      uLevels: [[0, 255], [0, 255], [0, 213], [28, 255], [28, 236], [0, 255]][f.mode].map(v => v / 255),
      uGrain: [[0, 0], [0, 0], [.155, .08], [0, 0], [.075, .022], [0, 0]][f.mode] });
  }
  slow(f, p, w, h) {
    const gl = this.gl, k = Math.min(1, 640 / Math.max(w, h)), from = lin(p.threshold);
    const small = this.target('smear', Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), 2);
    const map = this.target('lamp', 64, 64, 1, true), path = shakePath(p);
    this.draw('lampmap', LAMPMAP, map, { uFrom: from });
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map.tex[0]); gl.generateMipmap(gl.TEXTURE_2D);
    const unit = Math.max(small.w, small.h) / 1080;
    this.draw('smear', SMEAR, small, { uPath: path.points, uFrom: from, uLift: p.lift, uStep: Math.max(1, path.step * unit) });
    const s = Math.round(p.grain * 20) / 20 * .5, x = (g, m) => g.map(v => v * m);
    this.draw('expose', EXPOSE, null, { uNoise: this.noise([[s, s]], 4), uBlurT: small.tex[0], uTrailT: small.tex[1], uLampT: map.tex[0],
      uFlashG: x(lightGain(p.light, .2), 1.35 * 2 ** p.flash),
      uAmbG: x(lightGain(p.tint, .6), 3.8 * 2 ** p.ambient * (.4 + .6 * p.lift)),
      uTrailG: x(lightGain(p.light, .55), 1.2 * p.glow * Math.sqrt(p.shutter)),
      uSoft: Math.max(.3, 5 * p.shutter ** 2 * Math.max(w, h) / 1080), uNoiseAmt: .018 * p.noise, uCrush: p.crush, uSat: p.saturation });
  }
}
