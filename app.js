import { Engine, FILTERS, GROUPS, PAPERS, defaultsOf } from './filters.js';

const $ = id => document.getElementById(id);
const view = $('view'), video = $('video'), stage = $('stage');
const MAX_PHOTO = 4096, MAX_AREA = 16e6, MAX_VIDEO = 1920;   // ขนาดไฟล์ที่บันทึกได้สูงสุด

let engine, media = null;          // media = { kind, el, w, h, file }
let filter = FILTERS[0], comparing = false, dirty = false, exporting = false;
const settings = load();

function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('print-room') || '{}'); } catch { /* ไม่มีที่เก็บก็ใช้ค่าเริ่มต้น */ }
  return Object.fromEntries(FILTERS.map(f => [f.id, { ...defaultsOf(f), ...saved[f.id] }]));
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
// ขนาดพรีวิว = จำนวนพิกเซลจริงบนจอ เม็ดสกรีนจึงคมและไม่เกิดลายคลื่น
function previewSize() {
  const box = stage.getBoundingClientRect(), k = Math.min((box.width - 20) / media.w, (box.height - 8) / media.h);
  const cw = Math.max(1, media.w * k), ch = Math.max(1, media.h * k), dpr = Math.min(3, window.devicePixelRatio || 1);
  const cap = media.kind === 'video' ? 1280 : 1800, r = Math.min(dpr, cap / Math.max(cw, ch));
  view.style.width = cw + 'px'; view.style.height = ch + 'px';
  return [Math.max(2, Math.round(cw * r)), Math.max(2, Math.round(ch * r))];
}
const grainFrame = t => 1 + Math.floor(t * 12);     // เกรนในวิดีโอขยับ 12 ครั้งต่อวินาที
function draw() {
  dirty = false;
  if (!media || exporting || !engine || engine.gl.isContextLost()) return;
  if (media.kind === 'video') { if (video.readyState < 2) return; engine.setSource(video, media.w, media.h); }
  const [w, h] = previewSize();
  engine.render(comparing ? null : filter, settings[filter.id], w, h, media.kind === 'video' ? grainFrame(video.currentTime) : 0);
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
  const b = el('button', { textContent: name, onclick: () => pick(FILTERS.find(f => f.group === id)) }); b.dataset.group = id; $('groups').append(b);
}
for (const f of FILTERS) {
  const c = el('canvas', { width: 218, height: 160 }); c.dataset.thumb = f.id;
  const b = el('button', { onclick: () => pick(f) }, c, f.name); b.dataset.id = f.id; $('strip').append(b);
}
function pick(f) {
  filter = f; $('fname').textContent = f.name;
  for (const b of $('groups').children) b.ariaPressed = b.dataset.group === f.group;
  for (const b of $('strip').children) { b.hidden = FILTERS.find(x => x.id === b.dataset.id).group !== f.group; b.ariaPressed = b.dataset.id === f.id; }
  $('params').scrollTop = 0; build(); refresh();
}
function build() {
  const p = settings[filter.id], rows = [];
  const change = (key, v) => { p[key] = v; remember(); refresh(); for (const r of rows) r.sync(); };
  for (const d of filter.params) {
    let row;
    if (d.type === 'range') {
      const digits = d.step >= 1 ? 0 : d.step >= .1 ? 1 : d.step < .01 ? 3 : 2;
      const out = el('output'), r = el('input', { type: 'range', min: d.min, max: d.max, step: d.step });
      r.setAttribute('aria-label', d.label); r.oninput = () => change(d.key, +r.value);
      row = el('div', { className: 'row' }, el('div', { className: 'top' }, el('span', { textContent: d.label }), out), r);
      row.show = () => { r.value = p[d.key]; track(r); out.textContent = (+p[d.key]).toFixed(digits); row.classList.toggle('changed', p[d.key] !== d.def); };
    } else if (d.type === 'choice') {
      const seg = el('div', { className: 'seg' });
      for (const o of d.options) {
        const b = el('button', { onclick: () => change(d.key, o) }), sw = d.key === 'preset' && PAPERS[o];
        if (sw) { const i = el('i'); i.style.background = `rgb(${sw[0]})`; b.append(i); }
        b.append(o[0].toUpperCase() + o.slice(1)); b.dataset.o = o; seg.append(b);
      }
      row = el('div', { className: 'row' }, el('div', { className: 'top' }, el('span', { textContent: d.label })), seg);
      row.show = () => { for (const b of seg.children) b.ariaPressed = b.dataset.o === p[d.key]; };
    } else {
      const i = el('input', { type: d.type === 'bool' ? 'checkbox' : 'color', className: d.type === 'bool' ? 'switch' : '' });
      i.oninput = () => change(d.key, d.type === 'bool' ? i.checked : i.value);
      row = el('label', { className: 'row flat' }, el('span', { textContent: d.label }), i);
      row.show = () => { if (d.type === 'bool') i.checked = p[d.key]; else i.value = p[d.key]; };
    }
    row.sync = () => { row.hidden = !!d.when && !d.when(p); row.show(); };
    rows.push(row);
  }
  $('params').replaceChildren(...rows); rows.forEach(r => r.sync());
}
$('reset').onclick = () => { settings[filter.id] = defaultsOf(filter); remember(); build(); refresh(); };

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
  output = new File([blob], `${base}_${filter.id}.${ext}`, { type: blob.type.split(';')[0] });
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
  const c = document.createElement('canvas'); c.width = media.w; c.height = media.h;
  engine.render(filter, settings[filter.id], media.w, media.h);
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
  cancel = null; exporting = false; lock?.release?.().catch(() => {}); draw();
  if (result && !stopped) finish(result.blob, result.ext, [`${w} × ${h}`, result.note].filter(Boolean).join(' · '));
  else { if (sheet.open) sheet.close(); if (!stopped) say('ทำวิดีโอไม่สำเร็จ ลองคลิปที่สั้นลงหรืออัปเดตเบราว์เซอร์', 7000); if (wasPlaying) video.play().then(loop).catch(() => {}); }
}
// วิธีหลัก: ทำทีละเฟรม ไม่มีเฟรมตกหล่น เสียงเดิมคัดลอกมาตรง ๆ
async function encodeFrames(w, h, stopped) {
  const M = await import('./mediabunny.js');
  const input = new M.Input({ source: new M.BlobSource(media.file), formats: M.ALL_FORMATS });
  const quality = M.QUALITY_VERY_HIGH;
  let codec = await M.getFirstEncodableVideoCodec(['avc', 'hevc'], { width: w, height: h, quality }), mp4 = !!codec;
  if (!codec) codec = await M.getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], { width: w, height: h, quality });
  if (!codec) throw new Error('no encoder');
  const target = new M.BufferTarget();
  const out = new M.Output({ target, format: mp4 ? new M.Mp4OutputFormat({ fastStart: 'in-memory' }) : new M.WebMOutputFormat() });
  const frame = document.createElement('canvas'), done = document.createElement('canvas');
  frame.width = done.width = w; frame.height = done.height = h;
  const fg = frame.getContext('2d'), dg = done.getContext('2d'), p = { ...settings[filter.id] }, f = filter;
  const job = await M.Conversion.init({ input, output: out, tracks: 'primary', video: {
    width: w, height: h, fit: 'fill', codec, quality, forceTranscode: true, allowTransformationMetadata: false, processedWidth: w, processedHeight: h,
    process: s => {
      s.draw(fg, 0, 0, w, h); engine.setSource(frame, w, h); engine.render(f, p, w, h, grainFrame(s.timestamp));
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
  const stream = view.captureStream(30); let sound = true;
  try {
    audio ??= (() => { const c = new AudioContext(), s = c.createMediaElementSource(video); s.connect(c.destination); return { c, s }; })();
    await audio.c.resume(); const d = audio.c.createMediaStreamDestination(); audio.s.connect(d); d.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  } catch { sound = false; }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 16e6 }), parts = [];
  rec.ondataavailable = e => parts.push(e.data);
  const paint = () => { engine.setSource(video, media.w, media.h); engine.render(filter, settings[filter.id], w, h, grainFrame(video.currentTime)); };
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
