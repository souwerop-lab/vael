// Vael: the page is a film. Every frame is rendered in Blender (Cycles); the scroll position picks the frame.
// Five rooms (plans) play one after another; the first three exist once per scent, the hall and the lab are shared.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeIO = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COARSE = matchMedia('(pointer: coarse)').matches;
const qs = new URLSearchParams(location.search);

/* ---------------- data ---------------- */
const SCENTS = {
  'green-salt': {
    hue: 0.355, name: 'Green Salt', liquid: '#1b8a2d', glow: '#2fb045', bg: '#cde0c6', pal: { petal: '#ffffff', berry: '#e0335f', leaf: '#8fa877' },
    lead: 'Fresh and green, with a dry cedar finish.',
    notes: { top: 'Bergamot, sea salt', heart: 'Fig leaf, green tea', base: 'Cedar, musk' },
    items: { top: [{ k: 'citrus', n: 2 }], heart: [{ k: 'leaf', n: 3 }], base: [{ k: 'wood', n: 1 }] },
  },
  'rose-static': {
    hue: 0.945, name: 'Rose Static', liquid: '#b8164c', glow: '#e23a72', bg: '#f1cdd7', pal: { petal: '#e8668f', berry: '#e0335f', leaf: '#8fa877' },
    lead: 'Sharp pepper first, then rose, then a soft resin.',
    notes: { top: 'Pink pepper, pear', heart: 'Turkish rose, geranium', base: 'Labdanum, vetiver' },
    items: { top: [{ k: 'pepper', n: 2 }], heart: [{ k: 'petal', n: 4 }], base: [{ k: 'resin', n: 1 }] },
  },
  'cold-iris': {
    hue: 0.585, name: 'Cold Iris', liquid: '#1468b0', glow: '#2f8fe0', bg: '#c8dce9', pal: { petal: '#8089e6', berry: '#5b7fa8', leaf: '#8fa877' },
    lead: 'Cool and powdery, quiet on skin.',
    notes: { top: 'Juniper, bergamot', heart: 'Orris root, violet leaf', base: 'Cedar, white musk' },
    items: { top: [{ k: 'pepper', n: 2, tint: '#4a6f96' }, { k: 'citrus', n: 1 }], heart: [{ k: 'petal', n: 3, tint: '#6d79d8' }], base: [{ k: 'wood', n: 1 }] },
  },
};
const IDS = Object.keys(SCENTS);
const PRODUCTS = {
  set: { name: 'Discovery Set', sub: '3 × 2 ml vials', price: 24, swatch: 'conic-gradient(#2a9a34 0 33%,#c71f55 0 66%,#1f7fc4 0)', thumb: 'set' },
  'green-salt': { name: 'Green Salt', sub: 'Eau de parfum, 50 ml', price: 148, swatch: '#2a9a34', thumb: 'green-salt' },
  'rose-static': { name: 'Rose Static', sub: 'Eau de parfum, 50 ml', price: 148, swatch: '#c71f55', thumb: 'rose-static' },
  'cold-iris': { name: 'Cold Iris', sub: 'Eau de parfum, 50 ml', price: 148, swatch: '#1f7fc4', thumb: 'cold-iris' },
};

const state = { scent: 'green-salt', W: innerWidth, H: innerHeight };
let lenis = null;

/* ---------------- layout vars ---------------- */
function setLayoutVars(force) {
  const W = innerWidth;
  if (!force && state.vhW === W && (W <= 900 || state.vhH === innerHeight)) return; // ignore mobile toolbar height changes
  state.vhW = W; state.vhH = innerHeight;
  const vh = innerHeight;
  const m = W <= 900;
  document.documentElement.style.setProperty('--vh', vh + 'px');
  $$('.track').forEach(t => {
    const len = parseFloat(m ? t.dataset.lenM : t.dataset.len) || 3;
    t.style.setProperty('--len', Math.round(len * vh) + 'px');
  });
}
setLayoutVars(true);

