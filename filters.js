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
const xerox = (exposure, contrast, colored) => [
  S('exposure', 'Exposure', exposure, 0, 1), S('contrast', 'Contrast', contrast, 0.1, 3),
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

const jpeg = q => S('jpeg', 'JPEG Quality', q, 1, 100, 1);
const pixie = (size, q) => [S('size', 'Image Size', size, 200, 600, 10), S('sharp', 'Blur/Sharpen', -0.5, -1.75, 1.75),
  S('noise', 'Noise Intensity', 0.45, 0, 0.8), jpeg(q)];
const night = (blue, desat, light, chroma, hue, q) => [S('blue', 'Blue Tint Intensity', blue, 0, 0.5), S('desat', 'Desaturation', desat, -1, 1),
  S('reflect', 'Reflection Strength', 1, 0, 3), S('lightNoise', 'Lightness Noise', light, 0, 100, 1),
  S('chromaNoise', 'Chroma Noise', chroma, 1, 100, 1), S('hueNoise', 'Hue Noise', hue, 0, 180, 1), jpeg(q)];
// Blur/Sharpen: ลบ = เบลอ, บวก = คมขึ้น
// Vignette: ลบ = ขอบมืด, 0 = ไม่มี, บวก = ขอบสว่างจนขาว
const vision = (unsharp, sharp, size, soft, vig) => [S('gamma', 'Gamma (Brightness)', 1, 0.3, 2.5), S('unsharp', 'Unsharp Amount', unsharp, 0, 3),
  S('sharp', 'Blur/Sharpen', sharp, -1, 1), S('vigSize', 'Vignette Size', size, 0.45, 1), S('vigSoft', 'Vignette Softness', soft, 0.1, 0.5),
  S('vignette', 'Vignette', vig, -1, 3, 0.1)];
const inverted = (gamma, contrast, pivot, sat) => [S('gamma', 'Gamma', gamma, 0.1, 3), S('contrast', 'Contrast', contrast, 0, 1.5),
  S('pivot', 'Contrast Pivot', pivot, 0, 1), S('sat', 'Saturation', sat, -1, 1), S('vignette', 'Vignette', 2, 0, 5, 0.1),
  S('size', 'Image Size', 280, 200, 550, 10), S('sharp', 'Blur/Sharpen', -0.5, -1, 1), B('up2', '2x Upscale', true), jpeg(30)];
const chaos = (size, sat, clarity, unsharp, sharp, contrast, pivot, q) => [S('size', 'Image Size', size, 200, 800, 10),
  S('sat', 'Saturation', sat, -1, 1), S('clarity', 'Clarity Intensity', clarity, -1, 2), S('unsharp', 'Unsharp Amount', unsharp, 0, 5, 0.1),
  S('radius', 'Unsharp Radius', 1, 0.1, 4, 0.1), S('sharp', 'Sharpen/Blur Kernel', sharp, -1, 1), S('contrast', 'Contrast', contrast, 0.5, 3.5),
  S('pivot', 'Contrast Pivot', pivot, 0, 1), jpeg(q)];
const roadkill = (size, sharp) => [S('size', 'Image Size', size, 80, 360, 10), S('soft', 'Softness', 1, 0, 2, 0.1), S('contrast', 'Contrast', 1, 1, 3),
  S('sat', 'Saturation', 0, -1, 1), jpeg(25), S('tint', 'Green-Yellow Tint Intensity', 0, 0, 1), S('sharp', 'Sharpen Intensity', sharp, -1, 1)];
const stamped = p => p.stamp;
const wb = (k, scene, tint, ev, stamp = false) => [S('wb', 'White Balance', k, 2000, 12000, 50), S('scene', 'Scene Temperature', scene, 2000, 12000, 50),
  S('tint', 'Tint', tint, -1, 1), S('ev', 'Exposure', ev, -3, 3), S('mix', 'Intensity', 1, 0, 1), B('stamp', 'Date Stamp', stamp),
  { type: 'date', key: 'date', label: 'Date', def: '2008-10-12', when: stamped },
  O('style', 'Stamp Style', 'amber', ['amber', 'classic', 'white', 'camcorder', 'lime', 'stacked'], stamped),
  { ...B('turn', 'Rotation', false), when: stamped }, { ...B('short', 'Short Mode', false), when: stamped },
  { ...S('hour', 'Hour', 8, 0, 23, 1), when: p => p.stamp && !p.short }, { ...S('minute', 'Minute', 56, 0, 59, 1), when: p => p.stamp && !p.short },
  { ...S('stampSize', 'Stamp Size', 8, 1, 12, 1), when: stamped }];
// Lightburst: names = ชื่อสไลเดอร์ [ความยาวแสง, เส้นแสง, แสงฟุ้ง, เงาสะท้อน] ตามแอป, v = ค่าเริ่มต้น
const burst = (names, v) => [S('x', 'Position X', -0.63, -2, 2), S('y', 'Position Y', -0.5, -2, 2),
  S('intensity', 'Intensity', v[0], 0, 4), S('size', 'Light Size', v[1], 0.005, 0.15, 0.005), S('length', names[0], v[2], 0.1, 2),
  S('ray', names[1], v[3], 0, 3), S('haze', names[2], v[4], 0, 2), S('ghost', names[3], v[5], 0, 2),
  S('rot', 'Rotation', v[6], -360, 360, 1), S('capture', 'Capture Exposure', v[7], -2, 2), S('scene', 'Scene Exposure', 0, -4, 1),
  S('variation', 'Variation', v[8], 0, 999, 1)];

const OFF_CM = { c: [-0.024, -0.005, 2.5], m: [0, -0.0535, 0], y: [0.024, 0.005, -2.5] };
const OFF_MIS = { c: [-0.053, 0, 1.5], m: [0, -0.016, -0.7], y: [0.05, 0.009, -2.7] };

export const GROUPS = [['cmyk', 'CMYK'], ['xerox', 'Xerox'], ['slow', 'Slow Sync'], ['pixie', 'Purple Pixie'], ['night', 'Night'], ['interlaced', 'Interlaced'], ['vision', 'Night Vision'],
  ['inverted', 'Inverted'], ['desolate', 'Desolate'], ['cult', 'Cult'], ['godie', 'go die'], ['chaos', 'Chaos'], ['wbshift', 'WB Shift'], ['lightburst', 'Lightburst'], ['roadkill', 'Roadkill']];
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
  { id: 'ink', name: 'Ink', group: 'xerox', mode: 0, params: xerox(0.6, 0.62, true) },
  { id: 'evil', name: 'Evil', group: 'xerox', mode: 1, params: xerox(0.66, 1.5, false) },
  { id: 'noisy', name: 'Noisy', group: 'xerox', mode: 2, params: xerox(0.51, 1.99, false) },
  { id: 'ink_halftone', name: 'Halftone', group: 'xerox', mode: 3, params: xerox(0, 1.12, false) },
  { id: 'printed', name: 'Printed', group: 'xerox', mode: 4, params: xerox(0.51, 1.99, false) },
  { id: 'threshold', name: 'Threshold', group: 'xerox', mode: 5, params: xerox(0.51, 0.53, false) },
  { id: 'solarized_flash', name: 'Solarized Flash', group: 'slow',
    params: slow('#4d8cfe', '#ffb427', [-1, 0.8, 0.4, 1, 260, 80, 5.5, 5, 0.7, 6, 0.85, 6, 0.72, 0.04, 2.4]) },
  { id: 'boric_acid', name: 'Boric Acid', group: 'slow',
    params: slow('#4dff39', '#d9fff2', [-1, 1.2, 0.5, 1, 220, -160, 5.5, 11, 0.9, 6, 0.85, 4.7, 1.08, 0.045, 2]) },
  { id: 'sodium_sweep', name: 'Sodium Sweep', group: 'slow',
    params: slow('#ff9d2e', '#ffc059', [-2.5, 0, 0.8, 1, 500, 30, 9, 3, 1, 7, 0.85, 5, 1.26, 0.045, 1.8]) },
  { id: 'purple_pixie', name: 'Default', group: 'pixie', params: pixie(400, 75) },
  { id: 'purple_pixie_jpeg', name: 'JPEG', group: 'pixie', params: pixie(300, 25) },
  { id: 'night', name: 'Default', group: 'night', params: night(0.15, -0.7, 35, 100, 180, 25) },
  { id: 'night_bw', name: 'B&W', group: 'night', params: night(0, -1, 50, 1, 0, 75) },
  { id: 'interlaced', name: 'Interlaced', group: 'interlaced', params: [
    S('size', 'Image Size', 480, 240, 1080, 10), S('grade', 'Grade Intensity', 1, 0, 1),
    S('sharp', 'Sharpen Amount', 3.5, 0, 5, 0.1), S('comb', 'Combing Artifacts', 0.1, 0, 0.15)] },
  { id: 'night_vision', name: 'Default', group: 'vision', mode: 0, params: vision(2, 0.28, 0.8, 0.35, 2) },
  { id: 'night_vision_dark', name: 'Dark Vignette', group: 'vision', mode: 0, params: vision(2, 0.28, 0.45, 0.5, -0.4) },
  { id: 'night_vision_intense', name: 'Intense', group: 'vision', mode: 1, params: vision(3, 0, 0.8, 0.35, 0) },
  { id: 'inverted_frost', name: '❄️ Frost', group: 'inverted', params: inverted(1.7, 0.9, 0.5, -0.5) },
  { id: 'inverted_freeze', name: '🥶 Freeze', group: 'inverted', params: inverted(0.95, 1, 0.5, -0.8) },
  { id: 'inverted_dark', name: '🌑 Dark', group: 'inverted', params: inverted(0.35, 1.5, 0.75, -0.8) },
  { id: 'desolate', name: 'Desolate', group: 'desolate', params: [
    S('size', 'Image Size', 640, 150, 900, 10), S('sharp', 'Blur/Sharpen', -1, -1, 1),
    S('bloomGamma', 'Bloom Gamma', 1.2, 0.5, 4, 0.1), S('bloomBlur', 'Bloom Blur Size', 50, 1, 50, 1),
    S('bloom2', 'Bloom 2 Strength', 0.35, 0, 1), S('bloom2Blur', 'Bloom 2 Blur', 15, 0, 20, 0.1),
    S('reflect', 'Reflection Gamma', 2, 1, 4, 0.1), S('contrast', 'Contrast', 0.6, 0.5, 1), S('pivot', 'Contrast Pivot', 0, 0, 1),
    S('desat', 'Desaturation', -0.6, -1, 1), S('noise', 'Noise Intensity', 0.2, 0, 1), S('vignette', 'Vignette', 0.2, 0, 1)] },
  { id: 'cult', name: 'Cult', group: 'cult', params: [
    C('tint', 'Tint', '#b71eb7'), S('size', 'Image Size', 550, 200, 690, 10), S('sharp', 'Blur/Sharpen', -1, -1, 1),
    S('desat', 'Desaturation', 0.5, 0, 1), S('contrast', 'Contrast', 1.2, 0, 3), S('pivot', 'Contrast Pivot', 0.5, 0, 1),
    S('bloomGamma', 'Bloom Gamma', 6.2, 1, 20, 0.1), S('bloomBlur', 'Bloom Blur Size', 10, 2, 30, 0.1),
    S('bloom', 'Bloom Intensity', 0.55, 0, 3), S('comp', 'Bloom Compensation', 0, 0, 1), S('noise', 'Noise Intensity', 0.5, 0, 1)] },
  { id: 'go_die', name: 'go die', group: 'godie', params: [
    S('size', 'Image Size', 550, 100, 650, 10), S('gamma', 'Gamma', 1.36, 0.1, 3), S('contrast', 'Contrast', 0.1, -1, 1),
    S('pivot', 'Contrast Pivot', 0.4, 0, 1), S('sat', 'Saturation', -0.87, -1, 1),
    S('bloomGamma', 'Bloom Gamma', 4.3, 1, 10, 0.1), S('bloomBlur', 'Bloom Blur', 5, 1, 10, 0.1), S('tonemap', 'Bloom Tonemap', 0, 0, 1),
    S('bloom', 'Bloom Intensity', 2, 0, 2), S('sharp', 'Blur/Sharpen', 0.32, -1, 1), S('noise', 'Noise Intensity', 0.5, 0, 1),
    S('noiseSat', 'Noise Saturation', 0, 0, 1), jpeg(35), B('up2', '2x Upscale', true)] },
  { id: 'chaos', name: 'Default', group: 'chaos', params: chaos(420, 0.1, 0.5, 0, 0.5, 1.15, 0.3, 10) },
  { id: 'chaos_soft', name: 'Soft', group: 'chaos', params: chaos(420, 0.1, -0.5, 0, 0.5, 1.15, 0.3, 10) },
  { id: 'chaos_extreme', name: 'Extreme', group: 'chaos', params: chaos(420, 0, 2, 0, 0.5, 1.15, 0.3, 10) },
  { id: 'chaos_threshold', name: 'Threshold', group: 'chaos', params: chaos(500, -1, 0, 3, 0, 2.4, 0.25, 2) },
  { id: 'chaos_threshold_soft', name: 'Threshold Soft', group: 'chaos', params: chaos(600, -0.8, 0, 1.5, 0, 1.75, 0.45, 25) },
  { id: 'chaos_threshold_extreme', name: 'Threshold Extreme', group: 'chaos', params: chaos(300, -1, 0, 5, 0, 3.5, 0.2, 1) },
  { id: 'wb_4800', name: '4800K +0.5EV', group: 'wbshift', params: wb(4800, 6500, 0.4, 0.5) },
  { id: 'wb_4500', name: '4500K -0.1EV', group: 'wbshift', params: wb(4500, 6500, -0.08, -0.1) },
  { id: 'wb_3500', name: '3500K +1.5EV', group: 'wbshift', params: wb(3500, 6500, -0.08, 1.5) },
  { id: 'wb_2800', name: '2800K -0.35EV', group: 'wbshift', params: wb(2800, 6500, -0.2, -0.35) },
  { id: 'wb_12000', name: '12000K -1EV', group: 'wbshift', params: wb(12000, 3500, -0.4, -1) },
  { id: 'wb_6500', name: '6500K 0EV', group: 'wbshift', params: wb(6500, 6500, 0, 0, true) },
  { id: 'ruby_sun', name: 'Ruby Sun', group: 'lightburst', params: burst(['Streak Length', 'Ray Strength', 'Sun Haze', 'Lens Reflections'], [1.2, 0.06, 1.25, 1.25, 1, 1, 12, -0.75, 9]) },
  { id: 'rose_wash', name: 'Rose Wash', group: 'lightburst', params: burst(['Streak Length', 'Streak Strength', 'Scattered Glow', 'Lens Reflections'], [1, 0.12, 1, 0.12, 1.7, 1.55, 0, -0.25, 5]) },
  { id: 'pink_flare', name: 'Pink Flare', group: 'lightburst', params: burst(['Pupil Spread', 'Surface Caustics', 'Rose Veil', 'Internal Reflections'], [1.7, 0.08, 1.3, 1.25, 1.75, 0.7, 180, -0.5, 7]) },
  { id: 'golden_alley', name: 'Golden Alley', group: 'lightburst', params: burst(['Streak Length', 'Ray Strength', 'Local Haze', 'Lens Reflections'], [1.5, 0.03, 0.85, 1.6, 0.85, 1.9, 79, -0.65, 12]) },
  { id: 'winter_sun', name: 'Winter Sun', group: 'lightburst', params: burst(['Streak Length', 'Cross Strength', 'Veiling Glare', 'Blue-Violet Ghosts'], [1, 0.04, 1, 1, 1, 1, 55, -0.3, 4]) },
  { id: 'opal_fan', name: 'Opal Fan', group: 'lightburst', params: burst(['Streak Length', 'Ray Strength', 'Warm Veil', 'Rainbow Corona'], [1.25, 0.05, 1.35, 1.6, 0.7, 0.55, 40, -0.35, 11]) },
  { id: 'violet_sunburst', name: 'Violet Sunburst', group: 'lightburst', params: burst(['Ray Length', 'Ray Strength', 'Scattered Glow', 'Lens Reflections'], [2.2, 0.04, 0.85, 1.6, 1.3, 0.45, 0, -0.45, 8]) },
  { id: 'roadkill_240', name: '240p', group: 'roadkill', params: roadkill(240, 0.25) },
  { id: 'roadkill_360', name: '360p', group: 'roadkill', params: roadkill(360, 1) },
];
export const defaultsOf = f => Object.fromEntries(f.params.map(p => [p.key, p.def]));

