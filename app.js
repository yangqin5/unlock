import { Engine, FILTERS, GROUPS, PAPERS, defaultsOf } from './filters.js?v=6';

const $ = id => document.getElementById(id);
const view = $('view'), video = $('video'), stage = $('stage');
const MAX_PHOTO = 4096, MAX_AREA = 16e6, MAX_VIDEO = 1920;   // ขนาดไฟล์ที่บันทึกได้สูงสุด

let engine, media = null;          // media = { kind, el, w, h, file }
let filter = FILTERS[0], comparing = false, dirty = false, exporting = false;
const FRAME = { on: false, style: 'plain', color: '#ffffff', size: 5, matSize: 8.5, matColor: '#ffffff', shadow: 0.25 };     // กรอบ: ค่ากลาง ใช้กับทุกฟิลเตอร์
let tab = 'filter', syncRows = () => {};
const settings = load(), frame = settings.frame;

function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('print-room') || '{}'); } catch { /* ไม่มีที่เก็บก็ใช้ค่าเริ่มต้น */ }
  return { ...Object.fromEntries(FILTERS.map(f => [f.id, { ...defaultsOf(f), ...saved[f.id] }])), frame: { ...FRAME, ...saved.frame } };
}
let saveTimer;
function remember() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem('print-room', JSON.stringify(settings)); } catch { /* ข้าม */ } }, 400);
}
let msgTimer;
function say(text, ms = 4000) { $('msg').textContent = text; $('msg').hidden = false; clearTimeout(msgTimer); msgTimer = setTimeout(() => { $('msg').hidden = true; }, ms); }

// ==================== แสดงผล ====================
function fit(w, h, long, area = Infinity) {
  const k = Math.min(1, long / Math.max(w, h), Math.sqrt(area / (w * h)));
  return [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))];
}
// ความหนากรอบเป็นพิกเซล คิดจากด้านสั้นของภาพ
const shaded = () => frame.style === 'shadow';
const framePx = (w, h) => (frame.on ? Math.max(1, Math.round(Math.min(w, h) * (shaded() ? frame.matSize : frame.size) / 100)) : 0);
const border = (w, h) => (frame.on ? { px: framePx(w, h), color: shaded() ? frame.matColor : frame.color, shadow: shaded() ? frame.shadow : 0 } : null);
// ขนาดพรีวิว = จำนวนพิกเซลจริงบนจอ เม็ดสกรีนจึงคมและไม่เกิดลายคลื่น
function previewSize() {
  const box = stage.getBoundingClientRect(), b2 = 2 * framePx(media.w, media.h);
  const k = Math.min((box.width - 20) / (media.w + b2), (box.height - 8) / (media.h + b2));
  const cw = Math.max(1, media.w * k), ch = Math.max(1, media.h * k), dpr = Math.min(3, window.devicePixelRatio || 1);
  const cap = media.kind === 'video' ? 1280 : 1800, r = Math.min(dpr, cap / Math.max(cw, ch));
  const w = Math.max(2, Math.round(cw * r)), h = Math.max(2, Math.round(ch * r)), b = framePx(w, h);
  view.style.width = (w + 2 * b) / r + 'px'; view.style.height = (h + 2 * b) / r + 'px';
  return [w, h];
}
const grainFrame = t => 1 + Math.floor(t * 12);     // เกรนในวิดีโอขยับ 12 ครั้งต่อวินาที
function draw() {
  dirty = false;
  if (!media || exporting || !engine || engine.gl.isContextLost()) return;
  if (media.kind === 'video') { if (video.readyState < 2) return; engine.setSource(video, media.w, media.h); }
  const [w, h] = previewSize();
  placeSun(w, h);
  engine.render(comparing ? null : filter, settings[filter.id], w, h, media.kind === 'video' ? grainFrame(video.currentTime) : 0, border(w, h));
}
function refresh() { if (!dirty) { dirty = true; requestAnimationFrame(draw); } }
function loop() {
  if (!media || media.kind !== 'video' || video.paused || exporting) return;
  draw(); tick();
  if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(loop); else requestAnimationFrame(loop);
}
new ResizeObserver(refresh).observe(stage);