/* ---------------- cart ---------------- */
const cart = { items: (() => { try { const o = JSON.parse(localStorage.getItem('vael-cart') || '{}'); const r = {}; if (o && typeof o === 'object') for (const k in o) { if (!Object.prototype.hasOwnProperty.call(PRODUCTS, k)) continue; const q = Math.min(99, Math.floor(+o[k])); if (q >= 1) r[k] = q; } return r; } catch (e) { return {}; } })() };
const money = n => '$' + n;
function cartCount() { return Object.values(cart.items).reduce((a, b) => a + b, 0); }
function cartSave() { for (const k of Object.keys(cart.items)) if (!PRODUCTS[k]) delete cart.items[k]; try { localStorage.setItem('vael-cart', JSON.stringify(cart.items)); } catch (e) {} }
function cartRender() {
  const ul = $('#lines'); ul.innerHTML = '';
  let sub = 0;
  for (const [id, q] of Object.entries(cart.items)) {
    const p = PRODUCTS[id]; if (!p || q < 1) continue;
    sub += p.price * q;
    const li = document.createElement('li');
    li.innerHTML = `<span class="sw-dot" style="background-color:${p.swatch};background-image:url(assets/img/pages/thumb-${p.thumb}.webp)"></span><div><b>${p.name}</b><small>${p.sub}</small></div><span class="price">${money(p.price * q)}</span>
      <div class="qty"><button type="button" data-q="-1" data-id="${id}" aria-label="One less ${p.name}">−</button><output>${q}</output><button type="button" data-q="1" data-id="${id}" aria-label="One more ${p.name}">+</button><button type="button" class="rm" data-q="rm" data-id="${id}">Remove</button></div>`;
    ul.appendChild(li);
  }
  const bottles = Object.entries(cart.items).reduce((a, [k, q]) => a + (k === 'set' ? 0 : q), 0);
  const credit = 24 * Math.min(cart.items.set || 0, bottles);
  sub -= credit;
  const cn = $('#creditNote'); if (cn) { cn.hidden = !credit; cn.textContent = credit ? `Includes the $${credit} Discovery Set credit.` : ''; }
  const n = cartCount();
  $('#cartCount').textContent = n;
  $('#empty').hidden = n > 0;
  $('#subtotal').textContent = money(sub);
  $('#shipNote').textContent = sub === 0 ? 'Free shipping on orders of $75 or more.' : sub >= 75 ? 'Free shipping applied.' : `Add ${money(75 - sub)} for free shipping.`;
  $('#checkout').disabled = n === 0;
  $('#checkout').style.opacity = n === 0 ? .45 : 1;
}
function cartAdd(id) {
  cart.items[id] = Math.min(99, (cart.items[id] || 0) + 1); cartSave(); cartRender();
  const c = $('#cartCount'); c.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function cartOpen() {
  $('#veil').hidden = false; const d = $('#drawer'); d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
  lenis ? lenis.stop() : (document.documentElement.style.overflow = 'hidden');
  $('#demoNote').textContent = ''; $('#cartClose').focus();
}
function cartClose() {
  $('#veil').hidden = true; const d = $('#drawer'); d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
  lenis ? lenis.start() : (document.documentElement.style.overflow = '');
  $('#cartBtn').focus({ preventScroll: true });
}
$('#cartBtn').addEventListener('click', cartOpen);
$('#cartClose').addEventListener('click', cartClose);
$('#veil').addEventListener('click', cartClose);
addEventListener('keydown', e => {
  const d = $('#drawer'); if (!d.classList.contains('open')) return;
  if (e.key === 'Escape') { cartClose(); return; }
  if (e.key === 'Tab') { // keep focus inside the open cart
    const f = [...d.querySelectorAll('button:not([disabled]),a[href],input,select')].filter(x => x.offsetParent !== null);
    if (!f.length) return; const first = f[0], last = f[f.length - 1];
    if (!d.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
$('#lines').addEventListener('click', e => {
  const b = e.target.closest('button[data-q]'); if (!b) return;
  const id = b.dataset.id, q = b.dataset.q;
  const rowIdx = [...$('#lines').children].indexOf(b.closest('li'));
  if (q === 'rm') delete cart.items[id]; else { cart.items[id] = Math.min(99, (cart.items[id] || 0) + (+q)); if (cart.items[id] < 1) delete cart.items[id]; }
  cartSave(); cartRender();
  // keep keyboard focus on the same control after the list is redrawn
  const rows = [...$('#lines').children];
  const again = $('#lines').querySelector(`button[data-id="${id}"][data-q="${q}"]`) || (rows.length ? rows[Math.min(Math.max(rowIdx, 0), rows.length - 1)].querySelector('.rm') : null) || $('#cartClose');
  again.focus({ preventScroll: true });
});
$('#checkout').addEventListener('click', () => { location.href = 'checkout.html'; });
$$('[data-add]').forEach(b => b.addEventListener('click', e => {
  e.stopPropagation();
  cartAdd(b.dataset.add);
  if (!b.dataset.t) b.dataset.t = b.textContent;
  b.textContent = 'Added ✓'; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = b.dataset.t; }, 1300);
}));
cartRender();

/* ---------------- scent switching (DOM side) ---------------- */
let onScent = () => {};
function setScent(id, opts = {}) {
  if (!SCENTS[id] || id === state.scent && !opts.force) return;
  state.scent = id; try { sessionStorage.setItem('vael-scent', id); } catch (e) {}
  const S = SCENTS[id];
  document.body.dataset.scent = id;
  $('meta[name=theme-color]').content = S.bg;
  $$('.sw').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pick === id)));
  $$('.dot').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pick === id)));
  $$('.card').forEach(c => c.classList.toggle('picked', c.dataset.scent === id));
  $('#dockName').textContent = S.name; $('#notesName').textContent = S.name.replace(' ', '\u00a0'); $('#notesLead').textContent = S.lead;
  $('#nTop').textContent = S.notes.top; $('#nHeart').textContent = S.notes.heart; $('#nBase').textContent = S.notes.base;
  onScent(id, opts);
}
$$('[data-pick]').forEach(b => b.addEventListener('click', () => setScent(b.dataset.pick, { puff: true })));
$$('.card').forEach(c => {
  c.addEventListener('click', e => { if (!e.target.closest('button')) setScent(c.dataset.scent, { puff: true }); });
  c.tabIndex = 0;
  c.addEventListener('keydown', e => { if (e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setScent(c.dataset.scent, { puff: true }); } });
});
let keptScent = null; try { keptScent = sessionStorage.getItem('vael-scent'); } catch (e) {}
setScent('green-salt', { force: true });
const urlScent = qs.get('scent') || keptScent; if (SCENTS[urlScent]) setScent(urlScent);