// ==================== เชดเดอร์ ====================
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uSrc, uLut, uNoise, uNoise2;
uniform vec2 uRes, uGrainOff, uOff;
uniform float uFlip, uUnit, uSrcScale;
layout(location=0) out vec4 o;
const vec3 LUMA = vec3(.2126, .7152, .0722);
vec2 pix() { vec2 f = gl_FragCoord.xy - uOff; return vec2(f.x, uFlip > .5 ? uRes.y - f.y : f.y); }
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
// ภาพความละเอียดต่ำ: 0 = Purple Pixie, 1 = Night, 2 = Interlaced
const LOW = COMMON + `
uniform int uMode; uniform float uSharp, uGrade, uReflect, uBlue, uSatur; uniform vec3 uAmt;
float luma(vec3 c) { return dot(c, LUMA); }
vec3 around(vec2 p) {
  vec3 s = vec3(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++)
    s += at((p + vec2(i, j)) / uRes, 1.) * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.);
  return s / 16.;
}
void main() {
  vec2 p = pix(); vec3 c = at(p / uRes, 1.); vec4 n = noise(uNoise, p);
  if (uMode == 0) {
    vec3 b = around(p); c = uSharp < 0. ? mix(c, b, min(1., -uSharp)) : c + (c - b) * uSharp * 2.;
    c = mix(vec3(luma(c)), c, .5) * vec3(.83, .85, .92) + vec3(.08, .04, .055);
    c += n.rgb * uAmt.x * .24 * (1. - .85 * smoothstep(.1, .95, luma(c)));
  } else if (uMode == 1) {
    vec3 glow = vec3(0.); float w = 0.;             // แสงสะท้อนฟุ้งจากจุดสว่าง
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
      float k = exp(-float(i*i + j*j) * .3); glow += k * max(at((p + vec2(i, j) * 7.) / uRes, 8.) - .7, 0.); w += k; }
    c = .88 * pow(max(c, 0.), vec3(1.2)) + uReflect * .25 * glow / w;
    c *= mix(vec3(1.), vec3(.6, .85, 1.6), uBlue);
    float l = luma(c), dark = 1. - .5 * l; c = mix(vec3(l), c, uSatur);
    float a = n.b * uAmt.z;                          // เกรนสี: ความแรง + ทิศของเฉดสี
    c += uAmt.y * dark * n.g * vec3(cos(a), cos(a - 2.094), cos(a + 2.094)) + uAmt.x * dark * n.r;
  } else {
    c += luma(c - around(p)) * uSharp;                // เร่งคมเฉพาะความสว่าง สีจึงไม่ล้น
    vec3 g = mix(vec3(luma(c)), c, .55); g = (g - .5) * 1.1 + .46; g *= mix(vec3(1.), vec3(.94, 1.01, .98), smoothstep(.2, .8, luma(g)));
    c = mix(c, g, uGrade);
  }
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
// แสงฟุ้ง: ดึงส่วนสว่าง แล้วเบลอสองแกน
const BRIGHT = COMMON + `
uniform float uPow;
void main() { o = vec4(pow(at(pix() / uRes, 1.), vec3(uPow)), 1.); }`;
const GAUSS = COMMON + `
uniform sampler2D uIn; uniform vec2 uDir; uniform float uSigma;
void main() {
  vec3 s = vec3(0.); float w = 0.;
  for (int i = -14; i <= 14; i++) {
    float x = float(i) / 14. * 2.6, k = exp(-.5 * x * x);
    vec2 uv = (pix() + uDir * x * uSigma) / uRes; s += k * texture(uIn, 1. - abs(1. - abs(uv))).rgb; w += k;
  }
  o = vec4(s / w, 1.);
}`;
// ปรับโทน: 0 = Inverted, 1 = Desolate, 2 = Cult, 3 = go die
const GRADE = COMMON + `
uniform sampler2D uB1, uB2; uniform int uMode;
uniform float uSharp, uGamma, uCon, uPivot, uSat, uVigA, uBloom, uComp, uNoiseA, uNoiseSat; uniform vec3 uTint;
float luma(vec3 c) { return dot(c, LUMA); }
vec3 con(vec3 c) { return (c - uPivot) * uCon + uPivot; }
vec3 sat(vec3 c) { return mix(vec3(luma(c)), c, uSat); }
void main() {
  vec2 p = pix(), uv = p / uRes; vec3 c = at(uv, 1.), b = vec3(0.); vec4 n = noise(uNoise, p);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++)
    b += at((p + vec2(i, j)) / uRes, 1.) * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.) / 16.;
  c = uSharp < 0. ? mix(c, b, -uSharp) : c + (c - b) * uSharp * 3.;
  c = clamp(c, 0., 1.);
  float v = smoothstep(.56, 1.04, length(uv - .5) * 1.41421356);
  vec3 b1 = texture(uB1, uv).rgb, b2 = texture(uB2, uv).rgb;
  vec3 g = mix(vec3(n.a), n.rgb, uNoiseSat);
  if (uMode == 0) {
    c = pow(1. - c, vec3(.62 * pow(uGamma, -.2)));
    c = .24 + .76 * clamp(sat(con(c)), 0., 1.);
    c = pow(c, vec3(1.12, .98, .89)) * (1. + uVigA * v * v);
  } else if (uMode == 1) {
    c = con(c) + .24 * b1 + uBloom * .5 * b2;
    c = mix(vec3(luma(c)), c, uSat * .75) * vec3(1.01, 1., .985) + uNoiseA * .12 * g;
    c *= 1. - uVigA * v;
  } else if (uMode == 2) {
    c = con(sat(c)); c = mix(vec3(luma(c)), c, .85) * vec3(.96, .9, .91);
    vec3 glow = luma(b1) * uTint * uBloom;
    c = (c + glow) / (1. + uComp * luma(glow) * 2.) + uNoiseA * .19 * g * (1. - .45 * luma(c));
  } else {
    c = pow(c, vec3(uGamma * 1.45)); c = (c - uPivot) * (1. + uCon) + uPivot;
    c = max(sat(c), 0.) + sat(b1) * uBloom * .09;
    c = mix(c, c / (1. + luma(c)) * 1.6, uComp);
    c += uNoiseA * .13 * g * (1. - .5 * clamp(luma(c), 0., 1.));
    c *= vec3(.99, .99, 1.01);
  }
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
// Chaos: เร่งขอบหลายชั้นก่อนบีบ JPEG หนัก ๆ
const CHAOS = COMMON + `
uniform float uClarity, uUnsharp, uRadius, uSharp, uCon, uPivot, uSat;
vec3 blur(vec2 p, float s) {
  vec3 c = vec3(0.); float w = 0.;
  for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
    vec2 d = vec2(i, j) * .8; float k = exp(-.5 * dot(d, d)); c += k * at((p + d * s) / uRes, max(1., s * .8)); w += k; }
  return c / w;
}
void main() {
  vec2 p = pix(); vec3 c = at(p / uRes, 1.), a = c, near = blur(p, .8);
  a += (c - blur(p, 3.)) * uClarity * 1.4;
  a += (c - blur(p, uRadius)) * uUnsharp;
  a += (c - near) * uSharp * (uSharp < 0. ? 1. : 2.6);
  a = clamp(a, 0., 1.); a = mix(vec3(dot(a, LUMA)), a, 1. + uSat);
  o = vec4(clamp((a - uPivot) * uCon + uPivot, 0., 1.), 1.);
}`;
// WB Shift: คูณแสงแยกช่องสีในแสงเชิงเส้น แล้ววางวันที่ทับ
// Roadkill: กล้องถูก ๆ สีซีดอมเขียว คอนทราสต์จัด
const ROAD = COMMON + `
uniform float uSoft, uSharp, uCon, uSat, uTint;
vec3 tone(vec3 c) {
  c.b -= .75 * max(c.b - c.g, 0.);                   // สีฟ้าจางลงเป็นเขียวอมฟ้า
  c = vec3(dot(c, vec3(.667, .572, -.062)), dot(c, vec3(.154, 1.09, .016)), dot(c, vec3(-.02, .43, .84)));
  c = clamp(mix(vec3(dot(c, LUMA)), c, 1. + uSat), .0001, .9999);
  c = .99 / (1. + exp(-(1.42 * log(c / (1. - c)) - .05)));
  c = (c - .5) * uCon + .5;
  return c * mix(vec3(1.), vec3(.95, 1.06, .62), uTint) + uTint * vec3(.02, .04, 0.);
}
vec3 blur(vec2 p, float s) {
  if (s < .05) return at(p / uRes, 1.);
  vec3 c = vec3(0.); float w = 0.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 d = vec2(i, j); float k = exp(-.5 * dot(d, d)); c += k * at((p + d * s) / uRes, 1.); w += k; }
  return c / w;
}
void main() {
  vec2 p = pix(); float s = uSoft * .45; vec3 c, b = blur(p, sqrt(s * s + 1.));
  if (uSharp < 0.) c = tone(mix(blur(p, s), blur(p, s + 1.5), -uSharp));
  else { c = blur(p, s); c = tone(c) + (tone(c) - tone(b)) * uSharp * 2.3; }
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
// เงาของรูปบนกรอบ: uBox = ตำแหน่งเงา (ซ้าย บน ขวา ล่าง), uFuzz = ความฟุ้งของขอบเงา
const SHADE = COMMON + `
uniform vec4 uBox; uniform float uFuzz, uDark; uniform vec3 uBack;
void main() {
  vec2 p = pix(), a = smoothstep(uBox.xy - uFuzz, uBox.xy + uFuzz, p) * (1. - smoothstep(uBox.zw - uFuzz, uBox.zw + uFuzz, p));
  o = vec4(uBack * (1. - uDark * a.x * a.y), 1.);
}`;
const WBS = COMMON + `
uniform sampler2D uStamp; uniform vec3 uGain; uniform vec2 uCross; uniform vec4 uRect; uniform float uMixA;
void main() {
  vec2 p = pix(); vec3 c = at(p / uRes, 1.), l = toLin(c);
  l = clamp(l * uGain + vec3((l.r - l.g) * uCross.x, 0., (l.b - l.g) * uCross.y), 0., 1.);
  c = mix(c, mix(l * 12.92, 1.055 * pow(l, vec3(1. / 2.4)) - .055, step(.0031308, l)), uMixA);
  vec2 q = (p - uRect.xy) / max(uRect.zw, 1.);
  if (uRect.z > 0. && q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) { vec4 t = texture(uStamp, q); c = c * (1. - t.a) + t.rgb; }
  o = vec4(c, 1.);
}`;
// Lightburst: วาดชั้นแสง (แสงเชิงเส้น เก็บเป็น sqrt) แล้วบวกทับภาพ ระยะทุกอย่างเทียบกับด้านสั้น
const BURST = COMMON + `
uniform vec2 uSun; uniform vec4 uCore, uTex, uRing, uRay[40], uGh[8]; uniform vec3 uCoreRad, uCoreCol, uHazeCol, uHazeLen, uGhCol[8], uTexCol;
uniform float uSeed, uDisp, uShort; uniform vec3 uRayCol;
float h3(vec3 p) { p = fract(p * .1031 + uSeed * .0173); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
  return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y),
             mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z);
}
vec3 hue(float t) { return clamp(1.5 - abs(4. * t - vec3(1., 2., 3.)), 0., 1.); }
void main() {
  vec2 p = pix() / uShort, d = p - uSun, u = d / max(length(d), 1e-4), c = uRes / uShort * .5, ax = c - uSun; float r = length(d);
  // แกนกลาง: ขอบแต่ละช่องสีไม่เท่ากัน จึงเกิดสีรอบดวง
  vec3 l = uCoreCol * exp(-pow(vec3(r) / max(uCore.x * uCoreRad, 1e-3), vec3(uCore.y)));
  vec3 veil = uHazeCol * exp(-r / uHazeLen);
  // ลายแสงแบบเส้นใย (uTex: ความถี่, ความละเอียดตามรัศมี, ความคม, ความแรง)
  if (uTex.w > 0.) {
    vec3 t; float wob = n3(vec3(p * 2.6, 3.)) - .5;
    for (int i = 0; i < 3; i++) {
      float a = (float(i) - 1.) * uDisp * .5 + wob * uCore.z; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * u;
      float n = .62 * n3(vec3(q * uTex.x, r * uTex.y)) + .38 * n3(vec3(q * uTex.x * 2.3, r * uTex.y * 1.7 + 9.));
      t[i] = pow(clamp(n * 1.45, 0., 1.3), uTex.z);
    }
    if (uCore.w > .5) veil *= mix(vec3(1.), .45 + 1.75 * t, uTex.w); else l += uTexCol * t * uTex.w * exp(-r / uRing.w);
  }
  l += veil;
  for (int i = 0; i < 40; i++) {                     // เส้นแสง: มุม, ความกว้าง, ความยาว, ความแรง
    vec4 q = uRay[i]; if (q.w <= 0.) continue;
    vec2 e = vec2(cos(q.x), sin(q.x)); float t = dot(d, e); if (t < 0.) continue;
    float o1 = d.x * e.y - d.y * e.x, w = q.y * (.35 + t * 1.6);
    vec3 k = (vec3(o1) + vec3(-1., 0., 1.) * t * uDisp * .16) / w;
    l += uRayCol * q.w * exp(-k * k) * exp(-t / q.z) * smoothstep(0., .05, t);
  }
  if (uRing.z > 0.) {                                // วงรุ้งรอบแสง
    float t = (r - uRing.x) / uRing.y;
    if (t > 0. && t < 1.) l += hue(t) * sin(t * 3.14159) * uRing.z * (.15 + .85 * smoothstep(-.2, .9, dot(u, normalize(ax + 1e-4))));
  }
  for (int i = 0; i < 8; i++) {                      // เงาสะท้อนในเลนส์ เรียงตามแกนแสง-กลางภาพ
    vec4 g = uGh[i]; if (g.z <= 0.) continue;
    vec2 q = c + ax * g.x + vec2(-ax.y, ax.x) * g.y; float e = length(p - q) / g.z;
    l += uGhCol[i] * (g.w > 1. ? exp(-pow((e - 1.) * 5., 2.)) : (1. - smoothstep(1. - g.w, 1. + g.w * .3, e)) * (.72 + .28 * e));
  }
  o = vec4(sqrt(clamp(l * .25, 0., 1.)), 1.);
}`;
const BURSTMIX = COMMON + `
uniform sampler2D uIn; uniform float uSceneK, uLightK;
void main() {
  vec2 uv = pix() / uRes; vec3 l = texture(uIn, uv).rgb; l = l * l * 4. * uLightK;
  l = clamp(toLin(at(uv, 1.)) * uSceneK + l, 0., 1.);
  vec3 c = mix(l * 12.92, 1.055 * pow(l, vec3(1. / 2.4)) - .055, step(.0031308, l));
  o = vec4(c + noise(uNoise, pix()).r * .0025, 1.);
}`;
// บีบอัดแบบ JPEG จริง: DCT 8x8 + ตารางควอนไทซ์มาตรฐาน + สีครึ่งความละเอียด (Chaos ใช้สีเต็ม)
const TOYCC = COMMON + `
uniform sampler2D uIn; uniform float uChroma, uHalf;
void main() {
  ivec2 p = ivec2(pix()); vec3 c = vec3(0.);
  if (uHalf > .5) { for (int i = 0; i < 4; i++) c += texelFetch(uIn, p * 2 + ivec2(i & 1, i >> 1), 0).rgb * 63.75; }
  else c = texelFetch(uIn, p, 0).rgb * 255.;
  float y = dot(c, vec3(.299, .587, .114));
  o = uChroma > .5 ? vec4(.564 * (c.b - y), .713 * (c.r - y), 0., 1.) : vec4(y - 128., 0., 0., 1.);
}`;
const DCT = COMMON + `
uniform sampler2D uIn; uniform int uAxis, uInverse; uniform float uQ, uChroma;
const float QY[64] = float[64](16.,11.,10.,16.,24.,40.,51.,61.,12.,12.,14.,19.,26.,58.,60.,55.,14.,13.,16.,24.,40.,57.,69.,56.,14.,17.,22.,29.,51.,87.,80.,62.,18.,22.,37.,56.,68.,109.,103.,77.,24.,35.,55.,64.,81.,104.,113.,92.,49.,64.,78.,87.,103.,121.,120.,101.,72.,92.,95.,98.,112.,100.,103.,99.);
const float QC[64] = float[64](17.,18.,24.,47.,99.,99.,99.,99.,18.,21.,26.,66.,99.,99.,99.,99.,24.,26.,56.,99.,99.,99.,99.,99.,47.,66.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.,99.);
void main() {
  ivec2 p = ivec2(pix()), base = p; int me = p[uAxis] & 7; base[uAxis] = p[uAxis] - me; vec2 s = vec2(0.);
  for (int i = 0; i < 8; i++) {
    ivec2 q = base; q[uAxis] += i; int k = uInverse == 1 ? i : me, n = uInverse == 1 ? me : i;
    s += texelFetch(uIn, q, 0).rg * (k == 0 ? .35355339 : .5) * cos(float((2 * n + 1) * k) * .19634954);
  }
  if (uQ > 0.) {
    int idx = (p.y & 7) * 8 + (p.x & 7); float t = uChroma > .5 ? QC[idx] : QY[idx];
    float q = max(floor(t * uQ + .5), 1.); s = floor(s / q + .5) * q;
  }
  o = vec4(s, 0., 1.);
}`;
const TORGB = COMMON + `
uniform sampler2D uIn, uCbcr;
void main() {
  vec2 p = pix(); float y = texelFetch(uIn, ivec2(p), 0).r + 128.; vec2 c = texture(uCbcr, p / uRes).rg;
  o = vec4(clamp(vec3(y + 1.402 * c.y, y - .344 * c.x - .714 * c.y, y + 1.772 * c.x) / 255., 0., 1.), 1.);
}`;
const UPSCALE = COMMON + `
uniform sampler2D uIn; uniform vec2 uInRes; uniform float uComb;
void main() {
  vec2 uv = pix() / uRes;
  if (uComb >= 0.) {                                 // สลับแถวเลื่อนซ้ายขวาแบบวิดีโออินเทอร์เลซ
    float row = floor(uv.y * uInRes.y); uv.y = (row + .5) / uInRes.y;
    uv.x = clamp(uv.x + (mod(row, 2.) - .5) * uComb / uInRes.x, 0., 1.);
  }
  o = vec4(texture(uIn, uv).rgb, 1.);
}`;
const VISION = COMMON + `
uniform float uGamma, uUnsharp, uSharp, uIntense; uniform vec3 uVig;
vec3 blur(vec2 p, float s) {
  vec3 c = vec3(0.); float w = 0.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    float k = exp(-float(i*i + j*j) * .5); c += k * at((p + vec2(i, j) * s) / uRes, s); w += k; }
  return c / w;
}
void main() {
  vec2 p = pix(); vec3 c = at(p / uRes, 1.), wide = blur(p, 2.4 * uUnit), tight = blur(p, .8 * uUnit);
  if (uSharp < 0.) c = mix(c, blur(p, 1.4 * uUnit), -uSharp); else c += (c - tight) * uSharp * 2.;
  if (uIntense > .5) c = mix(c, tight, .5);
  c += (c - wide) * uUnsharp * .3;
  c = pow(clamp(c, 0., 1.), vec3(1. / uGamma));
  float l = dot(c, LUMA);
  if (uIntense > .5) {
    l = l * .98 - .035 + .068 * (.35 + .65 * l) * noise(uNoise, p).r;
    c = mix(vec3(l), c - .03, .12) * vec3(.80, .97, .82) + vec3(0., .012, .004);
  } else c = mix(vec3(l), c, .22) * vec3(.95, 1.05, .87);
  vec2 d = (p / uRes - .5) * 1.41421356;
  float v = smoothstep(uVig.x - uVig.y, max(uVig.x + .15, .95), length(d));
  c *= 1. + uVig.z * (uVig.z > 0. ? v * v : v);
  o = vec4(clamp(c, 0., 1.), 1.);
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
// ค่าที่วัดจากตัวอย่าง: [ระยะห่างอุณหภูมิ (mired), ln ของแสง R, G, B, ส่วนชดเชย R-G, ส่วนชดเชย B-G]
const WB_TABLE = [[-202, 1.153, -.048, -2.33, -.483, .046], [0, 0, 0, 0, 0, 0], [54.5, -.446, -.128, .193, .04, -.3],
  [68.4, -.592, -.131, .411, .169, -.118], [132, -.77, .089, 1.139, .186, -.555], [203, -4.4, -.618, 1.144, .19, -.75]];
function wbGain(p) {
  const d = 1e6 / p.wb - 1e6 / p.scene, T = WB_TABLE; let i = 0;
  while (i < T.length - 2 && d > T[i + 1][0]) i++;
  const t = (d - T[i][0]) / (T[i + 1][0] - T[i][0]), ev = 2 ** p.ev;
  const at = c => T[i][c] + (T[i + 1][c] - T[i][c]) * Math.max(-1, Math.min(2, t));
  return { gain: [.7, -1.05, .55].map((k, c) => Math.exp(Math.max(-5, Math.min(1.7, at(c + 1))) + k * p.tint) * ev), cross: [at(4) * ev, at(5) * ev] };
}
// ==================== วันที่ ====================
// ตัวอักษรเส้นบนช่องกว้าง 4 สูง 8 (จุดต่อจุด) วาดเองจึงหน้าตาเหมือนกันทุกเครื่อง
const GLYPH = {
  0: ['r'], 1: [[.6, 1.6, 2.4, 0, 2.4, 8]], 2: [[0, 1.8, 0, 1.2, 1.2, 0, 2.8, 0, 4, 1.2, 4, 2.4, 0, 8, 4, 8]],
  3: [[0, 1.2, 1.2, 0, 2.8, 0, 4, 1.2, 4, 2.7, 2.8, 3.9, 1.6, 3.9], [2.8, 3.9, 4, 5.1, 4, 6.8, 2.8, 8, 1.2, 8, 0, 6.8]],
  4: [[2.6, 0, 0, 5.8, 4, 5.8], [3.1, 3.6, 3.1, 8]], 5: [[3.8, 0, .3, 0, .1, 3.7, 1.2, 3.2, 2.8, 3.2, 4, 4.4, 4, 6.8, 2.8, 8, 1.2, 8, 0, 6.8]],
  6: [[2.9, 0, .5, 3.8, 0, 5.2, 0, 6.8, 1.2, 8, 2.8, 8, 4, 6.8, 4, 4.9, 2.8, 3.7, 1.2, 3.7, .3, 4.5]], 7: [[0, 0, 4, 0, 1.4, 8]],
  8: [[1.2, 3.8, .1, 2.7, .1, 1.2, 1.2, 0, 2.8, 0, 3.9, 1.2, 3.9, 2.7, 2.8, 3.8, 1.2, 3.8, 0, 5, 0, 6.8, 1.2, 8, 2.8, 8, 4, 6.8, 4, 5, 2.8, 3.8]],
  9: [[1.1, 8, 3.5, 4.2, 4, 2.8, 4, 1.2, 2.8, 0, 1.2, 0, 0, 1.2, 0, 3.1, 1.2, 4.3, 2.8, 4.3, 3.7, 3.5]],
  '/': [[.6, 8, 3.4, 0]], '-': [[.8, 4, 3.2, 4]], ':': [[2, 2.2, 2, 2.3], [2, 5.8, 2, 5.9]], '.': [[2, 7.9, 2, 8]], "'": [[2, 0, 1.7, 1.6]], ' ': [],
  A: [[0, 8, 0, 2.4, 2, 0, 4, 2.4, 4, 8], [0, 5, 4, 5]], P: [[0, 8, 0, 0, 2.8, 0, 4, 1.2, 4, 3, 2.8, 4.2, 0, 4.2]], M: [[0, 8, 0, 0, 2, 3.4, 4, 0, 4, 8]],
};
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const BAR = { a: [.5, 0, 3.5, 0], b: [4, .5, 4, 3.5], c: [4, 4.5, 4, 7.5], d: [.5, 8, 3.5, 8], e: [0, 4.5, 0, 7.5], f: [0, .5, 0, 3.5], g: [.5, 4, 3.5, 4] };
const STAMPS = {                                     // สี, สีขอบ, สีเรืองแสง, ความหนาเส้น, ตัวเลขแบบ 7 ขีด
  amber: ['#eda52f', '#2a1a04', '', 1.05], classic: ['#ff5a1f', '', '#ff3000', .95, true], white: ['#ffffff', '#111111', '', 1.05],
  camcorder: ['#f4f6ff', '#1b1d26', '', 1.35], lime: ['#b6ff3c', '', '#4dc800', .95, true], stacked: ['#eda52f', '#2a1a04', '', 1.05],
};
function stampLines(p) {
  const [y, m, d] = (p.date || '2008-10-12').split('-'), n2 = v => String(v).padStart(2, '0'), time = `${n2(p.hour)}:${n2(p.minute)}`;
  const year = p.short ? y.slice(-2) : y;
  if (p.style === 'classic' || p.style === 'lime') return [`'${y.slice(-2)} ${+m} ${+d}` + (p.short ? '' : `  ${time}`)];
  if (p.style === 'camcorder') return p.short ? [`${n2(m)}.${n2(d)}.${year}`] : [`${p.hour < 12 ? 'AM' : 'PM'} ${p.hour % 12 || 12}:${n2(p.minute)}`, `${n2(m)}.${n2(d)}.${year}`];
  if (p.style === 'stacked') return p.short ? [`${m}/${d}`, year] : [`${m}/${d}/${year}`, time];
  return [`${m}/${d}/${year}` + (p.short ? '' : ` ${time}`)];
}
function drawStamp(p, px) {
  const [color, edge, glow, weight, seg] = STAMPS[p.style] || STAMPS.amber, lines = stampLines(p);
  const u = Math.max(.12, 3.2 * p.stampSize / 8 * px), adv = seg ? 6.2 : 5.1, lh = 11.5, pad = Math.ceil(u * (glow ? 4 : 1.6)) + 1;
  const cols = Math.max(...lines.map(l => l.length)), W = Math.ceil((cols * adv - adv + 4 + (seg ? .8 : 0)) * u) + 2 * pad, H = Math.ceil(((lines.length - 1) * lh + 8) * u) + 2 * pad;
  const c = document.createElement('canvas'); c.width = p.turn ? H : W; c.height = p.turn ? W : H; c.pad = pad;
  const g = c.getContext('2d'); if (p.turn) { g.translate(H, 0); g.rotate(Math.PI / 2); }
  g.translate(pad, pad); g.scale(u, u); g.lineCap = seg ? 'butt' : 'round'; g.lineJoin = 'round';
  const path = new Path2D();
  lines.forEach((l, row) => [...l].forEach((ch, i) => {
    const x = (cols - l.length + i) * adv, y = row * lh, slant = seg ? .8 : 0;
    const strokes = seg && SEG[ch] ? [...SEG[ch]].map(k => BAR[k]) : seg && ch === ':' ? [[2, 2, 2, 3], [2, 5.2, 2, 6.2]] : GLYPH[ch] || [];
    for (const s of strokes) {
      if (s === 'r') { path.moveTo(x, y + 1.6); path.arc(x + 1.6, y + 1.6, 1.6, Math.PI, 1.5 * Math.PI); path.arc(x + 2.4, y + 1.6, 1.6, 1.5 * Math.PI, 0); path.arc(x + 2.4, y + 6.4, 1.6, 0, .5 * Math.PI); path.arc(x + 1.6, y + 6.4, 1.6, .5 * Math.PI, Math.PI); path.closePath(); continue; }
      for (let k = 0; k < s.length; k += 2) path[k ? 'lineTo' : 'moveTo'](x + s[k] + slant * (1 - s[k + 1] / 8), y + s[k + 1]);
    }
  }));
  if (edge) { g.strokeStyle = edge; g.lineWidth = weight + 1.1; g.stroke(path); }
  if (glow) { g.shadowColor = glow; g.shadowBlur = 2.6 * u; }
  g.strokeStyle = color; g.lineWidth = weight; g.stroke(path); if (glow) g.stroke(path);
  return c;
}
// ==================== Lightburst ====================
// core [รัศมีเทียบ Light Size, ความคมขอบ, การบิดของลาย, ลายคูณแสงฟุ้ง], rad/col ต่อช่องสี, haze สี+ระยะจาง
// tex [ความถี่, ตามรัศมี, ความคม, ความแรง], ghosts [ตามแกน, ตั้งฉาก, รัศมี, ความนุ่ม (>1 = วงแหวน), สี]
const BURSTS = {
  ruby_sun: { core: [1.75, 2.3, 0, 0], rad: [1.08, .97, .99], col: [3, 3, 3], haze: [.42, .2, .27], hlen: [.42, .3, .34], scene: .95, disp: .06,
    tex: [11, .5, 5, .5], tcol: [1.1, .8, .95], tlen: .3, ring: [.5, .34, .06], rayCol: [1, .85, .95],
    rays: r => fan(r, 22, 0, Math.PI, .012, .34, .85),
    ghosts: [[-.2925, -.373, .093, .2, [.5, .045, .045]], [-.55, .685, .096, .25, [.5, .05, .13]], [.591, -.214, .046, .55, [1.1, .75, .9]], [.8, -.153, .026, .5, [1.4, 1.5, 1.7]],
      [.052, -.15, .024, .5, [.04, .13, .09]], [.85, -.19, .2, .5, [.03, .05, .13]], [.85, -.19, .27, 2, [.03, .1, .035]]] },
  rose_wash: { core: [1.85, 2.3, 0, 0], rad: [1.17, 1.02, .84], col: [3, 3, 3], haze: [.98, .72, .46], hlen: [.34, .3, .25], scene: 1, disp: .05,
    tex: [5, .5, 3, .25], tcol: [1, .8, .5], tlen: .3, rayCol: [1, .85, .6], rays: r => fan(r, 8, 0, Math.PI, .05, .3, .3),
    ghosts: [[-.03, -.571, .165, .14, [.4, .1, .14]], [.829, 0, .027, .7, [.35, 1.3, 1.1]], [1.04, -.02, .035, .6, [.1, .28, .13]], [-.02, .08, .08, .8, [-.02, .05, .07]], [1.51, .09, .3, .5, [.05, .015, .1]], [.45, -.3, .3, .6, [.03, .01, .06]]] },
  pink_flare: { core: [1.5, 9, .3, 1], rad: [1, .94, 1], col: [3, 3, 3], haze: [.74, .15, .6], hlen: [.5, .5, .34], scene: 1, disp: .045,
    tex: [13, 6, 1.8, .7], tcol: [1, 1, 1], tlen: .3, rayCol: [1, .3, .9], rays: () => [],
    ghosts: [[.5, .3, .22, .6, [.07, .02, .015]], [1.2, -.3, .3, .5, [.05, .03, .0]], [.2, -.6, .16, .5, [.035, .0, .05]]] },
  golden_alley: { core: [1.95, 1.8, 0, 0], rad: [1.08, .93, .78], col: [2.4, 2.4, 2.6], haze: [.75, .33, .1], hlen: [.085, .08, .07], scene: .92, disp: .1,
    tex: [8, .4, 5, .45], tcol: [.9, .55, .25], tlen: .1, rayCol: [1, .6, .33], rays: r => fan(r, 17, 0, Math.PI, .03, .12, .75),
    ghosts: [[1.134, -.006, .011, .6, [.5, .45, .1]], [0, .02, .17, .4, [.045, .018, .002]], [-.32, .1, .1, .5, [.04, .017, .002]], [.12, -.25, .12, .4, [.035, .01, .0]]] },
  winter_sun: { core: [1.95, 2.6, 0, 0], rad: [1, 1.03, .97], col: [3, 3, 3], haze: [.42, .55, .42], hlen: [.11, .115, .115], scene: 1, disp: .12,
    tex: [0, 0, 1, 0], tcol: [0, 0, 0], tlen: .1, rayCol: [1, .78, .62], rays: (r, rot) => [0, 70, 180, 250].map(a => [rot + a * Math.PI / 180, .05, .3, .62]),
    ghosts: [[1.34, -.247, .1, .8, [.12, .24, .75]], [1.439, -.13, .11, .7, [.4, .12, .75]], [.6, -.1, .3, .7, [0, .008, .022]], [.25, .5, .3, .7, [.03, 0, .035]]] },
  opal_fan: { core: [1.4, 1.9, 0, 0], rad: [1.1, .95, .8], col: [2.6, 2.6, 2.8], haze: [.3, .1, .09], hlen: [.32, .19, .28], scene: .97, disp: .028,
    tex: [10, .4, 5, .45], tcol: [1, .7, .4], tlen: .14, ring: [.44, .18, .09], rayCol: [1, .8, .8],
    rays: (r, rot) => [...fan(r, 11, rot + .25, 1, .0065, .62, .8), ...fan(r, 9, rot + Math.PI, 1.6, .009, .16, .5)],
    ghosts: [[.618, -.026, .034, .7, [.04, .09, .01]]] },
  violet_sunburst: { core: [1.3, 3, 0, 0], rad: [1.02, .92, 1.04], col: [3, 3, 3], haze: [.17, .012, .17], hlen: [.27, .2, .26], scene: .97, disp: .03,
    tex: [0, 0, 1, 0], tcol: [0, 0, 0], tlen: .1, rayCol: [1, .36, .97],
    rays: (r, rot) => [...fan(r, 27, rot + Math.PI / 2, .75, .011, .5, 1.75, 1), ...fan(r, 12, rot - Math.PI / 2, 1.9, .006, .32, .42)],
    ghosts: [[-.453, 0, .007, .5, [.12, .28, .5]], [-.321, 0, .01, .5, [.18, .5, .06]]] },
};
// กระจายเส้นแสงรอบทิศ center ± half; focus = ให้เส้นกลางพัดยาวและแรงกว่า
function fan(r, n, center, half, width, len, power, focus = 0) {
  return Array.from({ length: n }, (_, i) => {
    const t = (i + .15 + .7 * r()) / n * 2 - 1, k = focus ? Math.exp(-2.2 * t * t) : 1;
    return [center + t * half, width * (.5 + r()), len * (.45 + 1.1 * r()) * (.4 + .6 * k), power * (.25 + 1.1 * r() ** 1.6) * k];
  });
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
    this.programs = {}; this.noises = {}; this.targets = {}; this.stampKey = this.stampTex = null;
    gl.bindVertexArray(gl.createVertexArray());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.src = this.texture(gl.MIRRORED_REPEAT, gl.LINEAR_MIPMAP_LINEAR);
    this.lut = this.texture(gl.CLAMP_TO_EDGE, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 256, 1, 0, gl.RED, gl.FLOAT, screenLut());
    this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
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
  target(name, w, h, count = 1, mip = false, fmt = this.gl.RGBA8) {
    const gl = this.gl; let t = this.targets[name];
    if (t && t.w === w && t.h === h) return t;
    if (t) { t.tex.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(t.fbo); }
    t = this.targets[name] = { w, h, tex: [], fbo: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    for (let i = 0; i < count; i++) {
      const x = this.texture(gl.CLAMP_TO_EDGE, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); t.tex.push(x);
      gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, fmt, w, h);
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
    const w = target ? target.w : this.outW, h = target ? target.h : this.outH, b = target ? 0 : this.border;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(b, b, w, h); gl.useProgram(pr);
    let unit = 0;
    const all = { uSrc: this.src, uLut: this.lut, uRes: [w, h], uOff: [b, b], uFlip: target ? 0 : 1, uUnit: Math.max(w, h) / 1080,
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
  // border: { px, color } กรอบต่อออกไปด้านนอก ภาพ w x h ไม่ถูกย่อหรือทับ
  render(filter, p, w, h, frame = 0, border = null) {
    const gl = this.gl, b = this.border = border ? border.px : 0;
    this.outW = w; this.outH = h;
    if (this.canvas.width !== w + 2 * b) this.canvas.width = w + 2 * b;
    if (this.canvas.height !== h + 2 * b) this.canvas.height = h + 2 * b;
    if (b) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(...rgb(border.color), 1); gl.clear(gl.COLOR_BUFFER_BIT); if (border.shadow) this.shade(border, w, h); }
    const r = rand(frame * 7919); this.grainOff = frame ? [Math.floor(r() * 512) / 512, Math.floor(r() * 512) / 512] : [0, 0];
    if (!filter) return this.draw('copy', COPY, null, {});
    this[filter.group](filter, p, w, h);
  }
  // เงาตกไปทางขวาล่าง กรอบบางกว่าที่เงาต้องใช้ เงาจะหดตามให้พอดี
  shade({ px, color, shadow }, w, h) {
    const k = Math.min(Math.min(w, h), px / .052), x = k * .02, y = k * .0255;
    this.border = 0; this.outW = w + 2 * px; this.outH = h + 2 * px;
    this.draw('shade', SHADE, null, { uBox: [px + x, px + y, px + w + x, px + h + y], uFuzz: k * .024, uDark: shadow, uBack: rgb(color) });
    this.border = px; this.outW = w; this.outH = h;
  }
  roadkill(f, p, w, h) {
    const t = this.small('low', p.size, w, h);
    this.draw('road', ROAD, t, { uUnit: 1, uSoft: p.soft, uSharp: p.sharp, uCon: p.contrast, uSat: p.sat, uTint: p.tint });
    this.upscale(this.half ? this.jpeg(t, p.jpeg) : t);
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
      uMode: f.mode, uExp: p.exposure, uCon: p.contrast, uScale: 1 });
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
  // เรนเดอร์ภาพเล็ก (ด้านสั้น = size) แล้วบีบ JPEG ถ้ากำหนด quality
  small(name, size, w, h) {
    const k = size / Math.min(w, h), r16 = v => Math.max(16, Math.round(v * k / 16) * 16);
    return this.target(name, r16(w), r16(h));
  }
  low(size, w, h, uniforms, quality) {
    const t = this.small('low', size, w, h);
    this.draw('low', LOW, t, { uUnit: 1, uNoise: this.noise([[.3, .3]], 5), ...uniforms });
    return quality && this.half ? this.jpeg(t, quality) : t;
  }
  jpeg(from, quality, fullColor = false) {
    const gl = this.gl, q = (quality < 50 ? 5000 / quality : 200 - 2 * quality) / 100, plane = {};
    for (const [name, chroma] of [['Y', 0], ['C', 1]]) {
      const half = chroma && !fullColor ? 1 : 0, w = from.w >> half, h = from.h >> half;
      const pair = [0, 1].map(i => this.target('dct' + name + i, w, h, 1, false, gl.RGBA16F));
      this.draw('toycc', TOYCC, pair[0], { uIn: from.tex[0], uChroma: chroma, uHalf: half });
      [[0, 0, 0], [1, 0, Math.max(q, .001)], [1, 1, 0], [0, 1, 0]].forEach(([axis, inv, uQ], i) =>
        this.draw('dct', DCT, pair[(i + 1) & 1], { uIn: pair[i & 1].tex[0], uAxis: axis, uInverse: inv, uQ, uChroma: chroma }));
      plane[name] = pair[0].tex[0];
    }
    const out = this.target('jpeg', from.w, from.h);
    this.draw('torgb', TORGB, out, { uIn: plane.Y, uCbcr: plane.C });
    return out;
  }
  upscale(t, comb = -1) { this.draw('upscale', UPSCALE, null, { uIn: t.tex[0], uInRes: [t.w, t.h], uComb: comb }); }
  // แสงฟุ้งจากส่วนสว่าง: blur เป็นพิกเซลของภาพเล็กที่ด้านสั้น = size
  bloom(name, w, h, size, power, blur) {
    const gl = this.gl, k = Math.min(1, 200 / Math.min(w, h)), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k));
    const [a, b] = [0, 1].map(i => this.target(name + i, W, H, 1, false, this.half ? gl.RGBA16F : gl.RGBA8));
    const sigma = Math.max(.3, blur * .6 * Math.min(W, H) / size);
    this.draw('bright', BRIGHT, a, { uPow: power });
    this.draw('gauss', GAUSS, b, { uIn: a.tex[0], uDir: [1, 0], uSigma: sigma });
    this.draw('gauss', GAUSS, a, { uIn: b.tex[0], uDir: [0, 1], uSigma: sigma });
    return a.tex[0];
  }
  grade(mode, p, w, h, uniforms) {
    let t = this.small('low', p.size, w, h);
    this.draw('grade', GRADE, t, { uUnit: 1, uNoise: this.noise([[.3, .3]], 5), uB1: this.src, uB2: this.src, uMode: mode, uSharp: p.sharp,
      uGamma: 1, uCon: p.contrast, uPivot: p.pivot, uSat: 1, uVigA: p.vignette ?? 0, uBloom: 0, uComp: 0, uNoiseA: p.noise ?? 0, uNoiseSat: 0, uTint: [1, 1, 1], ...uniforms });
    if (p.up2) {                                     // ขยาย 2 เท่าก่อนบีบ JPEG บล็อกจึงเล็กลงครึ่งหนึ่ง
      const big = this.target('low2', t.w * 2, t.h * 2);
      this.draw('upscale', UPSCALE, big, { uIn: t.tex[0], uInRes: [t.w, t.h], uComb: -1 }); t = big;
    }
    this.upscale(p.jpeg && this.half ? this.jpeg(t, p.jpeg) : t);
  }
  inverted(f, p, w, h) { this.grade(0, p, w, h, { uGamma: p.gamma, uSat: 1 + p.sat }); }
  desolate(f, p, w, h) {
    this.grade(1, p, w, h, { uSat: 1 + p.desat, uBloom: p.bloom2, uNoiseSat: .3,
      uB1: this.bloom('ba', w, h, p.size, p.bloomGamma, p.bloomBlur), uB2: this.bloom('bb', w, h, p.size, p.reflect, p.bloom2Blur) });
  }
  cult(f, p, w, h) {
    this.grade(2, p, w, h, { uSat: 1 - p.desat, uTint: rgb(p.tint), uBloom: p.bloom, uComp: p.comp, uNoiseSat: 1,
      uB1: this.bloom('ba', w, h, p.size, p.bloomGamma, p.bloomBlur) });
  }
  godie(f, p, w, h) {
    this.grade(3, p, w, h, { uGamma: p.gamma, uSat: 1 + p.sat, uBloom: p.bloom, uComp: p.tonemap, uNoiseSat: p.noiseSat,
      uB1: this.bloom('ba', w, h, p.size, p.bloomGamma, p.bloomBlur) });
  }
  chaos(f, p, w, h) {
    const t = this.small('low', p.size, w, h);
    this.draw('chaos', CHAOS, t, { uUnit: 1, uClarity: p.clarity, uUnsharp: p.unsharp, uRadius: p.radius, uSharp: p.sharp, uCon: p.contrast, uPivot: p.pivot, uSat: p.sat });
    this.upscale(this.half ? this.jpeg(t, p.jpeg, true) : t);
  }
  wbshift(f, p, w, h) {
    const st = p.stamp ? this.stamp(p, w, h) : null, g = wbGain(p);
    this.draw('wbs', WBS, null, { uGain: g.gain, uCross: g.cross, uMixA: p.mix, uStamp: st ? st.tex : this.src, uRect: st ? st.rect : [0, 0, 0, 0] });
  }
  stamp(p, w, h) {                                   // วาดวันที่ครั้งเดียวแล้วเก็บไว้ จนกว่าค่าหรือขนาดจะเปลี่ยน
    const key = [p.date, p.style, p.turn, p.short, p.hour, p.minute, p.stampSize, w, h].join();
    if (this.stampKey === key) return this.stampData;
    const gl = this.gl, c = drawStamp(p, Math.max(w, h) / 1080), px = Math.max(w, h) / 1080;
    if (!this.stampTex) this.stampTex = this.texture(gl.CLAMP_TO_EDGE, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.stampTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const k = Math.min(1, w * .94 / c.width, h * .94 / c.height), W = c.width * k, H = c.height * k;
    const mx = Math.min(w * .065, 70 * px), my = Math.min(h * .124, 100 * px), pad = c.pad * k;
    // แนวนอน: มุมขวาล่าง, หมุน: ขอบขวา อ่านจากบนลงล่าง
    const x = Math.round(Math.max(0, w - mx - W + pad)), y = Math.round(Math.max(0, p.turn ? h - mx - H + pad : h - my - H + pad));
    this.stampKey = key;
    return this.stampData = { tex: this.stampTex, rect: [x, y, W, H] };
  }
  lightburst(f, p, w, h) {
    const gl = this.gl, b = BURSTS[f.id], base = defaultsOf(f), k = Math.min(1, 1000 / Math.max(w, h)), clean = p.variation === base.variation;
    const t = this.target('burst', Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), 1, false, this.half ? gl.RGBA16F : gl.RGBA8);
    const ratio = key => p[key] / base[key], I = ratio('intensity'), ray = ratio('ray') * I, haze = ratio('haze') * I, gh = ratio('ghost') * I;
    const rot = p.rot * Math.PI / 180, r = rand(p.variation * 31 + 7), long = ratio('length'), pink = f.id === 'pink_flare';
    const rays = b.rays(r, f.id === 'opal_fan' || f.id === 'winter_sun' || f.id === 'violet_sunburst' ? rot : 0);
    const spin = f.id === 'ruby_sun' || f.id === 'golden_alley' || f.id === 'rose_wash' ? rot : 0;
    const R = new Float32Array(160), G = new Float32Array(32), C = new Float32Array(24), short = Math.min(t.w, t.h), x = (a, m) => a.map(v => v * m);
    rays.slice(0, 40).forEach(([a, wd, ln, pw], i) => R.set([a + spin, wd, ln * long, pw * ray], i * 4));
    b.ghosts.forEach(([a, q, rad, soft, col], i) => {
      const j = clean ? [0, 0, 1] : [(r() - .5) * .9, (r() - .5) * .9, .6 + .9 * r()];       // Variation อื่นสุ่มเงาสะท้อนใหม่
      G.set([a + j[0], q + j[1], rad * j[2], soft], i * 4); C.set(x(col, gh), i * 3);
    });
    const ring = b.ring || [0, 0, 0], ringK = f.id === 'opal_fan' ? gh : haze, sz = p.size, cw = Math.min(1, I * 2);
    this.draw('burst', BURST, t, { uShort: short, uSun: [(.5 + p.x / 2) * t.w / short, (.5 + p.y / 2) * t.h / short], uSeed: p.variation,
      uCore: [b.core[0] * sz * (.6 + .4 * Math.sqrt(I)), b.core[1], b.core[2], b.core[3]], uCoreRad: b.rad, uCoreCol: x(b.col, cw),
      uHazeCol: x(b.haze, haze), uHazeLen: b.hlen, uTex: [pink ? b.tex[0] / long : b.tex[0], b.tex[1], b.tex[2], pink ? Math.min(1, b.tex[3] * ratio('ray')) : b.tex[3] * ray],
      uTexCol: b.tcol, uRing: [ring[0], ring[1], ring[2] * ringK, b.tlen * long], uRay: R, uRayCol: b.rayCol, uGh: G, uGhCol: C, uDisp: b.disp });
    this.draw('burstmix', BURSTMIX, null, { uNoise: this.noise([[.35, .35]], 1), uIn: t.tex[0], uSceneK: b.scene * 2 ** (p.capture + p.scene), uLightK: 2 ** (p.capture - base.capture) });
  }
  pixie(f, p, w, h) { this.upscale(this.low(p.size, w, h, { uMode: 0, uSharp: p.sharp, uAmt: [p.noise, 0, 0] }, p.jpeg)); }
  night(f, p, w, h) {
    this.upscale(this.low(420, w, h, { uMode: 1, uReflect: p.reflect, uBlue: p.blue, uSatur: 1 + p.desat,
      uAmt: [p.lightNoise * .0008, (p.chromaNoise - 1) * .0016, p.hueNoise * Math.PI / 180] }, p.jpeg));
  }
  interlaced(f, p, w, h) { this.upscale(this.low(p.size, w, h, { uMode: 2, uSharp: p.sharp, uGrade: p.grade }), p.comb * 26); }
  vision(f, p) {
    this.draw('vision', VISION, null, { uNoise: this.noise([[.8, .8]], 6), uIntense: f.mode, uGamma: p.gamma, uUnsharp: p.unsharp, uSharp: p.sharp,
      uVig: [p.vigSize, p.vigSoft, p.vignette] });
  }
}