async function thumbs() {
  const mine = media, still = document.createElement('canvas');
  const [w, h] = fit(media.w, media.h, 1080);
  still.width = w; still.height = h; still.getContext('2d').drawImage(media.el, 0, 0, w, h);
  for (const f of FILTERS) {
    await new Promise(r => setTimeout(r, 30));
    if (media !== mine || exporting) return;
    const c = document.querySelector(`[data-thumb="${f.id}"]`); if (!c) continue;
    engine.setSource(still, w, h);
    const [tw, th] = fit(w, h, 540); engine.render(f, settings[f.id], tw, th);
    const g = c.getContext('2d'), k = Math.max(c.width / tw, c.height / th);
    g.drawImage(view, (c.width - tw * k) / 2, (c.height - th * k) / 2, tw * k, th * k);
    if (media.kind === 'image') engine.setSource(media.el, media.w, media.h);
    draw();                                          // วาดภาพหลักกลับทันที จอจึงไม่กะพริบ
  }
}

// ==================== เปิดไฟล์ ====================
async function openFile(file) {
  if (!file || exporting || !engine) return;
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('video') || /\.(mp4|mov|m4v|webm)$/i.test(file.name)) {
      await new Promise((ok, no) => {
        video.onloadeddata = ok; video.onerror = no; video.src = url; video.load();
        setTimeout(() => no(new Error('timeout')), 20000);
      });
      media = { kind: 'video', el: video, w: video.videoWidth, h: video.videoHeight, file, url };
      if (!media.w) throw new Error('no video');
      video.muted = true; soundLabel();
    } else {
      const img = new Image(); img.src = url; await img.decode();
      const [w, h] = fit(img.naturalWidth, img.naturalHeight, Math.min(MAX_PHOTO, engine.maxSize), MAX_AREA);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
      video.pause(); video.removeAttribute('src'); video.load();
      media = { kind: 'image', el: c, w, h, file }; engine.setSource(c, w, h); URL.revokeObjectURL(url);
    }
  } catch (e) {
    console.error(e); URL.revokeObjectURL(url);
    return say('เปิดไฟล์นี้ไม่ได้ ลองไฟล์ JPG, PNG, MP4 หรือ MOV', 6000);
  }
  $('empty').hidden = true; view.hidden = false; $('save').disabled = false; $('player').hidden = media.kind !== 'video';
  await new Promise(r => requestAnimationFrame(r));
  draw(); thumbs();
  if (media.kind === 'video') video.play().then(loop).catch(() => {});
}
$('open').onclick = $('open2').onclick = () => $('file').click();
$('file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files][0]; if (f) openFile(f); });

// ==================== เล่นวิดีโอ ====================
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function tick() {
  if (!seeking) { $('seek').value = video.currentTime / (video.duration || 1); track($('seek')); }
  $('time').textContent = clock(video.currentTime);
}
let seeking = false;
video.onplay = () => { $('play').classList.add('on'); $('play').ariaLabel = 'หยุด'; };
video.onpause = () => { $('play').classList.remove('on'); $('play').ariaLabel = 'เล่น'; };
video.onseeked = () => { tick(); refresh(); };
$('play').onclick = () => { if (video.paused) video.play().then(loop).catch(() => {}); else video.pause(); };
$('seek').oninput = e => { seeking = true; track(e.target); video.currentTime = e.target.value * (video.duration || 0); };
$('seek').onchange = () => { seeking = false; };
function soundLabel() { $('sound').textContent = video.muted ? 'เปิดเสียง' : 'ปิดเสียง'; $('sound').ariaPressed = !video.muted; }
$('sound').onclick = () => { video.muted = !video.muted; soundLabel(); };

// ==================== แผงควบคุม ====================
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
function track(r) { r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); }
for (const [id, name] of GROUPS) {
  const b = el('button', { textContent: name, onclick: () => pick(filter.group === id ? filter : FILTERS.find(f => f.group === id)) }); b.dataset.group = id; $('groups').append(b);
}
$('frameTab').onclick = () => { tab = 'frame'; marks(); $('params').scrollTop = 0; build(); refresh(); };
for (const f of FILTERS) {
  const c = el('canvas', { width: 218, height: 160 }); c.dataset.thumb = f.id;
  const b = el('button', { onclick: () => pick(f) }, c, f.name); b.dataset.id = f.id; $('strip').append(b);
}
function marks() {
  const f = filter, inFrame = tab === 'frame', group = GROUPS.find(g => g[0] === f.group)[1];
  $('fname').textContent = inFrame ? 'กรอบ' : f.name === 'Default' ? group : f.name;
  $('frameTab').ariaPressed = inFrame;
  for (const b of $('groups').children) b.ariaPressed = !inFrame && b.dataset.group === f.group;
  for (const b of $('strip').children) { b.hidden = FILTERS.find(x => x.id === b.dataset.id).group !== f.group; b.ariaPressed = b.dataset.id === f.id; }
}
function pick(f) {
  filter = f; tab = 'filter'; marks(); $('params').scrollTop = 0; build(); refresh();
  $('groups').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
const FRAME_PARAMS = [
  { type: 'bool', key: 'on', label: 'ใส่กรอบ (ใช้กับทุกฟิลเตอร์)', def: false },
  { type: 'choice', key: 'style', label: 'แบบกรอบ', def: FRAME.style, options: ['plain', 'shadow'], names: { plain: 'เรียบ', shadow: 'ขาวมีเงา' }, when: p => p.on },
  ...[['size', 'color', 'plain'], ['matSize', 'matColor', 'shadow']].flatMap(([size, color, style]) => [
    { type: 'range', key: size, label: 'ความหนา (%)', def: FRAME[size], min: 0.5, max: 25, step: 0.5, when: p => p.on && p.style === style },
    { type: 'swatch', key: color, label: 'สีกรอบ', when: p => p.on && p.style === style,
      options: ['#ffffff', '#f2f2e6', '#111111', '#8d8f8c', '#db87a8', '#c81e2c', '#db7823', '#ddd31e', '#95cb99', '#1ea5d8', '#3c408e', '#aa92d2'] }]),
  { type: 'range', key: 'shadow', label: 'ความเข้มเงา', def: FRAME.shadow, min: 0, max: 1, step: 0.05, when: p => p.on && p.style === 'shadow' },
];
/* สไลเดอร์ที่ขยับได้เฉพาะตอนจับปุ่มกลมแล้วลากแนวนอน
   แตะหรือปัดโดนเส้นไม่มีผล และปัดขึ้นลงบนปุ่มกลมยังเลื่อนหน้าได้ (touch-action: pan-y) */
function slider(d, get, set) {
  const knob = el('div', { className: 'knob', tabIndex: 0, role: 'slider' }), line = el('div', { className: 'line' }), box = el('div', { className: 'slider' }, line, knob);
  knob.setAttribute('aria-label', d.label); knob.setAttribute('aria-valuemin', d.min); knob.setAttribute('aria-valuemax', d.max);
  const snap = v => +Math.min(d.max, Math.max(d.min, Math.round((v - d.min) / d.step) * d.step + d.min)).toFixed(4);
  let grab = null;
  knob.onpointerdown = e => { if (e.button) return; grab = { x: e.clientX, v: get(), live: false, slop: e.pointerType === 'mouse' ? 0 : 6 }; knob.setPointerCapture(e.pointerId); };
  knob.onpointermove = e => {
    if (!grab) return;
    let dx = e.clientX - grab.x;
    if (!grab.live) { if (Math.abs(dx) <= grab.slop) return; grab.live = true; grab.x += Math.sign(dx) * grab.slop; dx = e.clientX - grab.x; knob.classList.add('held'); }
    const v = snap(grab.v + dx / line.clientWidth * (d.max - d.min)); if (v !== get()) set(v);
  };
  knob.onpointerup = knob.onpointercancel = knob.onlostpointercapture = () => { grab = null; knob.classList.remove('held'); };
  knob.onkeydown = e => {
    const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (k) { e.preventDefault(); set(snap(get() + k * d.step)); }
  };
  box.show = () => { box.style.setProperty('--p', (get() - d.min) / (d.max - d.min)); knob.setAttribute('aria-valuenow', get()); };
  return box;
}
function build() {
  const p = tab === 'frame' ? frame : settings[filter.id], rows = [];
  const change = (key, v) => { if (filter.group === 'lightburst' && (key === 'x' || key === 'y')) moveSun({ [key]: v }); else p[key] = v; remember(); refresh(); for (const r of rows) r.sync(); };
  for (const d of tab === 'frame' ? FRAME_PARAMS : filter.params) {
    let row;
    if (d.type === 'range') {
      const digits = d.step >= 1 ? 0 : d.step >= .1 ? 1 : d.step < .01 ? 3 : 2;
      const out = el('output'), r = slider(d, () => +p[d.key], v => change(d.key, v));
      row = el('div', { className: 'row' }, el('div', { className: 'top' }, el('span', { textContent: d.label }), out), r);
      row.show = () => { r.show(); out.textContent = (+p[d.key]).toFixed(digits); row.classList.toggle('changed', p[d.key] !== d.def); };
    } else if (d.type === 'choice') {
      const seg = el('div', { className: 'seg' });
      for (const o of d.options) {
        const b = el('button', { onclick: () => change(d.key, o) }), sw = d.key === 'preset' && PAPERS[o];
        if (sw) { const i = el('i'); i.style.background = `rgb(${sw[0]})`; b.append(i); }
        b.append(d.names?.[o] ?? o[0].toUpperCase() + o.slice(1)); b.dataset.o = o; seg.append(b);
      }
      row = el('div', { className: 'row' }, el('div', { className: 'top' }, el('span', { textContent: d.label })), seg);
      row.show = () => { for (const b of seg.children) b.ariaPressed = b.dataset.o === p[d.key]; };
    } else if (d.type === 'swatch') {
      const seg = el('div', { className: 'swatches' }), own = el('input', { type: 'color' });
      own.setAttribute('aria-label', 'เลือกสีเอง'); own.oninput = () => change(d.key, own.value);
      for (const o of d.options) { const b = el('button', { onclick: () => change(d.key, o) }); b.style.background = o; b.dataset.o = o; b.setAttribute('aria-label', o); seg.append(b); }
      row = el('div', { className: 'row' }, el('div', { className: 'top' }, el('span', { textContent: d.label })), seg,
        el('label', { className: 'row flat' }, el('span', { textContent: 'เลือกสีเอง' }), own));
      row.show = () => { own.value = p[d.key]; for (const b of seg.children) b.ariaPressed = b.dataset.o === p[d.key]; };
    } else {
      const i = el('input', { type: { bool: 'checkbox', color: 'color', date: 'date' }[d.type], className: d.type === 'bool' ? 'switch' : '' });
      i.oninput = () => { if (d.type === 'bool') change(d.key, i.checked); else if (i.value) change(d.key, i.value); };
      row = el('label', { className: 'row flat' }, el('span', { textContent: d.label }), i);
      row.show = () => { if (d.type === 'bool') i.checked = p[d.key]; else if (i.value !== p[d.key]) i.value = p[d.key]; };
    }
    row.sync = () => { row.hidden = !!d.when && !d.when(p); row.show(); };
    rows.push(row);
  }
  $('params').replaceChildren(...rows); rows.forEach(r => r.sync());
  syncRows = () => rows.forEach(r => r.sync());
}
// ==================== จุดแสง (Lightburst) ====================
// ตำแหน่งแสงใช้ร่วมกันทุกแบบ ย้ายครั้งเดียวแล้วสลับแบบ แสงยังอยู่ที่เดิม
function moveSun(pos) { for (const f of FILTERS) if (f.group === 'lightburst') Object.assign(settings[f.id], pos); }
const sun = $('sun');
let sunBox = null;                                   // กรอบภาพบนจอ (ไม่รวมกรอบสี) หน่วย px ของหน้าเว็บ
function placeSun(w, h) {
  sun.hidden = filter.group !== 'lightburst' || comparing || tab === 'frame'; if (sun.hidden) return;
  const v = view.getBoundingClientRect(), s = stage.getBoundingClientRect(), b = framePx(w, h) * v.width / (w + 2 * framePx(w, h)), p = settings[filter.id];
  sunBox = { x: v.left - s.left + b, y: v.top - s.top + b, w: v.width - 2 * b, h: v.height - 2 * b };
  const at = (v, max) => Math.min(max - 22, Math.max(22, v));   // แสงอยู่นอกภาพได้ แต่ตัวจับอยู่ในจอเสมอ
  sun.style.left = at(sunBox.x + (.5 + p.x / 2) * sunBox.w, s.width) + 'px'; sun.style.top = at(sunBox.y + (.5 + p.y / 2) * sunBox.h, s.height) + 'px';
}
let hold = null;
sun.onpointerdown = e => { if (e.button) return; e.preventDefault(); sun.setPointerCapture(e.pointerId); const p = settings[filter.id]; hold = { x: e.clientX, y: e.clientY, px: p.x, py: p.y }; sun.classList.add('held'); };
sun.onpointermove = e => {
  if (!hold) return;
  const lim = v => Math.round(Math.min(2, Math.max(-2, v)) * 100) / 100;
  moveSun({ x: lim(hold.px + (e.clientX - hold.x) / sunBox.w * 2), y: lim(hold.py + (e.clientY - hold.y) / sunBox.h * 2) });
  remember(); refresh(); syncRows();
};
sun.onpointerup = sun.onpointercancel = sun.onlostpointercapture = () => { hold = null; sun.classList.remove('held'); };
sun.onkeydown = e => {
  const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return;
  e.preventDefault(); const p = settings[filter.id]; moveSun({ x: Math.round((p.x + k[0] * .02) * 100) / 100, y: Math.round((p.y + k[1] * .02) * 100) / 100 }); remember(); refresh(); syncRows();
};
$('reset').onclick = () => { if (tab === 'frame') Object.assign(frame, FRAME); else { settings[filter.id] = defaultsOf(filter); if (filter.group === 'lightburst') moveSun({ x: settings[filter.id].x, y: settings[filter.id].y }); } remember(); build(); refresh(); };

function compare(on) { if (!media || exporting) on = false; if (comparing === on) return; comparing = on; $('tag').hidden = !on; refresh(); }
for (const t of [$('compare'), view]) {
  t.addEventListener('pointerdown', () => compare(true)); t.addEventListener('contextmenu', e => e.preventDefault());
}
for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, () => compare(false));
$('compare').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') compare(true); };
$('compare').onkeyup = () => compare(false);