/* ================= film player ================= */
const REDUCED_MOTION = REDUCED;
const FILM = {
  // about 11 px of scroll per frame (1440x900 on a computer, 390x844 on a phone): one wheel notch moves 9 frames, never 3
  d: { n: { 1: 51, 2: 181, 3: 198, 4: 59, 5: 64, T1: 67, T2: 67, T3: 67, T4: 55 } },
  m: { n: { 1: 32, 2: 94, 3: 94, 4: 24, 5: 81, T1: 63, T2: 63, T3: 63, T4: 51 } },
};
// T1..T4: rendered transitions between the worlds (camera keeps orbiting the bottle, the next room assembles around it)
const PER_SCENT = { 1: true, 2: true, 3: true, 4: false, 5: false, T1: true, T2: true, T3: true, T4: false };
const SEC_IDS = ['hero', 'anatomy', 'notes', 'scents', 'set'];
const cv = $('#film'), cx = cv.getContext('2d', { alpha: false });
const film = { dev: matchMedia('(max-width:700px)').matches ? 'm' : 'd', imgs: new Map(), queue: [], active: 0, total: 0, loaded: 0, scent: 'green-salt', prev: 'green-salt', mix: 1, sy: scrollY, dirty: true, secs: [], docH: 1, last: null, ready: false };
const MAXPAR = 6;

