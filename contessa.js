// Contessa, the bird who carries the letters for Dear Whoever.
//
// She flies in after a while, sits on something, and ignores the first tap. Once the
// visitor goes back to browsing she fetches a letter from behind the header pill, and
// from then on a tap opens the mail club.
//
// She lives entirely in this file: index.html only loads it. From that page she uses
// `cart`, `overlayOpen` and visitClub(), and she stays away from legal pages, the open
// bag, and anything you can buy, share or type in. She stores nothing on the device (the
// cookie page promises that), so "one visit" is kept in memory: a reload, or coming back
// from the mail club, does not bring her again. Add ?contessa to the address to call her.
(() => {
'use strict';

// ── What you may want to change ──────────────────────────────────────────────
const ARRIVE_AFTER = 25;     // seconds of looking around before she comes
const ARRIVE_MOVED = 5;      // seconds after someone opens a second section, if that is sooner
const FETCH_AFTER  = 6;      // seconds after the first tap, if nobody scrolls or taps before
const STAYS        = 80;     // seconds she waits to be noticed before she leaves
const STAYS_LETTER = 120;    // the same, once she has the letter
const CLUB_URL     = '/dear-whoever/';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const smooth = t => t * t * (3 - 2 * t);

// ── The drawing ──────────────────────────────────────────────────────────────
// Traced from the character sheet. One unit is one pixel of the sheet's large pose; she
// faces right and her heels stand at (160, 276).
const G = '#03482f', C = '#f45b43', S = '#7a3526', O = '#e58b3d', W = '#fffaf2';
const FX = 160, FY = 276;
const boot = 'M-7 -4 L8 -4 L10 12 L15 13 C17 24 24 31 34 35 C39 37 40 43 35 44 L17 44 L8 33 L8 43 L0 44 C-1 34 -4 26 -4 15 L-6 13 Z';
const star = (x, y, r) => `<path d="M${x} ${y - r}Q${x + r * .18} ${y - r * .18} ${x + r * .8} ${y}Q${x + r * .18} ${y + r * .18} ${x} ${y + r}Q${x - r * .18} ${y + r * .18} ${x - r * .8} ${y}Q${x - r * .18} ${y - r * .18} ${x} ${y - r}Z" fill="${W}"/>`;

const ART = `
<svg class="ct-svg" viewBox="0 0 310 285" aria-hidden="true" focusable="false">
<g data-p="flip"><g data-p="all" fill="none" stroke="${G}" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round">
  <g data-p="stand">
    <g data-p="legB"><g stroke="${W}"><path d="M0 -8 L0 14" stroke-width="19"/><path transform="translate(0 16)" d="${boot}" stroke-width="10"/></g><path d="M0 -14 L0 14" stroke-width="12"/><path transform="translate(0 16)" d="${boot}" fill="${G}" stroke-width="2"/></g>
    <g data-p="legF"><g stroke="${W}"><path d="M0 -8 L0 14" stroke-width="19"/><path transform="translate(0 16)" d="${boot}" stroke-width="10"/></g><path d="M0 -14 L0 14" stroke-width="12"/><path transform="translate(0 16)" d="${boot}" fill="${G}" stroke-width="2"/></g>
    <g data-p="body">
      <path d="M150 90 L128 122 L90 171 L54 136 C46 126 33 127 31 137 C30 142 32 146 34 148 C25 144 17 152 19 161 C20 165 21 167 23 168 C13 165 8 172 11 181 C20 204 66 226 125 230 C178 233 226 208 229 160 C230 148 229 138 225 126 L200 90 Z" fill="${W}" stroke="none"/>
      <path d="M132 116 L90 171 L81 181 M90 171 L54 136 C46 126 33 127 31 137 C30 146 42 153 52 164 M34 148 C25 144 17 152 19 161 C21 169 33 173 43 181 M23 168 C13 165 8 172 11 181 C20 204 66 226 125 230 C178 233 226 208 229 160 C230 148 229 138 225 126"/>
    </g>
  </g>
  <g data-p="fly">
    <path data-p="wingB" fill="${W}"/>
    <path d="M132 96 C96 108 74 126 62 150 C40 152 10 150 -6 154 C-22 157 -24 168 -14 173 C-28 176 -28 190 -14 192 C-24 198 -20 211 -4 208 C-8 218 4 224 18 219 C40 214 60 204 76 199 C100 207 150 204 180 172 C202 148 214 128 213 108 L180 80 Z" fill="${W}" stroke="none"/>
    <path d="M134 104 C104 112 78 128 62 150 C40 152 10 150 -6 154 C-22 157 -22 171 -12 173 C-4 175 4 176 14 176 M-14 173 C-28 176 -28 190 -14 192 C-4 193 6 191 16 189 M-14 192 C-24 198 -20 211 -4 208 C-8 218 4 224 18 219 C40 214 60 204 76 199 C100 207 150 204 180 172 C202 148 214 128 213 108"/>
    <path data-p="wingF" fill="${W}"/>
  </g>
  <g data-p="head">
    <g data-p="letter">
      <path d="M218 73 L283 50 L300 97 L236 115 Z" fill="${W}"/>
      <path d="M224 76 L262 84 L281 56" stroke-width="2" opacity=".35"/>
      <path d="M262 92 C254 88 248 82 251 76 C254 71 260 73 261 77 C262 72 268 70 270 75 C272 81 267 87 262 92 Z" fill="${G}" stroke-width="1"/>
    </g>
    <g data-p="face">
      <path d="M160 19 C192 14 215 36 219 60 C223 78 220 98 211 110 L150 92 Z" fill="${W}" stroke="none"/>
      <path d="M160 19 C188 15 209 30 215 50 M217 70 C221 84 219 98 213 107"/>
      <g data-p="eyes" opacity="0">
        <path d="M168 41 Q180 32 192 42 Q181 52 168 41 Z" fill="#fff" stroke-width="3"/><circle data-p="pupil" cx="183" cy="42" r="4.6" fill="${G}" stroke="none"/>
        <path d="M165 40 Q180 30 194 41" stroke-width="5"/><path d="M165 40 L159 35 M169 36 L165 30" stroke-width="3"/>
        <path data-p="brow" d="M168 27 Q180 18 192 26" stroke-width="4"/>
        <path d="M207 42 Q212 36 217 44 Q213 49 207 42 Z" fill="#fff" stroke-width="3"/><circle cx="213" cy="43" r="3" fill="${G}" stroke="none"/>
      </g>
      <path d="M165 19 C139 22 121 45 115 78 C110 105 108 122 99 139 C113 137 127 122 145 116 C165 110 186 112 206 115 C210 111 208 108 203 106 C180 97 160 84 155 63 C151 47 153 32 165 19 Z" fill="${C}" stroke="none"/>
      <path d="M165 19 C139 22 121 45 115 78 C110 105 108 122 99 139 C113 137 127 122 145 116 C165 110 186 112 206 115" stroke="${S}" stroke-width="3.6"/>
      <g data-p="hoop"><path d="M153 107 C141 111 142 135 156 136 C171 136 172 112 160 107" stroke-width="8.6"/><path d="M153 107 C141 111 142 135 156 136 C171 136 172 112 160 107" stroke="${W}" stroke-width="2.6"/></g>
      <g fill="${C}" stroke="${S}" stroke-width="3.6">
        <path d="M216 104 L223 92 L225 110 Z"/>
        <g data-p="tie"><path d="M210 118 C196 125 191 142 200 157 C212 150 217 134 214 118 Z"/><path d="M216 117 C222 134 231 142 241 146 C243 133 233 118 220 111 Z"/></g>
        <circle cx="212" cy="111" r="8"/>
      </g>
      <g data-p="beak"><path d="M207 58 C213 55 224 58 232 64 C225 71 215 76 208 73 C202 69 202 62 207 58 Z" fill="${O}" stroke-width="4"/><path data-p="mouth" d="M207 67 C214 65 222 65 230 64" stroke-width="3"/></g>
      <g data-p="shades">
        <path d="M147 48 C158 42 186 40 201 51 Q205 47 209 48 C209 37 216 28 227 24 C233 31 233 45 226 57 C219 58 213 55 209 50 Q205 50 201 54 C202 64 194 72 180 72 C165 72 153 62 147 48 Z" fill="${W}" stroke-width="4.2"/>
        <path d="M157 52 C168 47 188 47 196 55 C193 63 184 67 177 66 C168 64 161 59 157 52 Z M213 47 C214 40 220 34 226 32 C228 40 226 48 222 53 C218 53 215 51 213 47 Z" fill="${G}" stroke="none"/>
      </g>
    </g>
    <g data-p="back" opacity="0">
      <path d="M124 44 L112 34 C107 45 110 60 121 66 Z" fill="${G}" stroke-width="3"/>
      <path d="M124 58 C113 56 102 61 94 68 C103 74 115 78 124 76 Z" fill="${O}" stroke-width="4"/><path d="M96 68 L122 67" stroke-width="3"/>
      <path d="M175 19 C148 19 128 42 121 70 C115 96 110 112 101 126 C116 126 130 113 152 114 C176 116 192 130 212 137 C221 139 227 134 228 126 C233 104 234 84 228 64 C221 38 201 19 175 19 Z" fill="${C}" stroke="${S}" stroke-width="3.6"/>
      <path d="M196 34 C208 46 214 62 215 80" stroke="${S}" stroke-width="2.4" opacity=".45"/>
    </g>
  </g>
  <g data-p="arm" opacity="0">
    <g data-p="cup"><g data-p="steam" stroke-width="3"><path d="M237 70 q-6 -7 0 -14 t0 -14"/><path d="M250 70 q-6 -7 0 -14 t0 -10"/></g>
      <path d="M224 80 L264 80 C264 98 256 111 244 111 C232 111 225 98 224 80 Z" fill="${W}" stroke-width="4.4"/><path d="M229 87 L259 87" stroke-width="3" opacity=".3"/></g>
    <path d="M197 199 C226 202 256 168 262 116 C262 106 254 102 250 110 C249 100 240 101 240 111 C235 104 228 109 231 118 C233 140 220 160 196 168" fill="${W}"/>
  </g>
  <g data-p="marks" stroke-width="4">
    <g data-m="hey"><path d="M236 18 L240 2 M249 23 L261 10 M255 36 L271 32"/></g>
    <g data-m="huff"><path d="M240 -4 Q242 8 231 11 M252 -2 Q250 9 262 13 M239 30 Q242 20 231 19 M252 30 Q250 21 262 21"/></g>
    <g data-m="bang"><path d="M246 -14 L245 8" stroke-width="7"/><circle cx="244" cy="21" r="2" stroke-width="5"/></g>
    <g data-m="shine" stroke-width="3.4">${star(250, 6, 15)}${star(275, 27, 10)}</g>
    <g data-m="heart"><path d="M252 22 C240 14 233 5 238 -3 C243 -9 250 -5 252 1 C254 -6 263 -9 267 -2 C270 6 262 15 252 22 Z" fill="${G}"/></g>
    <g data-m="dots"><circle cx="240" cy="14" r="2"/><circle cx="254" cy="12" r="2"/><circle cx="268" cy="10" r="2"/></g>
  </g>
</g></g></svg>`;

const css = document.createElement('style');
css.textContent = `
#contessa { position:fixed; left:0; top:0; width:0; height:0; z-index:525; pointer-events:none; visibility:hidden; }
#contessa.here { visibility:visible; }
#contessa .ct-svg { position:absolute; overflow:visible; display:block; }
#contessa.dark .ct-svg { filter:drop-shadow(0 0 1px #fffaf2) drop-shadow(0 0 1px #fffaf2); }
#contessa button { position:absolute; background:none; border:0; padding:0; margin:0; border-radius:40%;
  pointer-events:auto; cursor:inherit; -webkit-tap-highlight-color:transparent; touch-action:manipulation; }
#contessa button:focus { outline:none; }
#contessa button:focus-visible { outline:2px solid ${G}; outline-offset:2px; }
#contessa [data-m] { opacity:0; transition:opacity .16s ease; }
#contessa [data-m].on { opacity:1; }
#contessa [data-p=marks] { filter:drop-shadow(0 0 1px ${W}) drop-shadow(0 0 1px ${W}); }
#ct-post { position:fixed; left:0; top:0; z-index:100001; pointer-events:none; }
#ct-post svg { display:block; overflow:visible; }
@media (pointer:fine) { #contessa button { cursor:none; } }`;
document.head.append(css);

const host = document.createElement('div');
host.id = 'contessa';
host.innerHTML = `${ART}<button type="button" tabindex="-1"></button>`;
document.body.append(host);
const svg = host.querySelector('svg'), btn = host.querySelector('button');
const part = {}; host.querySelectorAll('[data-p]').forEach(e => { part[e.dataset.p] = e; });
const mark = name => host.querySelectorAll('[data-m]').forEach(e => e.classList.toggle('on', e.dataset.m === name));

// A wing is a handful of points moved one by one, so the ink keeps its width all the way
// through the beat instead of thinning as a squashed drawing would.
const WING = [[150,92],[122,60],[88,8],[62,-24],[46,-32],[36,-20],[44,-4], [30,-14],[14,-6],[20,14],[28,24], [12,18],[0,32],[8,48],[20,56], [6,56],[0,70],[8,84],[28,104],[44,126],[72,146]];
function wing(k, dx, dy){
  // k: 1 is up, -1 is down. It swings back round the shoulder, and the tip lags behind.
  const q = WING.map(([x, y]) => {
    const rx = x - 128, ry = y - 112, far = clamp(Math.hypot(rx, ry) / 170, 0, 1);
    const a = -(1 - k) / 2 * 1.62 * mix(.72, 1.06, far), s = 1 - .16 * (1 - Math.abs(k)), c = Math.cos(a) * s, d = Math.sin(a) * s;
    return [(128 + rx * c - ry * d + dx).toFixed(1), (112 + rx * d + ry * c + dy).toFixed(1)]; });
  const p = i => q[i].join(' ');
  return `M${p(0)} Q${p(1)} ${p(2)} C${p(3)} ${p(4)} ${p(5)} Q${p(5)} ${p(6)} C${p(7)} ${p(8)} ${p(9)} L${p(10)} C${p(11)} ${p(12)} ${p(13)} L${p(14)} C${p(15)} ${p(16)} ${p(17)} Q${p(18)} ${p(19)} ${p(20)}`;
}

// ── Pose: everything that can move, and where it is heading ──────────────────
const NOW = {}, AIM = {}, REST = { head:0, hx:0, hy:0, shades:0, eyes:0, arm:0, cup:1, armY:0, lean:0, sit:0, legB:0, legF:0, tie:0, beat:0 };
Object.assign(NOW, REST); Object.assign(AIM, REST);
const SPEED = { head:10, shades:9, eyes:14, arm:9, lean:8, legF:22, legB:22, sit:9 };
const me = { x:-300, y:-300, face:1, turn:1, size:.34, sizeAim:.34, rot:0, squash:1, sv:0, flying:false, back:false, letter:false, mode:'stand', clip:0, z:525, alpha:1 };
const settle = () => { Object.assign(AIM, REST); mark(null); me.back = false; };
const bump = v => { me.sv += v; };

const T = (e, s) => e.setAttribute('transform', s);
function draw(t, dt){
  for (const k in NOW) NOW[k] += (AIM[k] - NOW[k]) * (1 - Math.exp(-dt * (SPEED[k] || 10)));
  me.size += (me.sizeAim - me.size) * (1 - Math.exp(-dt * 6));
  me.turn += (me.face - me.turn) * (1 - Math.exp(-dt * 16));
  me.sv += ((1 - me.squash) * 420 - me.sv * 17) * dt; me.squash = clamp(me.squash + me.sv * dt, .62, 1.3);
  const u = me.size, breath = calm || me.flying ? 0 : Math.sin(t * 2.3) * .008;
  svg.style.width = 310 * u + 'px'; svg.style.height = 285 * u + 'px'; svg.style.left = -FX * u + 'px'; svg.style.top = -FY * u + 'px';
  host.style.transform = `translate3d(${me.x.toFixed(2)}px,${me.y.toFixed(2)}px,0)`;
  host.style.opacity = me.alpha; host.style.zIndex = me.z;
  const f = Math.abs(me.turn) < .12 ? .12 * (me.face) : me.turn;
  T(part.flip, `translate(${FX} 0) scale(${f.toFixed(3)} 1) translate(${-FX} 0)`);
  // clip: only what is to the right of this line shows, for looking round the end of the pill
  svg.style.clipPath = me.clip ? (me.face > 0 ? `inset(-200% -200% -200% ${me.clip * u}px)` : `inset(-200% ${(310 - (2 * FX - me.clip)) * u}px -200% -200%)`) : '';
  const sy = me.squash + breath, sx = 1 + (1 - me.squash) * .55 - breath * .6;
  if (me.flying) {
    T(part.all, `rotate(${me.rot.toFixed(2)} 150 120) translate(${FX} ${FY}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-FX} ${-FY})`);
    const k = NOW.beat;
    part.wingF.setAttribute('d', wing(k, 0, 0)); part.wingB.setAttribute('d', wing(clamp(k * .92 + .08, -1, 1), 34, 2));
  } else {
    T(part.all, `translate(${FX} ${FY + NOW.sit * 46}) rotate(${(NOW.lean + me.rot).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-FX} ${-FY})`);
    T(part.legB, `translate(122 230) rotate(${(10 + NOW.legB).toFixed(1)})`); T(part.legF, `translate(172 230) rotate(${(-4 + NOW.legF).toFixed(1)})`);
  }
  part.stand.style.display = me.flying || me.mode === 'head' ? 'none' : ''; part.fly.style.display = me.flying ? '' : 'none';
  const legs = NOW.sit > .5 ? 'none' : ''; part.legB.style.display = part.legF.style.display = legs;
  T(part.head, `translate(${NOW.hx.toFixed(2)} ${NOW.hy.toFixed(2)}) rotate(${NOW.head.toFixed(2)} 168 112)`);
  part.face.setAttribute('opacity', me.back ? 0 : 1); part.back.setAttribute('opacity', me.back ? 1 : 0);
  part.letter.style.display = me.letter && !me.back ? '' : 'none';
  T(part.shades, `translate(${(NOW.shades * 1).toFixed(2)} ${(NOW.shades * 13).toFixed(2)}) rotate(${(NOW.shades * 7).toFixed(2)} 205 52)`);
  part.eyes.setAttribute('opacity', NOW.eyes.toFixed(2)); T(part.brow, `translate(0 ${(-NOW.eyes * 3 + 3).toFixed(1)})`);
  T(part.tie, `rotate(${(NOW.tie + (me.flying ? 24 + Math.sin(t * 13) * 7 : Math.sin(t * 1.7) * 2)).toFixed(2)} 212 111)`);
  T(part.hoop, `rotate(${(-NOW.head * .9 + (me.flying ? 16 : 0)).toFixed(2)} 156 107)`);
  const a = clamp(NOW.arm, 0, 1); part.arm.setAttribute('opacity', a > .06 ? 1 : 0);
  T(part.arm, `translate(0 ${NOW.armY.toFixed(1)}) rotate(${((1 - a) * 62).toFixed(2)} 197 184) translate(197 184) scale(${mix(.45, 1, a).toFixed(3)}) translate(-197 -184)`);
  part.cup.style.display = AIM.cup > .5 ? '' : 'none';
  if (AIM.cup > .5) part.steam.setAttribute('opacity', (.5 + Math.sin(t * 3) * .4).toFixed(2));
  const head = me.mode === 'head', bw = Math.max(44, (head ? 96 : 196) * u), bh = Math.max(44, (head ? 130 : 262) * u), cx = (head ? 44 : -14) * u * me.face, cy = (head ? 72 : 145) * u - FY * u;
  btn.style.width = bw + 'px'; btn.style.height = bh + 'px'; btn.style.left = cx - bw / 2 + 'px'; btn.style.top = cy - bh / 2 + 'px';
}
// ── Time ─────────────────────────────────────────────────────────────────────
// Her own clock: it stops while the tab is in the background, so she never arrives, or
// gives up waiting, in a tab nobody is looking at.
let now = 0, last = 0, raf = 0, job = 0, waits = [];
class Changed extends Error {}
const wait = s => { const id = job; return new Promise((ok, no) => waits.push({ at: now + s, id, ok, no })); };
const until = test => { const id = job; return new Promise((ok, no) => waits.push({ test, id, ok, no })); };
// one thing at a time: starting something new drops whatever she was doing
function begin(fn){ job++; settleWaits(); fn().catch(e => { if (!(e instanceof Changed)) { console.warn('Contessa', e); gone(); } }); }
function settleWaits(){
  const mine = waits; waits = [];
  for (const w of mine) { if (w.id !== job) w.no(new Changed()); else if (w.test ? w.test() : now >= w.at) w.ok(); else waits.push(w); }
}
function frame(ms){
  raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms; now += dt;
  if (host.classList.contains('here')) { watch(); follow(); draw(now, dt); }
  settleWaits();
}

// ── Where she may sit ────────────────────────────────────────────────────────
const pageBag  = () => { try { return cart.length > 0; } catch (e) { return false; } };
const surface  = () => document.querySelector('.page-overlay.open') || null;
const busy     = () => !!document.querySelector('#legal-overlay.open, .drawer.open, .scrim.open') || $('#museo-veil')?.classList.contains('on');
const KEEP_OFF = '.btn-primary, .btn-ghost, .ov-share, .ov-close, #consent, input, select, textarea, .nl, .commission-link, .chip-clear, .pdp-title, .pdp-price, .pdp-stock, .about-scroll p, .toast, .s-price, .site-foot a';
const PERCH    = '.pl, .g-thumb, .s-media, .chip, .pdp-shot, .land-ind span, .gallery-title';
const pill     = () => $('#island').getBoundingClientRect();
const small    = () => innerWidth < 700;
const baseSize = () => small() ? .34 : .42;
const seen     = r => r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;

function clear(x, y, size){
  const w = 98 * size * 1.05, box = { l: x - w * 1.5, r: x + w * 1.5, t: y - 270 * size, b: y - 3 };
  const p = pill(); if (box.t < p.bottom + 4 && box.l < p.right + 20 && box.r > p.left - 20) return false;
  if (box.t < 6 || y > innerHeight + 2) return false;
  for (const e of document.querySelectorAll(KEEP_OFF)) {
    if (e.closest('.page-overlay') && !e.closest('.page-overlay.open')) continue;
    if (!e.closest('.page-overlay') && surface() && !e.matches('#consent, .toast')) continue;
    const r = e.getBoundingClientRect(); if (seen(r) && r.left < box.r && r.right > box.l && r.top < box.b && r.bottom > box.t) return false;
  }
  return true;
}
// a perch answers where it is right now, or null once it can no longer be sat on
function onTop(el, at){
  const home = surface(), size = baseSize();
  return { kind: 'top', at: () => {
    if (!el.isConnected || surface() !== home) return null;
    const r = el.getBoundingClientRect(); if (!seen(r)) return null;
    const x = r.left + r.width * at, y = r.top + 2;
    return x > 50 && x < innerWidth - 50 && y > 270 * size + 8 && y < innerHeight ? { x, y } : null;
  } };
}
const floor = at => { const home = surface(); return { kind: 'floor', at: () => surface() === home ? { x: innerWidth * at, y: innerHeight - 1 } : null }; };
const side  = (dir, at) => { const home = surface(); return { kind: 'side', face: dir, at: () => surface() !== home ? null : { x: dir > 0 ? 40 * baseSize() : innerWidth - 40 * baseSize(), y: innerHeight * at } }; };
const pillEnd = dir => { const home = surface(); return { kind: 'pill', face: dir, at: () => { if (surface() !== home) return null; const r = pill();
  return { x: dir > 0 ? r.right + 2 : r.left - 2, y: r.top + r.height / 2 + 208 * .32 }; } }; };

function choose(not){
  const s = surface(), root = s || document, out = [];
  for (const el of root.querySelectorAll(PERCH)) {
    if (!s && el.closest('.page-overlay')) continue;
    const r = el.getBoundingClientRect(); if (!seen(r)) continue;
    const p = onTop(el, r.width < 130 ? .5 : rnd(.2, .8)), a = p.at();
    if (a && clear(a.x, a.y, baseSize())) out.push(p);
  }
  if (s && !$('#progress-wrap')?.matches('.never')) { const f = floor(rnd(.2, .8)), a = f.at(); if (clear(a.x, a.y, baseSize())) out.push(f); }
  // the edges and the pill are always there, and now and then the best seat anyway
  const sides = [side(1, rnd(.45, .8)), side(-1, rnd(.45, .8))].filter(p => { const a = p.at(); return clear(a.x + p.face * 30, a.y, baseSize()); });
  const ends = !$('#island').classList.contains('open') && innerWidth > 330 && !s ? [pillEnd(1), pillEnd(-1)] : [];
  const far = p => { const a = p.at(); return !not || Math.hypot(a.x - not.x, a.y - not.y) > Math.min(innerWidth, innerHeight) * .28; };
  const tops = out.filter(far), rest = [...sides, ...ends].filter(far), roll = Math.random();
  if (tops.length && (roll < .68 || !rest.length)) return pick(tops);
  if (rest.length) return pick(rest);
  // nowhere free (a page full of text): the end of the pill, where nothing else is
  return tops[0] || out[0] || sides[0] || (s && s.querySelector('.ov-share') ? side(pick([1, -1]), .6) : pillEnd(-1));
}

// ── Flying ───────────────────────────────────────────────────────────────────
let perch = null, path = null, state = 'away', bored = 0;
function follow(){
  if (path) {
    const p = path; p.t = Math.min(1, p.t + (now - p.last) / p.dur); p.last = now;
    const to = p.to() || p.end; p.end = to;
    const e = p.t < .5 ? mix(p.t, smooth(p.t), .6) : mix(p.t, smooth(p.t), .85), i = 1 - e;
    const x = i*i*i*p.a.x + 3*i*i*e*p.b.x + 3*i*e*e*(to.x + p.cx) + e*e*e*to.x, y = i*i*i*p.a.y + 3*i*i*e*p.b.y + 3*i*e*e*(to.y + p.cy) + e*e*e*to.y;
    const vx = x - me.x, vy = y - me.y; me.x = x; me.y = y;
    if (Math.abs(vx) > .4 && p.t < .9) me.face = vx > 0 ? 1 : -1;
    const tilt = clamp(Math.atan2(vy, Math.abs(vx) + .6) * 40, -24, 20) * (p.t > .82 ? (1 - p.t) / .18 : 1) - (p.t > .8 ? 10 * Math.sin((p.t - .8) / .2 * Math.PI) : 0);
    me.rot += (tilt - me.rot) * .12;
    // she beats hard to climb and to brake, and glides when she can
    const work = clamp((vy < 0 ? .9 : .35) + (p.t < .2 || p.t > .78 ? .6 : 0), .3, 1);
    p.phase += (now - (p.lt ?? now)) * mix(9, 17, work); p.lt = now;
    NOW.beat = AIM.beat = mix(.1, Math.sin(p.phase), mix(.45, 1, work));
    if (p.grow) me.size = me.sizeAim = mix(p.grow, p.size, smooth(p.t));
    if (p.t >= 1) { path = null; p.done = true; }
  } else if (perch && !me.flying) {
    const a = perch.at();
    if (a) { me.x = a.x; me.y = a.y; perch.lost = false; } else perch.lost = true;
  }
}
async function fly(to, o = {}){
  if (calm) { await blink(() => { me.x = to().x; me.y = to().y; }); return; }
  const a = { x: me.x, y: me.y }, z = to(), d = Math.hypot(z.x - a.x, z.y - a.y), lift = o.lift ?? rnd(60, 170);
  me.flying = true; me.mode = 'stand'; me.clip = 0; me.z = o.z || 525; perch = null; me.back = false; mark(null);
  Object.assign(AIM, REST);
  const p = path = { a, t: 0, last: now, phase: 0, end: z, to, dur: o.dur || clamp(d / 260, 1.2, 3.4), grow: o.grow, size: o.size || baseSize(),
    b: { x: a.x + (z.x - a.x) * rnd(.1, .4) + rnd(-90, 90), y: Math.min(a.y, innerHeight) - lift }, cx: (a.x < z.x ? -1 : 1) * rnd(50, 130), cy: -(o.drop ?? rnd(50, 120)) };
  if (!o.grow) me.sizeAim = p.size;
  await until(() => p.done);
}
async function blink(change){
  for (let i = 1; i >= 0; i -= .2) { me.alpha = i; await wait(.03); } change(); for (let i = 0; i <= 1; i += .2) { me.alpha = i; await wait(.03); } me.alpha = 1;
}
async function takeOff(){ if (calm || me.flying) return; mark(null); me.back = false; Object.assign(AIM, REST); if (me.mode === 'head') return; me.sv = -5; await wait(.16); }
function land(p){
  perch = p; me.flying = false; me.rot = 0; me.squash = calm ? 1 : .8; me.z = p.kind === 'pill' ? 499 : 525; settle();
  Object.assign(NOW, { sit: 0, arm: 0 });
  if (p.kind === 'pill') { me.mode = 'head'; me.clip = 152; me.size = me.sizeAim = .32; }
  else { me.mode = 'stand'; me.clip = 0; me.sizeAim = baseSize(); }
  if (p.face) me.face = p.face; else me.face = me.x > innerWidth * .62 ? -1 : me.x < innerWidth * .38 ? 1 : me.face;
  if (p.kind === 'side') { AIM.lean = NOW.lean = 0; AIM.lean = 13; AIM.sit = NOW.sit = 1; }
  if (calm) me.turn = me.face;
}
async function moveTo(p, o){ await takeOff(); await fly(() => p.at(), o); if (!p.at()) return moveTo(choose(), o); land(p); await wait(.45); }

// ── What she does with herself ───────────────────────────────────────────────
const upright = () => perch && perch.kind !== 'side' && perch.kind !== 'pill';
const base = () => { Object.assign(AIM, REST, perch && perch.kind === 'side' ? { lean: 13, sit: 1 } : {}); mark(null); me.back = false; };
const ACTS = {
  async coffee(){ AIM.arm = 1; AIM.cup = 1; await wait(1.1); AIM.head = 7; AIM.hx = 3; await wait(.9); AIM.head = -4; AIM.hx = 0; await wait(.8); AIM.head = 7; await wait(.8); AIM.head = -7; mark('shine'); await wait(.9); },
  async shades(){ AIM.cup = 0; AIM.armY = -34; AIM.arm = 1; await wait(.4); AIM.shades = .25; await wait(.25); AIM.shades = -.08; AIM.head = -6; mark('hey'); await wait(.7); },
  async peer(){ AIM.shades = 1; AIM.eyes = 1; AIM.head = 5; await wait(1.5); AIM.head = -5; AIM.shades = 0; AIM.eyes = 0; await wait(.5); },
  async tap(){ mark('dots'); for (let i = 0; i < 7; i++) { AIM.legF = -20; await wait(.14); AIM.legF = 0; await wait(.17); } },
  async strut(){ AIM.head = -9; for (let i = 0; i < 4; i++) { AIM.lean = i % 2 ? 4 : -4; AIM.legF = i % 2 ? -12 : 10; AIM.legB = i % 2 ? 10 : -12; bump(-1.6); await wait(.24); } },
  async away(){ me.back = true; bump(-1.5); await wait(1.6); me.back = false; bump(-1.5); await wait(.3); },
  async sigh(){ AIM.hy = 5; AIM.head = 10; me.sv = -2.2; mark('dots'); await wait(1.3); },
};
async function idle(){
  const names = perch.kind === 'side' ? ['shades', 'peer', 'sigh', 'coffee'] : perch.kind === 'pill' ? ['peer', 'sigh', 'nod'] : ['coffee', 'shades', 'peer', 'tap', 'strut', 'away', 'sigh'];
  const n = pick(names.filter(x => x !== idle.was)); idle.was = n;
  if (n === 'nod') { AIM.hx = 14; await wait(.6); AIM.hx = -10; await wait(.7); } else await ACTS[n]();
  base();
}
async function nag(i){
  // with the letter in her beak there is no coffee: she wants you to look
  const n = i % 3;
  if (n === 0) for (let k = 0; k < 3; k++) { AIM.head = -12; bump(-3.4); mark('hey'); await wait(.2); AIM.head = 9; await wait(.24); }
  else if (n === 1) { mark('shine'); AIM.shades = 1; AIM.eyes = 1; AIM.head = 4; await wait(1.5); }
  else { mark('heart'); for (let k = 0; k < 4; k++) { AIM.head = k % 2 ? 9 : -9; AIM.lean = (perch.kind === 'side' ? 13 : 0) + (k % 2 ? 3 : -3); await wait(.22); } }
  base();
}

// ── The visit ────────────────────────────────────────────────────────────────
let poked = 0, lastPlace = null, stay = 0, spot = 0;
const label = s => btn.setAttribute('aria-label', s);
const lights = () => host.classList.toggle('dark', document.body.classList.contains('cursor-light') || !!$('#pv-overlay.open'));

function startPoint(){
  const w = innerWidth, h = innerHeight, m = 170;
  return pick([{ x: -m, y: h * rnd(.2, .9) }, { x: w + m, y: h * rnd(.2, .9) }, { x: w * rnd(-.1, .3), y: -40 }, { x: w * rnd(.7, 1.1), y: -40 }, { x: w * rnd(0, .3), y: h + 260 }, { x: w * rnd(.7, 1), y: h + 260 }]);
}
function call(){
  if (state !== 'away' || busy()) return false;
  poked = 0; me.letter = false; me.alpha = calm ? 0 : 1; state = 'arriving'; lights();
  label('Contessa, a bird in sunglasses'); btn.tabIndex = 0;
  begin(async () => {
    const p = choose(), s = startPoint(); Object.assign(me, s, { face: s.x < innerWidth / 2 ? 1 : -1, turn: s.x < innerWidth / 2 ? 1 : -1 });
    host.classList.add('here'); if (!raf) raf = requestAnimationFrame(frame);
    // from far off she starts small, and grows as she comes in
    await fly(() => p.at() || p.end, { dur: rnd(3.2, 4.2), grow: baseSize() * rnd(.45, .8), lift: rnd(-40, 160) });
    if (p.at()) land(p); else await moveTo(choose()); state = 'sitting'; stay = now + STAYS; spot = now + rnd(16, 24); await wait(.5); base(); await lounge();
  });
  return true;
}
async function lounge(){
  for (;;) {
    await wait(rnd(1.4, 3.2));
    if (now > stay) { leave(); return; }
    if (now > spot) { spot = now + rnd(16, 24); await moveTo(choose(me)); }
    else await idle();
  }
}
function leave(){
  state = 'leaving'; begin(async () => {
    if (!me.back && upright() && !calm) { me.back = true; mark('huff'); await wait(.9); }
    await takeOff(); const left = me.x < innerWidth / 2;
    if (calm) { for (let i = 1; i >= 0; i -= .1) { me.alpha = i; await wait(.03); } }
    else await fly(() => ({ x: left ? -220 : innerWidth + 220, y: innerHeight * .15 }), { dur: 2.4 });
    gone();
  });
}
function gone(){ state = 'gone'; job++; path = null; perch = null; host.classList.remove('here'); btn.tabIndex = -1; settleWaits(); if (document.activeElement === btn) btn.blur(); if (window.CONTESSA_GONE) window.CONTESSA_GONE(); }

// first tap: the look, the cold shoulder, and off to sit somewhere else
function snub(){
  poked = 1; state = 'snubbing'; begin(async () => {
    base(); mark('bang'); bump(-4); await wait(.35);
    mark(null); AIM.shades = 1; AIM.eyes = 1; AIM.head = 6; await wait(1.05);
    AIM.shades = 0; AIM.eyes = 0; AIM.head = -14; mark('huff'); await wait(.55);
    if (perch.kind !== 'pill') { me.back = true; bump(-2); await wait(.75); }
    const was = { x: me.x, y: me.y }; await moveTo(choose(was));
    if (perch.kind !== 'pill') me.back = true; state = 'sulking'; touched = false;
    const t = now; await wait(1.8); await until(() => touched || now > t + FETCH_AFTER);
    // let them get going again first, then make the entrance
    if (touched) await wait(.7);
    await fetchLetter();
  });
}
async function fetchLetter(){
  state = 'fetching'; me.back = false; const seat = perch;
  mark('shine'); AIM.head = -8; await wait(.6);
  if (calm) { me.letter = true; }
  else {
    // up behind the pill: her head disappears into it, her boots do not
    const at = () => { const r = pill(); return { x: r.left + r.width / 2 - 2, y: r.top + r.height / 2 + 208 * .33 }; };
    await takeOff(); await fly(() => { const a = at(); return { x: a.x, y: a.y + 46 }; }, { size: .33, lift: 20, drop: -90 });
    me.flying = false; me.rot = 0; me.z = 499; me.mode = 'stand'; me.sizeAim = .33; settle(); me.squash = .9;
    const from = me.y, t0 = now; await until(() => { const k = clamp((now - t0) / .3, 0, 1); const a = at(); me.x = a.x; me.y = mix(from, a.y, smooth(k)); return k >= 1; });
    const isl = $('#island');
    for (let i = 0; i < 9; i++) {
      const s = i % 2 ? 1 : -1; AIM.legF = 34 * s; AIM.legB = -30 * s; AIM.lean = 7 * s; bump(-2.2);
      if (i % 2 === 0 && isl.animate) isl.animate([{ transform: 'translateX(-50%)' }, { transform: `translateX(calc(-50% + ${3 * s}px)) rotate(${1.6 * s}deg)` }, { transform: 'translateX(-50%)' }], { duration: 220 });
      if (i === 5) { AIM.legF = AIM.legB = 0; AIM.lean = 0; await wait(.5); }
      await wait(.17);
    }
    me.letter = true; AIM.legF = AIM.legB = AIM.lean = 0;
    const y1 = me.y, t1 = now; me.z = 525; me.flying = true; mark('shine');
    await until(() => { const k = clamp((now - t1) / .4, 0, 1), h = now - t1; me.x = at().x; me.y = mix(y1, y1 + 54, smooth(k)) + Math.sin(h * 7) * 3 * k; NOW.beat = AIM.beat = Math.sin(h * 15); AIM.head = -10; return h > 1.3; });
  }
  label('Contessa has a letter for you. Open Dear Whoever, the mail club'); state = 'offering';
  // back to the seat she had, if it is still there
  const a = seat && seat.at(); await moveTo(a && seat.kind !== 'pill' && (seat.kind === 'side' || clear(a.x, a.y, baseSize())) ? seat : choose());
  stay = now + STAYS_LETTER; spot = now + rnd(24, 34);
  for (let i = 0; ; i++) {
    await nag(i); await wait(rnd(1.6, 3));
    if (now > stay) { leave(); return; }
    if (now > spot) { spot = now + rnd(24, 34); await moveTo(choose(me)); }
  }
}
function openClub(){ if (window.CONTESSA_OPEN) window.CONTESSA_OPEN(); else if (typeof visitClub === 'function') visitClub(); else location.href = CLUB_URL; }
function deliver(){
  state = 'delivering';
  // with something in the bag the club opens in a new tab, which a browser allows only straight from the tap
  if (pageBag()) { openClub(); leave(); return; }
  if (calm) { openClub(); return; }
  begin(async () => {
    mark('heart'); AIM.head = -14; bump(-5); await wait(.28);
    // the letter leaves her beak and comes up to meet you
    const r = part.letter.getBoundingClientRect(), post = document.createElement('div'); post.id = 'ct-post';
    post.innerHTML = `<svg width="260" height="170" viewBox="0 0 260 170" fill="${W}" stroke="${G}" stroke-width="7" stroke-linejoin="round"><path d="M6 6H254V164H6Z"/><path d="M12 12L130 92L248 12" fill="none" stroke-width="3" opacity=".35"/><path d="M130 124C112 112 100 98 107 86C114 77 126 82 130 92C134 82 146 77 153 86C160 98 148 112 130 124Z" fill="${G}" stroke-width="1"/></svg>`;
    document.body.append(post); me.letter = false;
    const s0 = Math.max(.08, r.width / 290), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, cx = innerWidth / 2, cy = innerHeight / 2, big = Math.min(1.25, innerWidth / 340);
    const k = (x, y, s, a) => `translate(${x - 130}px,${y - 85}px) scale(${s}) rotate(${a}deg)`;
    const full = Math.max(innerWidth / 200, innerHeight / 110) * 1.3;
    const an = post.animate([{ transform: k(x0, y0, s0, -16 * me.face), easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: k(cx, cy, big, 4), offset: .5, easing: 'linear' }, { transform: k(cx, cy, big * 1.03, 0), offset: .68, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: k(cx, cy + 34 * full * .2, full, 0) }], { duration: 1500, fill: 'forwards' });
    mark('shine'); await wait(1.45); openClub(); await wait(1.2); an.cancel(); post.remove(); gone();
  });
}
let touched = false;
btn.addEventListener('click', e => {
  e.preventDefault(); e.stopPropagation();
  if (state === 'offering') deliver();
  else if (state === 'sitting' && !me.flying) snub();
  else if (state === 'sulking') { bump(-2.5); mark('huff'); }
});
// a tap on her is hers: it must not also swipe the page or close what is open
['touchstart', 'touchmove', 'touchend', 'pointerdown'].forEach(n => btn.addEventListener(n, e => e.stopPropagation(), { passive: true }));

// ── Watching the page ────────────────────────────────────────────────────────
let wasBusy = false;
function watch(){
  lights();
  if (busy() !== wasBusy) { wasBusy = !wasBusy; host.style.display = wasBusy ? 'none' : ''; }
  // her seat scrolled away, or something she must not cover turned up under her
  if (perch && !path && !me.flying && (state === 'sitting' || state === 'offering' || state === 'sulking')) {
    const covers = perch.kind !== 'pill' && now > (watch.next || 0) && (watch.next = now + .5, !clear(me.x + (perch.kind === 'side' ? perch.face * 30 : 0), me.y, baseSize()));
    if ((perch.lost || covers || (perch.kind === 'pill' && $('#island').classList.contains('open'))) && now > bored) {
      bored = now + 1.5; const st = state;
      begin(async () => {
        if (perch.lost) await takeOff(); await moveTo(choose());
        if (st === 'sitting') await lounge();
        else if (st === 'sulking') { me.back = perch.kind !== 'pill'; await wait(1.2); await fetchLetter(); }
        else for (let i = 0; ; i++) { await nag(i); await wait(rnd(1.6, 3)); if (now > stay) { leave(); return; } if (now > spot) { spot = now + rnd(24, 34); await moveTo(choose(me)); } }
      });
    }
  }
}
['wheel', 'touchmove', 'keydown', 'pointerdown', 'scroll'].forEach(n => addEventListener(n, () => { touched = true; }, { passive: true, capture: n === 'scroll' }));

// ── When she comes ───────────────────────────────────────────────────────────
const forced = /[?&]contessa\b/.test(location.search);
const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
const again = (nav && nav.type !== 'navigate') || /\/dear-?whoever\//.test(document.referrer);
if (forced || !again) {
  let secs = 0, first = null, moved = 0;
  const place = () => { const s = surface(); let p = 0; try { p = Math.round(current / 2); } catch (e) {} return s ? s.id : 'panel' + p; };
  const timer = setInterval(() => {
    if (document.hidden) return;
    secs++; const at = place(); if (first === null) first = at; if (!moved && at !== first) moved = secs;
    if ((forced ? secs >= 2 : secs >= ARRIVE_AFTER || (moved && secs >= moved + ARRIVE_MOVED)) && call()) clearInterval(timer);
  }, 1000);
}
if (window.CONTESSA_PREVIEW) window.CONTESSA_PREVIEW({ call: () => { if (state !== 'away') gone(); host.style.display = ''; wasBusy = false; state = 'away'; return call(); }, state: () => state, me, seat: () => perch && perch.kind });
if (window.CONTESSA_TEST) window.CONTESSA_TEST({ me, NOW, AIM, draw, mark, host });
})();