// ==================== บันทึก ====================
const sheet = $('sheet'); let output = null, outUrl = '', cancel = null;
function showSheet(title, busy) { $('sheetTitle').textContent = title; $('working').hidden = !busy; $('done').hidden = busy; $('close').textContent = busy ? 'ยกเลิก' : 'ปิด'; if (!sheet.open) sheet.showModal(); }
function progress(v, text) { $('bar').value = v; $('status').textContent = text; }
function finish(blob, ext, note = '') {
  const base = media.file.name.replace(/\.[^.]+$/, '') || 'photo';
  output = new File([blob], `${base}_${filter.id}${frame.on ? '_frame' : ''}.${ext}`, { type: blob.type.split(';')[0] });
  URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(output);
  const isVideo = blob.type.startsWith('video');
  $('result').replaceChildren(isVideo ? el('video', { src: outUrl, controls: true, playsInline: true, loop: true }) : el('img', { src: outUrl, alt: 'ภาพที่แต่งแล้ว' }));
  $('format').hidden = isVideo; $('note').textContent = [`${(blob.size / 1e6).toFixed(1)} MB`, note].filter(Boolean).join(' · ');
  let can = false; try { can = !!navigator.canShare?.({ files: [output] }); } catch { /* แชร์ไม่ได้ */ }
  $('share').hidden = !can; $('download').href = outUrl; $('download').download = output.name; $('download').classList.toggle('solid', !can);
  showSheet('เสร็จแล้ว', false);
}
$('share').onclick = async () => { try { await navigator.share({ files: [output] }); } catch (e) { if (e.name !== 'AbortError') say('แชร์ไม่ได้ ใช้ปุ่มดาวน์โหลดแทน'); } };
$('close').onclick = () => sheet.close();
sheet.addEventListener('close', () => { cancel?.(); $('result').replaceChildren(); });