const fkey = (plan, i, scent) => { const tr = typeof plan === 'string'; return `${film.dev}/${PER_SCENT[plan] ? scent : (tr || plan === 4) ? 'all' : 'all5'}/${tr ? 't' + plan.slice(1) : 'p' + plan}_${String(i).padStart(3, '0')}`; };
const furl = k => `assets/frames/${k}.webp?v=f15`;
function pump() {
  while (film.active < MAXPAR && film.queue.length) {
    film.queue.sort((a, b) => a.pr - b.pr);
    const job = film.queue.shift();
    if (film.imgs.has(job.k)) { const r = film.imgs.get(job.k); if (r.ok || r.err) { job.res(); continue; } }
    film.active++;
    const im = new Image(); im.decoding = 'async';
    const rec = { im, ok: false, err: false };
    film.imgs.set(job.k, rec);
    im.onload = () => { const fin = () => { rec.ok = true; film.active--; film.loaded++; film.dirty = true; job.res(); onFrameLoaded(); pump(); }; (im.decode ? im.decode() : Promise.resolve()).then(fin, fin); };
    im.onerror = () => { rec.err = true; film.active--; job.res(); pump(); };
    im.src = furl(job.k);
  }
}
function want(k, pr = 5) { // resolves when loaded
  const r = film.imgs.get(k);
  if (r && (r.ok || r.err)) return Promise.resolve();
  return new Promise(res => { film.queue.push({ k, pr, res }); film.total++; pump(); });
}
function getImg(k) { const r = film.imgs.get(k); return r && r.ok ? (r.bmp || r.im) : null; }
/* decoded bitmaps only for the frames around the current position, the rest stay as small encoded images */
const LIVE = new Set();
function liveBitmaps(keys) {
  LIVE.clear(); keys.forEach(k => LIVE.add(k));
  if (!window.createImageBitmap || false) return;
  for (const k of keys) {
    const r = film.imgs.get(k);
    if (r && r.ok && !r.bmp && !r.bp) { r.bp = true; fetch(furl(k)).then(x => x.blob()).then(bl => createImageBitmap(bl)).then(b => { r.bp = false; if (LIVE.has(k)) r.bmp = b; else b.close(); }, () => { r.bp = false; }); }
  }
}
function trimBitmaps() { for (const [k, r] of film.imgs) if (r.bmp && !LIVE.has(k)) { r.bmp.close(); r.bmp = null; } }
setInterval(trimBitmaps, 700);
function frameWindow(plan, f, out) {
  const n = FILM[film.dev].n[plan], i0 = Math.floor(Math.max(0, Math.min(n - 1, f)));
  const scents = PER_SCENT[plan] ? (film.mix < 1 && film.prev !== film.scent ? [film.scent, film.prev] : [film.scent]) : [film.scent];
  for (const sc of scents) for (let i = Math.max(0, i0 - 8); i <= Math.min(n - 1, i0 + 9); i++) out.push(fkey(plan, i, sc));
}
function nearest(plan, f, scent) { // best loaded frame around f
  const n = FILM[film.dev].n[plan];
  const i0 = Math.round(Math.max(0, Math.min(n - 1, f)));
  for (let d = 0; d < n; d++) {
    for (const i of [i0 - d, i0 + d]) { if (i < 0 || i >= n) continue; const im = getImg(fkey(plan, i, scent)); if (im) return im; }
  }
  return null;
}
function frameAt(plan, f, scent) {
  const n = FILM[film.dev].n[plan];
  f = Math.max(0, Math.min(n - 1, f));
  const hard = REDUCED_MOTION || typeof plan === 'string' || plan === 2;      // transitions and world 2 are never blended: a mix of two camera poses shows as a ghost cap or label
  const i0 = hard ? Math.min(n - 1, Math.round(f)) : Math.floor(f);
  let fr = hard ? 0 : f - i0;
  // the sharper the weight curve, the less two frames are blended: at rest it snaps to the nearest frame
  // transition frames are never blended: a mix of two camera poses shows as a ghost label or cap
  const kk = film.kb || 1; fr = hard ? 0 : Math.max(0, Math.min(1, (fr - 0.47) * kk + 0.5));
  const a = getImg(fkey(plan, i0, scent)) || nearest(plan, f, scent);
  const b = fr > 0.001 && i0 + 1 < n ? getImg(fkey(plan, i0 + 1, scent)) : null;
  return { a, b, fr: b ? fr : 0 };
}
// idle "breathing": a slow push and drift of the frame plus a few dust motes, off with reduced motion
const BR = { z: 1, x: 0, y: 0 };
function breathe(t) {
  if (REDUCED_MOTION) { BR.z = 1; BR.x = 0; BR.y = 0; return; }
  BR.z = 1.05 + 0.02 * Math.sin(t * 0.62);
  BR.x = Math.sin(t * 0.47 + 0.6) * 0.007;   // share of canvas width
  BR.y = Math.sin(t * 0.38 + 2.0) * 0.006;
}
// phone: the low camera sees a pale glare on the floor at the end of the leaves transition and in the first frames of the leaves world;
// multiply it down over the bottom quarter, hue-neutral, so it fades with the scene instead of showing as a grey patch
function phoneFloorFix(st, N) {
  if (film.dev !== 'm' || REDUCED_MOTION) return;
  let ma = 0;
  if (st.p2 != null) { if (st.plan === 1) { const g = st.a; ma = 0.88 * Math.max(0, Math.min(1, (g - 0.4) / 0.4)); } }
  else if (st.plan === 2) ma = 0.88 * Math.max(0, 1 - st.p / 0.196);   // first fifth of the room (4.5 of 23 old frames)
  if (ma < 0.01) return;
  const H = cv.height, g = cx.createLinearGradient(0, H * 0.72, 0, H), v = Math.round(255 * (1 - ma));
  g.addColorStop(0, '#fff'); g.addColorStop(1, `rgb(${v},${v},${v})`);
  cx.save(); cx.globalAlpha = 1; cx.globalCompositeOperation = 'multiply'; cx.fillStyle = g; cx.fillRect(0, H * 0.72, cv.width, H * 0.28); cx.restore();
}
function drawCover(im, alpha) {
  if (!im) return;
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
  const W = cv.width, H = cv.height, sc = Math.max(W / iw, H / ih);
  const w = iw * sc, h = ih * sc;
  const fx = film.fx == null ? 0.5 : film.fx; // where in the frame the bottle sits when the window is narrower than the frame
  const ox = Math.min(0, Math.max(W - w, (W - w) * fx)), oy = (H - h) / 2;
  film.cover = { x0: ox, w, y0: oy, h, k: W / innerWidth };
  cx.globalAlpha = alpha; cx.drawImage(im, ox, oy, w, h);
}
const MOTES = Array.from({ length: 40 }, (_, i) => ({ x: (i * 0.618034) % 1, y: (i * 0.381966 + 0.13) % 1, r: 0.9 + ((i * 7) % 5) * 0.4, v: 0.004 + ((i * 3) % 7) * 0.0016, ph: i * 1.7 }));
// dust lives on its own small canvas above the film, drawn at half rate, so the big picture is not redrawn for it
const mv = document.createElement('canvas'); mv.id = 'motes'; mv.setAttribute('aria-hidden', 'true'); cv.after(mv);
const mx = mv.getContext('2d'); let mvOn = true, mvTick = 0;
function sizeMotes() { mv.width = Math.round(innerWidth * 0.75); mv.height = Math.round(innerHeight * 0.75); }
function drawMotes(t) {
  if (REDUCED_MOTION || tone === 'lab') { if (mvOn) { mx.clearRect(0, 0, mv.width, mv.height); mvOn = false; } return; }
  mvOn = true; if ((mvTick++ & 1) === 1) return;
  const W = mv.width, H = mv.height, u = W / 1440;
  mx.clearRect(0, 0, W, H); mx.fillStyle = '#e8efe6';
  for (const m of MOTES) {
    const y = ((m.y - t * m.v) % 1 + 1) % 1, x = (m.x + Math.sin(t * 0.3 + m.ph) * 0.012 + 1) % 1;
    mx.globalAlpha = 0.04 + 0.3 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + m.ph), 2);
    mx.beginPath(); mx.arc(x * W, y * H, Math.max(0.9, m.r * u * 1.6), 0, 6.2832); mx.fill();
  }
  mx.globalAlpha = 1;
}
function drawPlan(plan, f, alpha, first) {
  film.fx = film.dev === 'd' && plan === 1 ? 0.84 : 0.5;
  if (film.dev === 'd' && plan === 'T1') { const u = Math.max(0, Math.min(1, f / (FILM.d.n.T1 - 1) / 0.6)); film.fx = 0.84 + (0.5 - 0.84) * u * u * (3 - 2 * u); }   // the hero crop (0.84) eases into the world-2 crop (0.5): no sideways jump at the start of junction 1
  const sc = film.scent;
  const layers = (scent, al, base) => {
    let { a, b, fr } = frameAt(plan, f, scent);
    if (!a) { // frames of this scent are not here yet (slow network): show the nearest frame of another scent, never black
      for (const o of [film.prev, 'green-salt', 'rose-static', 'cold-iris']) { if (o === scent) continue; const t = frameAt(plan, f, o); if (t.a) { a = t.a; b = t.b; fr = t.fr; break; } }
    }
    drawCover(a, base ? 1 : al);
    if (b && fr > 0) drawCover(b, (base ? 1 : al) * fr);
  };
  if (PER_SCENT[plan] && film.mix < 1 && film.prev !== sc) { layers(film.prev, 1, first); cx.globalAlpha = 1; layers(sc, film.mix * alpha, false); }
  else layers(sc, alpha, first);
  cx.globalAlpha = 1;
}
function sizeCanvas() {
  const dr = devicePixelRatio || 1;
  const dpr = film.dev === 'm' ? Math.min(dr, 1.5) : Math.min(dr, 1920 / innerWidth, 1.25); // frames are at most 1920 px wide
  sizeMotes();
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); film.dirty = true;
}
function measure() {
  film.secs = SEC_IDS.map(id => { const r = $('#' + id).getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY }; });
  film.docH = document.documentElement.scrollHeight;
  if (D.ok) { D.cards.forEach(c => { c.__nat = null; }); D.h2b = null; }
}
const sm01 = x => { x = clamp(x); return x * x * (3 - 2 * x); };
function planP(i, y, H) {
  const s = film.secs[i];
  const start = i < 4 ? s.top : s.top - 0.3 * H;
  const end = i < 4 ? s.bottom - H : film.docH - H;
  return clamp((y - start) / Math.max(end - start, 1));
}
function compute(y) {
  const H = innerHeight, S = film.secs;
  if (!S.length) return { plan: 0, p: 0, p2: null };
  if (REDUCED_MOTION) {
    const c = y + H * 0.5; let k = 0; S.forEach((s, i) => { if (c >= s.top) k = i; });
    return { plan: k, p: 0.5, p2: null };
  }
  for (let b = 0; b < 4; b++) {
    // the transition frames run while the old room is already frozen on its last frame and the text has gone
    const yb = S[b + 1].top, w0 = yb - 0.95 * H, w1 = yb - (b === 3 ? 0.3 : 0.15) * H;
    if (y < w0) return { plan: b, p: planP(b, y, H), p2: null };
    if (y < w1) return { plan: b, p: 1, plan2: b + 1, p2: 0, a: (y - w0) / (w1 - w0) };
  }
  return { plan: 4, p: planP(4, y, H), p2: null };
}
let tone = '';
function render(dt) {
  const target = scrollY;
  // one smoothing only: with Lenis the page already moves smoothly and the picture follows scrollY directly (no second catch-up lag)
  const k = REDUCED_MOTION || lenis ? 1 : 1 - Math.exp(-6 * dt);
  const prevSy = film.sy;
  film.sy += (target - film.sy) * k;
  { const v = Math.abs(film.sy - prevSy) / Math.max(dt, 0.001); const want = REDUCED_MOTION ? 99 : v < 40 ? 40 : 1; film.kb = (film.kb || 1) + (want - (film.kb || 1)) * (1 - Math.exp(-(want > film.kb ? 3 : 14) * dt)); }
  if (Math.abs(target - film.sy) < 0.4) film.sy = target;
  if (film.mix < 1) {
    film.mix = Math.min(1, film.mix + dt / 0.4); film.dirty = true;
    if (film.mix >= 1) film.prev = film.scent;
  }
  const st = compute(film.sy);
  const sig = `${st.plan}|${st.p.toFixed(4)}|${st.p2 == null ? '' : st.p2.toFixed(3) + (st.a || 0).toFixed(3)}|${Math.round(film.kb || 1)}`;
  const nowT = performance.now() / 1000; breathe(nowT);
  { // slow push and drift on the compositor: no redraw of the picture
    const tr = `translate3d(${(BR.x * innerWidth).toFixed(1)}px,${(BR.y * innerWidth).toFixed(1)}px,0) scale(${BR.z.toFixed(4)})`;
    if (tr !== film.tr) { film.tr = tr; cv.style.transform = tr; }
  }
  if (film.dirty || sig !== film.last) {
    const wk = [];
    const N = FILM[film.dev].n;
    cx.globalAlpha = 1; cx.fillStyle = '#0b0f0c'; cx.fillRect(0, 0, cv.width, cv.height);
    if (st.p2 != null) {
      const tp = 'T' + (st.plan + 1), f = st.a * (N[tp] - 1);
      if (nearest(tp, f, film.scent)) { frameWindow(tp, f, wk); drawPlan(tp, f, 1, true); }
      else { // transition frames not here yet (slow network): hold the nearer world instead of a black picture
        const pl = st.a < 0.5 ? st.plan + 1 : st.plan2 + 1, ff = st.a < 0.5 ? N[pl] - 1 : 0;
        frameWindow(pl, ff, wk); drawPlan(pl, ff, 1, true);
      }
    } else {
      const fr1 = st.p * (N[st.plan + 1] - 1);
      frameWindow(st.plan + 1, fr1, wk); drawPlan(st.plan + 1, fr1, 1, true);
    }
    phoneFloorFix(st, N);
    { const ks = wk.join(); if (ks !== film.wkey) { film.wkey = ks; liveBitmaps(wk); } }
    film.last = sig; film.dirty = false;
  }
  drawMotes(nowT);
  film.st = st;
  domState(st);
  prefetchAhead(st);
}
/* hall: each card follows the base of its own bottle (points computed in Blender, per frame) */
let HALL = null;
fetch('assets/frames/hall.json?v=f6').then(r => r.json()).then(j => { HALL = j; film.dirty = true; }).catch(() => {});
const D = {}; // cached elements
const dom = () => D.ok ? D : Object.assign(D, { ok: 1, hc: $('.hero-copy'), aCopy: $('#anatomy .copy'), nCopy: $('#notes .copy'), sWrap: $('#scents .wrap'), sec: { a: $('#anatomy'), n: $('#notes'), s: $('#scents') }, parts: $$('#parts li'), tiers: $$('#tiers li'), dock: $('#dock'), cards: $$('#cards .card'), h2: $('#scents h2') });
function put(el, prop, val) { // write a style only when it changed
  if (!el) return; const c = el.__c || (el.__c = {});
  if (c[prop] === val) return; c[prop] = val;
  if (prop.startsWith('--')) el.style.setProperty(prop, val); else el.style[prop] = val;
}
// screen position of a point of the picture: the canvas is pushed and drifted by a CSS transform
const toScreenX = x => innerWidth / 2 + (x - innerWidth / 2) * BR.z + BR.x * innerWidth;
const toScreenY = yy => innerHeight / 2 + (yy - innerHeight / 2) * BR.z + BR.y * innerWidth;
function hallMeasure() { // natural (untransformed) centres of the cards and the heading bottom, once per layout
  const c = dom();
  c.cards.forEach(card => { const r = card.getBoundingClientRect(); const dx = parseFloat(card.style.getPropertyValue('--dx')) || 0; card.__nat = { cx: r.left + r.width / 2 - dx, w: r.width }; });
  D.h2b = null;
}
function hallCards(y, H) {
  const c = dom(), cards = c.cards, h2 = c.h2; if (!cards.length) return;
  const S = film.secs[3]; if (!S || y + H < S.top - H || y > S.bottom + H) return; // far from the hall: nothing to do
  if (!HALL || !film.cover) { cards.forEach(k => put(k, '--dx', '0px')); put(h2, 'opacity', ''); return; }
  if (!cards[0].__nat) hallMeasure();
  const pinned = y >= S.top && y <= S.bottom - H;
  if (D.h2b == null && pinned && h2) D.h2b = h2.getBoundingClientRect().bottom;
  const dv = film.dev, rows_ = HALL[dv], tops = HALL[dv + 'top'], n_ = rows_.length;
  const f_ = planP(3, y, H) * (n_ - 1), j = Math.min(n_ - 2, Math.floor(f_)), q = f_ - j, cv2 = film.cover;
  let capY = Infinity;
  for (let k = 0; k < 3; k++) {
    const u = rows_[j][k][0] * (1 - q) + rows_[j + 1][k][0] * q, v = tops[j][k] * (1 - q) + tops[j + 1][k] * q;
    const sx = toScreenX((cv2.x0 + u * cv2.w) / cv2.k);
    if (sx > -20 && sx < innerWidth + 20) capY = Math.min(capY, toScreenY((cv2.y0 + v * cv2.h) / cv2.k));
  }
  // heading keeps at least 24 px of air above the highest bottle cap on screen, fades out when it cannot
  if (h2) { if (isFinite(capY)) { const hb = D.h2b != null ? D.h2b : h2.getBoundingClientRect().bottom; put(h2, 'opacity', String(+clamp((capY - hb - 6) / 18).toFixed(2))); } else put(h2, 'opacity', ''); }
  if (film.dev !== 'd' || innerWidth <= 900) { cards.forEach(k => put(k, '--dx', '0px')); return; }
  const rows = HALL.d, fr = f_ - j;
  cards.forEach((card, k) => {
    const u = rows[j][k][0] * (1 - fr) + rows[j + 1][k][0] * fr;
    const target = toScreenX((cv2.x0 + u * cv2.w) / cv2.k), nat = card.__nat;
    let dx = target - nat.cx;
    const left = nat.cx + dx - nat.w / 2, right = nat.cx + dx + nat.w / 2, m = 14;
    if (left < m) dx += m - left; if (right > innerWidth - m) dx -= right - (innerWidth - m);
    put(card, '--dx', dx.toFixed(0) + 'px');
  });
}
function domState(st) {
  const c = dom();
  hallCards(scrollY, innerHeight);
  const H = innerHeight, y = scrollY;
  const eff = st.p2 != null && st.a > 0.5 ? st.plan2 : st.plan;
  const t = eff === 4 ? 'lab' : '';
  if (t !== tone) { tone = t; if (t) document.body.dataset.tone = t; else delete document.body.dataset.tone; }
  // copy fades at the ends of each pinned scene
  const hp = planP(0, y, H);
  put(c.hc, 'opacity', String(+(1 - sm01((hp - 0.72) / 0.22)).toFixed(3))); put(c.hc, 'pointerEvents', hp > 0.9 ? 'none' : '');
  put(c.hc, 'visibility', (hp > 0.97 && !c.hc.contains(document.activeElement)) ? 'hidden' : '');
  // text of each pinned scene appears in place once the scene is pinned and is gone before it scrolls away
  const seam = (el, host, p, fin, fout) => { if (!el) return; const o = REDUCED_MOTION ? 1 : sm01(p / fin) * (1 - sm01((p - (1 - fout)) / fout)); const fo = +(el.contains(document.activeElement) ? 1 : o).toFixed(3); put(el, 'opacity', String(fo)); put(el, 'pointerEvents', fo < 0.5 ? 'none' : ''); put(host, '--scrim', String(fo)); };
  seam(c.aCopy, c.sec.a, planP(1, y, H), 0.05, 0.07);
  seam(c.nCopy, c.sec.n, planP(2, y, H), 0.05, 0.07);
  seam(c.sWrap, c.sec.s, planP(3, y, H), 0.08, 0.12);
  const a = planP(1, y, H);
  const ai = a < .1 ? -1 : a < .34 ? 0 : a < .56 ? 1 : a < .78 ? 2 : 3;
  c.parts.forEach((li, i) => li.classList.toggle('on', i === ai));
  const n = planP(2, y, H); const ni = n < .08 ? -1 : n < .34 ? 0 : n < .64 ? 1 : 2;
  c.tiers.forEach((li, i) => { li.classList.toggle('on', i === ni); li.classList.toggle('done', i < ni); });
  const S = film.secs;
  c.dock.classList.toggle('show', S.length > 0 && y > S[1].top - H * 0.4 && y < S[2].top - H * 0.55);
}
let lastPre = '';
function prefetchAhead(st) {
  const plan = st.plan + 1, key = plan + '|' + film.scent;
  if (key === lastPre) return; lastPre = key;
  for (let p = plan; p <= Math.min(5, plan + 1); p++) preloadPlan(p, film.scent, 3);
  for (let j = plan; j <= Math.min(4, plan + 1); j++) preloadPlan('T' + j, film.scent, 3);
}
function preloadPlan(plan, scent, pr) {
  const n = FILM[film.dev].n[plan];
  const order = []; for (let i = 0; i < n; i += 1) order.push(i);
  order.sort((a, b) => (a % 8 === 0 ? 0 : 1) - (b % 8 === 0 ? 0 : 1) || a - b); // coarse pass first (every 8th frame, about 90 px apart)
  return Promise.all(order.map(i => want(fkey(plan, i, scent), pr)));
}
function onFrameLoaded() {
  if (film.bgTotal) { const f = Math.min(1, film.loaded / film.bgTotal); $('#progBar').style.width = (f * 100).toFixed(1) + '%'; $('#prog').classList.toggle('on', f < 1); }
}