async function savePhoto(type = 'jpeg') {
  for (const b of $('format').children) b.ariaPressed = b.dataset.f === type;
  // ภาพคงขนาดเดิม กรอบต่อออกไปด้านนอก จะย่อก็ต่อเมื่อรวมแล้วใหญ่เกินที่เครื่องรับไหว
  const b2 = 2 * framePx(media.w, media.h), W = media.w + b2, H = media.h + b2;
  const k = Math.min(1, engine.maxSize / Math.max(W, H), Math.sqrt(16.7e6 / (W * H))), w = Math.floor(media.w * k), h = Math.floor(media.h * k);
  engine.render(filter, settings[filter.id], w, h, 0, border(w, h));
  const c = document.createElement('canvas'); c.width = view.width; c.height = view.height;
  c.getContext('2d').drawImage(view, 0, 0); draw();
  const blob = await new Promise(r => c.toBlob(r, 'image/' + type, .95));
  const size = `${c.width} × ${c.height}`; c.width = c.height = 0;
  if (!blob) return say('บันทึกไม่ได้ ภาพใหญ่เกินไปสำหรับเครื่องนี้', 6000);
  finish(blob, type === 'png' ? 'png' : 'jpg', size);
}
$('format').onclick = e => { if (e.target.dataset.f) savePhoto(e.target.dataset.f); };