/* scent switch: new frames fade in over the old ones */
onScent = (id) => {
  if (!film.ready) { film.scent = id; film.prev = id; return; }
  if (id === film.scent) return;
  film.prev = film.mix < 1 ? film.prev : film.scent; film.scent = id; film.mix = REDUCED_MOTION ? 1 : 0; film.dirty = true;
  const st = film.st || compute(scrollY); const plan = Math.min(3, st.plan + 1);
  // the frames of the current plan first, then the rest of the three per-scent plans
  const cur = PER_SCENT[plan] ? preloadPlan(plan, id, 0) : Promise.resolve();
  cur.then(() => { for (const p of [1, 2, 3]) if (p !== plan) preloadPlan(p, id, 4); for (const j of [1, 2, 3]) preloadPlan('T' + j, id, 5); });
  if (!REDUCED_MOTION) { film.mix = 0; }
};

/* ---------------- scroll, boot ---------------- */
function anchorY(el, id) {
  let y = el.getBoundingClientRect().top + scrollY;
  if (id === '#anatomy' || id === '#notes') y += innerHeight * 0.16;
  if (id === '#scents') y += innerHeight * 0.24;
  if (id === '#set') y -= innerHeight * 0.1;
  return y;
}
function initScroll() {
  if (!REDUCED && !COARSE && typeof Lenis !== 'undefined') lenis = new Lenis({ lerp: 0.15, smoothWheel: true });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const el = $(id); if (!el) return;
    e.preventDefault();
    const y = anchorY(el, id);
    lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
  }));
}
function initMenu() {
  const btn = $('#menuBtn'), nav = $('#mainNav'); if (!btn || !nav) return;
  const set = open => { document.body.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => set(!document.body.classList.contains('menu-open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  addEventListener('resize', () => { if (innerWidth > 900) set(false); });
}
function relayout() {
  const old = film.secs, y = scrollY; let k = 0, fr = 0;
  if (old.length) { old.forEach((s_, i) => { if (y >= s_.top) k = i; }); fr = (y - old[k].top) / Math.max(1, old[k].bottom - old[k].top); }
  setLayoutVars(true); sizeCanvas(); measure(); film.dirty = true;
  if (old.length) { const n = film.secs[k], ny = n.top + fr * (n.bottom - n.top); if (Math.abs(ny - y) > 2) { lenis ? lenis.scrollTo(ny, { immediate: true }) : scrollTo(0, ny); film.sy = ny; } }
}
async function boot() {
  initScroll();
  initMenu();
  film.scent = film.prev = state.scent;
  document.documentElement.classList.add('gl-ok'); document.documentElement.classList.remove('gl-try');
  sizeCanvas();
  const bar = $('#loaderBar'), txt = $('#loaderT'), loader = $('#loader');
  const first = [];
  const n1 = FILM[film.dev].n[1];
  // the loader waits for the first room only (hero): every third frame, the rest fills in
  const jobs = []; for (let i = 0; i < n1; i++) jobs.push(i);
  jobs.sort((a, b) => (a % 3 ? 1 : 0) - (b % 3 ? 1 : 0) || a - b);
  let done = 0; const need = Math.ceil(n1 / 3) + 1;
  const hold = Promise.all(jobs.map(i => want(fkey(1, i, film.scent), 0).then(() => { done++; bar.style.width = Math.min(100, done / need * 100) + '%'; })));
  await Promise.race([Promise.all(jobs.slice(0, need).map(i => want(fkey(1, i, film.scent), 0))), new Promise(r => setTimeout(r, 9000))]);
  film.ready = true;
  measure(); film.dirty = true;
  { let ry = null; try { ry = sessionStorage.getItem('vael-y'); sessionStorage.removeItem('vael-y'); } catch (e) {}
    if (ry != null && !location.hash) { const ny = parseFloat(ry) * Math.max(1, document.documentElement.scrollHeight - innerHeight); if (isFinite(ny)) { scrollTo(0, ny); film.sy = scrollY; } } }
  { const h = location.hash, el = h.length > 1 && /^#[\w-]+$/.test(h) ? $(h) : null; if (el) { scrollTo(0, anchorY(el, h)); film.sy = scrollY; } }
  loader.classList.add('done'); txt.textContent = 'Ready';
  setTimeout(() => { loader.hidden = true; }, 700);
  // the rest in the background: first frame of every room, then the room ahead, then everything of this scent
  film.bgTotal = 1;
  const bg = async () => {
    const fk = []; for (let p = 1; p <= 5; p++) fk.push(want(fkey(p, 0, film.scent), 1));
    await Promise.all(fk);
    const list = [];
    for (const p of [2, 3, 4, 5]) list.push(preloadPlan(p, film.scent, 2 + p));
    for (const j of [1, 2, 3, 4]) list.push(preloadPlan('T' + j, film.scent, 3 + j));
    film.bgTotal = Object.values(FILM[film.dev].n).reduce((a, b) => a + b, 0);
    await Promise.all(list);
    $('#prog').classList.remove('on');
    // the other two scents: only when the browser is idle
    const idle = window.requestIdleCallback || (f => setTimeout(f, 2500));
    idle(() => { for (const id of IDS) if (id !== film.scent) preloadPlan(1, id, 9); });
  };
  bg();
  let t0 = performance.now();
  const loop = now => { const dt = Math.min(0.1, (now - t0) / 1000); t0 = now; if (lenis) lenis.raf(now); render(dt); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  let rt, lastW = innerWidth;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => {
    const dev = matchMedia('(max-width:700px)').matches ? 'm' : 'd';
    if (dev !== film.dev) { try { sessionStorage.setItem('vael-y', String(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))); } catch (e) {} location.reload(); return; }
    if (innerWidth <= 900 && innerWidth === lastW) return; // phone toolbar showing or hiding: keep the scene where it is
    lastW = innerWidth; relayout();
  }, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => relayout());
  addEventListener('load', () => relayout());
  window.__vael = { film, state, compute: y => compute(y) };
}
if (document.readyState === 'complete' || document.readyState === 'interactive') boot(); else addEventListener('DOMContentLoaded', boot);