async function saveVideo() {
  const wasPlaying = !video.paused; video.pause(); exporting = true;
  showSheet('กำลังทำวิดีโอ', true); progress(0, 'กำลังเตรียม');
  let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* จออาจดับเอง */ }
  const long = Math.min(MAX_VIDEO, engine.maxSize); let [w, h] = fit(media.w, media.h, long); w -= w % 2; h -= h % 2;
  let stopped = false, result = null; cancel = () => { stopped = true; };
  try {
    result = 'VideoEncoder' in window ? await encodeFrames(w, h, () => stopped) : await recordLive(w, h, () => stopped);
  } catch (e) {
    console.error(e);
    if (!stopped && 'VideoEncoder' in window && window.MediaRecorder) {
      progress(0, 'ลองอีกวิธี');
      try { result = await recordLive(w, h, () => stopped); } catch (e2) { console.error(e2); }
    }
  }
  const size = `${view.width} × ${view.height}`; cancel = null; exporting = false; lock?.release?.().catch(() => {}); draw();
  if (result && !stopped) finish(result.blob, result.ext, [size, result.note].filter(Boolean).join(' · '));
  else { if (sheet.open) sheet.close(); if (!stopped) say('ทำวิดีโอไม่สำเร็จ ลองคลิปที่สั้นลงหรืออัปเดตเบราว์เซอร์', 7000); if (wasPlaying) video.play().then(loop).catch(() => {}); }
}
// วิธีหลัก: ทำทีละเฟรม ไม่มีเฟรมตกหล่น เสียงเดิมคัดลอกมาตรง ๆ
async function encodeFrames(w, h, stopped) {
  const M = await import('./mediabunny.js');
  const input = new M.Input({ source: new M.BlobSource(media.file), formats: M.ALL_FORMATS });
  const quality = M.QUALITY_VERY_HIGH;
  // W x H = ขนาดรวมกรอบ; ถ้าเครื่องเข้ารหัสขนาดนี้ไม่ไหว ย่อทั้งภาพและกรอบลงให้ด้านยาวไม่เกิน MAX_VIDEO
  let codec, mp4, W, H;
  const total = () => { const b = framePx(w, h); W = w + 2 * b; H = h + 2 * b; };
  const tryMp4 = async () => { codec = await M.getFirstEncodableVideoCodec(['avc', 'hevc'], { width: W, height: H, quality }); mp4 = !!codec; };
  total(); await tryMp4();
  if (!codec && Math.max(W, H) > MAX_VIDEO) { const k = MAX_VIDEO / Math.max(W, H); w = Math.floor(w * k / 2) * 2; h = Math.floor(h * k / 2) * 2; total(); await tryMp4(); }
  if (!codec) codec = await M.getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], { width: W, height: H, quality });
  if (!codec) throw new Error('no encoder');
  const target = new M.BufferTarget();
  const out = new M.Output({ target, format: mp4 ? new M.Mp4OutputFormat({ fastStart: 'in-memory' }) : new M.WebMOutputFormat() });
  const shot = document.createElement('canvas'), done = document.createElement('canvas');
  shot.width = w; shot.height = h; done.width = W; done.height = H;
  const fg = shot.getContext('2d'), dg = done.getContext('2d'), p = { ...settings[filter.id] }, f = filter, edge = border(w, h);
  const job = await M.Conversion.init({ input, output: out, tracks: 'primary', video: {
    width: w, height: h, fit: 'fill', codec, quality, forceTranscode: true, allowTransformationMetadata: false, processedWidth: W, processedHeight: H,
    process: s => {
      s.draw(fg, 0, 0, w, h); engine.setSource(shot, w, h); engine.render(f, p, w, h, grainFrame(s.timestamp), edge);
      dg.drawImage(view, 0, 0); return done;
    } } });
  if (!job.isValid) throw new Error('invalid: ' + job.discardedTracks.map(t => t.reason).join());
  const lost = job.discardedTracks.some(t => t.track.type === 'audio');
  const t0 = performance.now();
  job.onProgress = v => {
    if (stopped()) { job.cancel(); return; }
    const left = (performance.now() - t0) / 1000 * (1 - v) / Math.max(v, .001);
    progress(v, `${Math.round(v * 100)}%` + (v > .04 ? ` เหลือประมาณ ${clock(left)} นาที` : '') + ' เปิดหน้านี้ค้างไว้');
  };
  cancel = (old => () => { old?.(); job.cancel().catch(() => {}); })(cancel);
  await job.execute();
  return { blob: new Blob([target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm', note: lost ? 'เสียงในไฟล์นี้เก็บไว้ไม่ได้' : '' };
}
// วิธีสำรองสำหรับเบราว์เซอร์เก่า: เล่นแล้วอัดตามเวลาจริง
let audio;
async function recordLive(w, h, stopped) {
  const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  engine.render(filter, settings[filter.id], w, h, 0, border(w, h));
  const stream = view.captureStream(30); let sound = true;
  try {
    audio ??= (() => { const c = new AudioContext(), s = c.createMediaElementSource(video); s.connect(c.destination); return { c, s }; })();
    await audio.c.resume(); const d = audio.c.createMediaStreamDestination(); audio.s.connect(d); d.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  } catch { sound = false; }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 16e6 }), parts = [];
  rec.ondataavailable = e => parts.push(e.data);
  const paint = () => { engine.setSource(video, media.w, media.h); engine.render(filter, settings[filter.id], w, h, grainFrame(video.currentTime), border(w, h)); };
  const mute = video.muted; video.loop = false; video.currentTime = 0; await new Promise(r => { video.onseeked = r; }); paint();
  video.onseeked = () => { tick(); refresh(); };
  video.muted = false; rec.start(500); await video.play();
  await new Promise(ok => { const step = () => {
    if (video.ended || stopped()) return ok();
    paint(); progress(video.currentTime / video.duration, `อัดตามเวลาจริง ${clock(video.currentTime)} / ${clock(video.duration)} เปิดหน้านี้ค้างไว้`); requestAnimationFrame(step); }; step(); });
  const end = new Promise(r => { rec.onstop = r; }); rec.stop(); await end; video.pause(); video.loop = true; video.muted = mute;
  const mp4 = type.includes('mp4');
  return { blob: new Blob(parts, { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm', note: sound ? '' : 'ไม่มีเสียง' };
}
$('save').onclick = () => { if (media) media.kind === 'video' ? saveVideo() : savePhoto(); };

// ==================== เริ่ม ====================
try {
  engine = new Engine(view);
  view.addEventListener('webglcontextlost', e => e.preventDefault());
  view.addEventListener('webglcontextrestored', () => { engine.reset(); if (media?.kind === 'image') engine.setSource(media.el, media.w, media.h); refresh(); });
} catch (e) {
  console.error(e); $('empty').firstElementChild.textContent = 'เบราว์เซอร์นี้ใช้ไม่ได้';
  $('empty').children[1].textContent = 'ต้องมี WebGL2 ลองอัปเดต Safari หรือ Chrome'; $('open').disabled = true; $('open2').hidden = true;
}
addEventListener('beforeunload', e => { if (exporting) e.preventDefault(); });
pick(filter);
