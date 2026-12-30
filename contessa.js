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
// She is a small solid figure drawn in ink, not a flat picture: every frame her parts are
// placed round an upright axis, turned, and outlined again. So when she looks the other way
// her beak, glasses, scarf and tail really travel round her. The proportions are measured
// from the character sheet, which shows her three quarters on (that is VIEW below).
// One unit is one pixel of the sheet's large pose; she stands at (160, 290).
const G = '#03573a', C = '#fc6a53', S = '#bf3a20', O = '#f7743a', W = '#fffaf2', GOLD = '#ffe9b8';
const FX = 160, FY = 290;
const VIEW = 50, AWAY = 122, RAD = Math.PI / 180, S0 = Math.sin(VIEW * RAD), C0 = Math.cos(VIEW * RAD);
const star = (x, y, r) => `<path d="M${x} ${y - r}Q${x + r * .18} ${y - r * .18} ${x + r * .8} ${y}Q${x + r * .18} ${y + r * .18} ${x} ${y + r}Q${x - r * .18} ${y + r * .18} ${x - r * .8} ${y}Q${x - r * .18} ${y - r * .18} ${x} ${y - r}Z" fill="${GOLD}"/>`;
const p = (name, more = '') => `<path data-p="${name}" ${more}/>`;

const ART = `
<svg class="ct-svg" viewBox="0 0 320 300" aria-hidden="true" focusable="false">
<g data-p="all" fill="none" stroke="${G}" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round">
  <g data-p="legs"><g stroke="${W}">${p('legAh', 'stroke-width="18"')}${p('bootAh', 'stroke-width="9"')}${p('legBh', 'stroke-width="18"')}${p('bootBh', 'stroke-width="9"')}</g>
    ${p('legA', 'stroke-width="12"')}${p('bootA', `fill="${G}" stroke-width="2"`)}${p('legB', 'stroke-width="12"')}${p('bootB', `fill="${G}" stroke-width="2"`)}</g>
  ${p('wingFar', `fill="${W}"`)}
  ${p('wrist', `fill="${W}"`)}
  <g stroke-width="10.8">${p('tailInk')}${p('bodyInk')}</g>
  <g data-p="trunk"><g data-p="tail">${p('tailFill', `fill="${W}" stroke="none"`)}${p('tailLines')}</g>${p('bodyFill', `fill="${W}" stroke="none"`)}</g>
  ${p('crease')}
  ${p('wingNear', `fill="${W}"`)}
  <g data-p="head">
    <g data-p="fore">
      <g data-p="tieBox" fill="${C}" stroke="${S}" stroke-width="3.8"><path data-p="tieA" d="M-2 5 C-14 14 -17 32 -7 47 C5 38 8 22 3 5 Z"/><path data-p="tieB" d="M2 5 C14 14 17 30 7 43 C-5 36 -8 22 -3 5 Z"/><circle r="8.4"/></g>
      <g data-p="letter"><path d="M-33 -23 H33 V23 H-33 Z" fill="${W}"/><path d="M-29 -19 L0 5 L29 -19" stroke-width="2" opacity=".3"/><path d="M0 13 C-9 7 -13 1 -10 -5 C-7 -10 -2 -8 0 -3 C2 -8 7 -10 10 -5 C13 1 9 7 0 13 Z" fill="${G}" stroke-width="1"/></g>
      ${p('beak', `fill="${O}" stroke-width="4"`)}${p('mouth', 'stroke-width="3"')}
      ${p('frames', `fill="${W}" stroke-width="4.4"`)}${p('lenses', `fill="${G}" stroke="none"`)}
    </g>
    <g data-p="skull">
      ${p('scarf', `fill="${C}" stroke="${S}" stroke-width="4"`)}
      ${p('face', `fill="${W}" stroke-width="5"`)}
      ${p('hem', `stroke="${S}" stroke-width="4"`)}
      ${p('fold', `stroke="${S}" stroke-width="2.4" opacity=".4"`)}
      ${p('pupilA', `fill="${G}" stroke="none"`)}${p('pupilB', `fill="${G}" stroke="none"`)}
      ${p('lidA', 'stroke-width="4.2"')}${p('lidB', 'stroke-width="4.2"')}${p('lash', 'stroke-width="3.4"')}
      ${['A', 'B'].map(k => `<g data-p="hoop${k}"><path d="M-3 -14 C-17 -10 -16 15 0 15 C16 15 17 -10 3 -14" stroke-width="9"/><path d="M-3 -14 C-17 -10 -16 15 0 15 C16 15 17 -10 3 -14" stroke="${GOLD}" stroke-width="3"/><circle cy="-13" r="3.6" fill="#ffc3a0" stroke="none"/></g>`).join('')}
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
    <g data-m="shine" stroke-width="3.8">${star(262, 0, 16)}${star(288, 30, 11)}</g>
    <g data-m="heart"><path d="M252 22 C240 14 233 5 238 -3 C243 -9 250 -5 252 1 C254 -6 263 -9 267 -2 C270 6 262 15 252 22 Z" fill="${G}"/></g>
    <g data-m="dots"><circle cx="240" cy="14" r="2"/><circle cx="254" cy="12" r="2"/><circle cx="268" cy="10" r="2"/></g>
  </g>
</g></svg>`;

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

// ── Turning ──────────────────────────────────────────────────────────────────
const n1 = v => v.toFixed(1);
// a smooth line through points
function curve(pts, closed){
  const n = pts.length, at = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]; let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2);
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])} ${n1(c[1])}`; }
  return d + (closed ? 'Z' : '');
}
// svg path text whose points go through fn(x, y); only absolute M L C Q Z
const bend = (d, fn) => d.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, x, y) => { const q = fn(+x, +y); return `${n1(q[0])} ${n1(q[1])}`; });
const table = (rows, y, k) => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < y) i++; const a = rows[i], b = rows[i + 1]; return mix(a[k], b[k], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)); };
const put = (name, d) => part[name].setAttribute('d', d);
const show = (name, on) => { part[name].style.display = on ? '' : 'none'; };

// outlines by height: [y, left on the sheet, right on the sheet, half width seen from the front]
const TRUNK = [[98,-20,42,32],[120,-31,62,44],[140,-47,68.5,55],[160,-62,69,62],[180,-72,65,64],[200,-76,53,58],[215,-68,36,46],[227,-42,8,24]];
const DOME  = [[14,-1,10,5],[20,-20,27,26],[34,-34,42,43],[56,-47,55,53],[78,-55,57,56],[98,-61,52,57]];
const edge = (rows, sn, cs, side) => rows.map(r => { const X = r[side], B = side === 1 ? -r[3] : r[3]; return [(X - B * C0) / S0 * sn + B * Math.abs(cs), r[0]]; });
const HEM   = a => { const b = (1 - Math.cos(a)) / 2; return { r: mix(50, 97, b * b * b) + 9 * Math.sin(a) ** 2, y: 112 + 3 * Math.sin(a) ** 2 + 29 * b ** 4 }; };   // the edge of the scarf, all the way round
const SKIN  = [[14,3],[20,25],[34,43],[56,55],[74,57],[90,54],[104,47],[112,40]];                                                         // the head under it
const OPEN  = [[15,80],[24,70],[38,69],[52,67],[70,60],[86,48],[96,33],[103,17],[108,2]];                                                 // how far round the face shows
const TAIL  = 'M150 100 L90 171 L54 136 C46 126 33 127 31 137 C30 142 32 146 34 148 C25 144 17 152 19 161 C20 165 21 167 23 168 C13 165 8 172 11 181 C20 204 66 226 125 230 L170 200 Z';
const NOTCH = 'M31 137 C30 146 42 153 52 164 M19 161 C21 169 33 173 43 181 M34 148 C32 146 31 142 31 137 M23 168 C21 166 20 164 19 161';
const GLIDE = 'M134 104 C104 112 78 128 62 150 C40 152 10 150 -6 154 C-22 157 -24 168 -14 173 C-28 176 -28 190 -14 192 C-24 198 -20 211 -4 208 C-8 218 4 224 18 219 C40 214 60 204 76 199 C100 207 150 204 180 172 C202 148 214 128 213 108 L170 90 Z';
const GNOTCH = 'M-14 173 C-6 175 4 176 14 176 M-14 192 C-4 193 6 191 16 189';
// her body in the air, same columns as TRUNK
const PUFF  = [[92,-28,42,28],[108,-48,52,42],[128,-62,50,50],[150,-70,42,52],[170,-74,26,46],[186,-74,4,34],[198,-66,-22,18],[203,-54,-36,8]];
const BOOT  = 'M-9 2 L10 -2 L12 3 C16 14 25 27 35 31 C38 33 37 36 34 36 L14 36 C10 35 5 28 1 23 L0 35 L-7 36 L-9 34 Z';
const LENS  = 'M10 50 C26 45 48 42 66 31 C69 50 60 68 42 70 C24 71 13 63 10 50 Z', GLASS = 'M17 53 C30 49 48 47 60 40 C60 52 53 63 41 64 C28 65 20 61 17 53 Z';
const WING  = [[150,92],[122,60],[88,8],[62,-24],[46,-32],[36,-20],[44,-4], [30,-14],[14,-6],[20,14],[28,24], [12,18],[0,32],[8,48],[20,56], [6,56],[0,70],[8,84],[28,104],[44,126],[72,146]];

// k: 1 is up, -1 is down. It swings back round the shoulder, and the tip lags behind.
function wing(k, place){
  const q = WING.map(([x, y]) => {
    const rx = x - 128, ry = y - 112, far = clamp(Math.hypot(rx, ry) / 170, 0, 1);
    const a = -(1 - k) / 2 * 1.62 * mix(.72, 1.06, far), s = 1 - .16 * (1 - Math.abs(k)), c = Math.cos(a) * s, d = Math.sin(a) * s;
    return `${n1(place(128 + rx * c - ry * d))} ${n1(112 + rx * d + ry * c)}`; });
  return `M${q[0]} Q${q[1]} ${q[2]} C${q[3]} ${q[4]} ${q[5]} Q${q[5]} ${q[6]} C${q[7]} ${q[8]} ${q[9]} L${q[10]} C${q[11]} ${q[12]} ${q[13]} L${q[14]} C${q[15]} ${q[16]} ${q[17]} Q${q[18]} ${q[19]} ${q[20]}`;
}

// ── Pose: everything that can move, and where it is heading ──────────────────
const NOW = {}, AIM = {}, REST = { head:0, hx:0, hy:0, shades:0, lid:0, look:0, arm:0, cup:1, armY:0, lean:0, sit:0, legB:0, legF:0, tie:0, beat:0, hold:0 };
Object.assign(NOW, REST); Object.assign(AIM, REST);
const SPEED = { head:10, shades:8, lid:22, look:7, arm:9, lean:8, legF:22, legB:22, sit:9, hold:7 };
// body and gaze are angles: 0 faces you, 50 is the sheet's view to the right, -50 to the left
const me = { x:-300, y:-300, face:1, body:VIEW, gaze:VIEW, size:.3, sizeAim:.3, rot:0, squash:1, sv:0, flying:false, back:false, letter:false, mode:'stand', peek:0, peekAim:0, z:525, alpha:1, blink:2 };
const settle = () => { Object.assign(AIM, REST); mark(null); me.back = false; };
const bump = v => { me.sv += v; };
const turnTo = (k, to, w, dt) => { const v = 'v' + k; dt = Math.min(dt, .05); me[v] = (me[v] || 0) + ((to - me[k]) * w * w - 2 * w * (me[v] || 0)) * dt; me[k] += me[v] * dt; };   // eases in and out
const faceNow = () => { me.vgaze = me.vbody = 0; me.body = me.gaze = me.face * (me.back ? AWAY : VIEW); };

const T = (e, s) => e.setAttribute('transform', s);
function drawBody(t){
  const g = me.body < 0 ? -1 : 1, a = Math.abs(me.body) * RAD, sn = Math.sin(a), cs = Math.cos(a), s = sn / S0, X = v => 160 + g * v, fore = x => X((x - 160) * s);
  const fly = me.flying, away = cs < 0;
  ['legs', 'crease'].forEach(k => show(k, !fly && !(k === 'legs' && NOW.sit > .5))); ['wingNear', 'wingFar'].forEach(k => show(k, fly));
  const map = (x, y) => [fore(x), y], low = clamp(s * 1.5, .35, 1), glide = (x, y) => [fore(x), 150 + (y - 150) * low], tail = bend(fly ? GLIDE : TAIL, fly ? glide : map); put('tailInk', tail); put('tailFill', tail); put('tailLines', bend(fly ? GNOTCH : NOTCH, fly ? glide : map));
  const rows = fly ? PUFF : TRUNK, L = edge(rows, sn, cs, 1), R = edge(rows, sn, cs, 2), end = rows.length - 1;
  const trunk = curve([...L, [(L[end][0] + R[end][0]) / 2, rows[end][0] + 3], ...R.slice().reverse()].map(q => [X(q[0]), q[1]]), true);
  put('bodyInk', trunk); put('bodyFill', trunk);
  // the tail is behind her until she turns her back
  const first = part.trunk.firstElementChild; if (away !== (first === part.bodyFill)) part.trunk.append(away ? part.tail : part.bodyFill);
  if (fly) {
    const k = NOW.beat, w = x => -(x - 150) * .38 / C0;
    put('wingNear', wing(k, x => X(-10 * s + (x - 150) * .62 * s - w(x) * cs))); put('wingFar', wing(clamp(k * .94 + .06, -1, 1), x => X(-10 * s + (x - 150) * .62 * s + w(x) * cs + 8 * s)));
  } else {
    const c = away ? 0 : clamp((s - .55) * 3, 0, 1); part.crease.setAttribute('opacity', c); put('crease', bend('M90 171 L81 181', map));
    for (const [k, z, step] of [['A', -30, -6], ['B', 30, 6]]) {
      const swing = k === 'A' ? NOW.legB : NOW.legF, hx = X((-13 + step) * s + z * cs), turn = (g * swing + (k === 'A' ? 5 : -3) * g * s) * RAD, toe = Math.sin(a + Math.sign(z) * .42 * cs * cs) / S0;
      const spin = (x, y) => [hx + x * Math.cos(turn) - (y - 234) * Math.sin(turn), 234 + x * Math.sin(turn) + (y - 234) * Math.cos(turn)];
      const leg = bend('M0 226 L0 254', spin), boot = bend(BOOT, (x, y) => { const c = clamp(x, -8, 9); return spin(g * (toe < 0 ? -1 : 1) * (c + (x - c) * Math.abs(toe)), y + 254); });
      for (const h of ['', 'h']) { put('leg' + k + h, leg); put('boot' + k + h, boot); }
    }
  }
  // the wing that holds the letter out, seen past her chest
  const h = me.letter ? NOW.hold : 0; show('wrist', h > .05 && !fly && me.mode !== 'head');
  if (h > .05) put('wrist', bend('M222 190 C244 184 260 166 261 138 L240 128 L215 150 Z', (x, y) => [fore(mix(215, x, h)), mix(175, y, h)]));
  T(part.arm, `translate(160 0) scale(${n1(g * clamp(s, .2, 1.1) * 10) / 10} 1) translate(-160 0) translate(0 ${NOW.armY.toFixed(1)}) rotate(${((1 - clamp(NOW.arm, 0, 1)) * 62).toFixed(2)} 197 184) translate(197 184) scale(${mix(.45, 1, clamp(NOW.arm, 0, 1)).toFixed(3)}) translate(-197 -184)`);
  part.arm.setAttribute('opacity', NOW.arm > .06 ? 1 : 0);
  return { g, s, sn, cs };
}
function drawHead(t, b){
  const g = me.gaze < 0 ? -1 : 1, a = Math.abs(me.gaze) * RAD, sn = Math.sin(a), cs = Math.cos(a), s = sn / S0, X0 = 160 + b.g * 13 * b.s, X = v => X0 + g * v, away = cs < -.08;
  // solid: a point on the head, deg degrees round from her beak
  const round = (deg, r) => r * Math.sin(deg * RAD + a), front = deg => Math.cos(deg * RAD + a);
  const skin = y => table(SKIN, y, 1);
  // scarf: its outline down each side, then the edge that faces us
  const ring = []; for (let i = 0; i < 36; i++) { const h = HEM(i * 10 * RAD); ring.push([h.r * Math.sin(i * 10 * RAD + a), h.y, Math.cos(i * 10 * RAD + a)]); }
  let lo = 0, hi = 0; ring.forEach((q, i) => { if (q[0] < ring[lo][0]) lo = i; if (q[0] > ring[hi][0]) hi = i; });
  const near = []; for (let i = lo; ; i = (i + 1) % 36) { near.push(ring[i]); if (i === hi) break; }
  const L = edge(DOME, sn, cs, 1), R = edge(DOME, sn, cs, 2).map(([x, y]) => [Math.max(x, skin(y) * Math.sin(clamp(a - table(OPEN, y, 1) * RAD, -Math.PI / 2, Math.PI / 2)) + 1), y]), pt = q => [X(q[0]), q[1]];
  const up = curve([near[near.length - 1], ...R.slice().reverse(), ...L, near[0]].map(pt)), low = curve(near.map(pt));
  put('scarf', up + low.replace(/^M/, 'L') + 'Z');
  // face: the opening in the scarf, cut off where her head curves out of sight
  const lim = (deg, y) => { const v = deg * RAD + a; return [skin(y) * Math.sin(clamp(v, -Math.PI / 2, Math.PI / 2)), y]; };
  const l = OPEN.map(([y, o]) => lim(-o, y)), r = OPEN.map(([y, o]) => lim(o, y)), wide = Math.max(...r.map((q, i) => q[0] - l[i][0]));
  show('face', wide > 2.5); show('hem', wide > 2.5 && !away);
  put('face', curve([...l, ...r.slice().reverse()].map(pt), true));
  const hem = [l, r].map(side => side.slice(3)).filter((side, i) => front(i ? 55 : -55) > .15).map(side => curve(side.map(pt))).join(''); put('hem', hem || 'M0 0');
  show('fold', away); if (away) put('fold', bend('M18 34 C30 46 36 62 36 82', (x, y) => [X(x), y]));
  // eyes: an upper lid with lashes and a point of an iris, nothing underneath
  const shut = clamp(NOW.lid, 0, 1);
  for (const [k, m] of [['A', -1], ['B', 1]]) {
    const vis = front(m * 36) > .3, P = (deg, y) => [X(round(m * deg, skin(y))), y];
    show('lid' + k, vis); show('pupil' + k, vis && shut < .8); if (!vis) continue;
    const dy = shut * 9, c = P(31, 56), w = 9.6 * Math.max(.35, front(m * 36)), top = 52 + dy * .9;
    put('lid' + k, curve([P(50, 52.5 + dy * .5), P(41, 50.5 + dy), P(29, 50 + dy), P(17, 52 + dy), P(7, 58.500 + dy * .3)]) + `M${P(49, 52).map(n1).join(' ')} Q${P(55, 51 + dy * .6).map(n1).join(' ')} ${P(58, 46 + dy).map(n1).join(' ')}M${P(44, 51 + dy * .6).map(n1).join(' ')} Q${P(51, 49 + dy * .7).map(n1).join(' ')} ${P(53, 43.500 + dy).map(n1).join(' ')}`);
    const h = 15.5 * (1 - shut); put('pupil' + k, `M${n1(c[0] - w)} ${n1(top)} C${n1(c[0] - w)} ${n1(top + h * 1.15)} ${n1(c[0] + w)} ${n1(top + h * 1.15)} ${n1(c[0] + w)} ${n1(top)} Z`);
  }
  // the far eye's lashes still show past her cheek
  show('lash', front(36) <= .3 && front(36) > -.35 && NOW.shades > .5); put('lash', `M${n1(X(56))} 53 Q${n1(X(62))} 53 ${n1(X(64))} 46`);
  for (const [k, m] of [['A', -1], ['B', 1]]) { const f = front(m * 66); show('hoop' + k, f > .12); T(part['hoop' + k], `translate(${n1(X(round(m * 66, 57)))} 121) rotate(${n1(-g * NOW.head * .9 + (me.flying ? 14 * g : 0))}) scale(${n1(Math.max(.4, Math.min(1, f * 1.15)) * 10) / 10} 1)`); }
  // things that stick out in front of her face, placed by how far forward (f) and sideways (z)
  const put3 = (f, z) => X(f * sn + z * cs);
  const beak = [[50, -12, 65], [57, 0, 55], [50, 12, 65], [55, 0, 77], [79, 0, 63]].map(([f, z, y]) => [put3(f, z), y]);
  put('beak', hull(beak)); put('mouth', `M${n1(put3(52, -10))} 68 Q${n1(put3(68, -4))} 67 ${n1(put3(78, 0))} 64 Q${n1(put3(68, 4))} 67 ${n1(put3(52, 10))} 68`);
  const k = NOW.shades, rim = m => (z, y) => [put3((52 - .0035 * z * z) * mix(1, .55, Math.max(0, k)) + 4, m * z * mix(1, .8, Math.max(0, k))), mix(y, 25 + (y - 52) * .66, k)];
  put('frames', bend(LENS, rim(-1)) + bend(LENS, rim(1)) + bend('M-11 52 Q0 47 11 52 L11 54 Q0 50 -11 54 Z', rim(1))); put('lenses', bend(GLASS, rim(-1)) + bend(GLASS, rim(1)));
  const sway = NOW.tie + (me.flying ? 24 + Math.sin(t * 13) * 7 : Math.sin(t * 1.7) * 2);
  T(part.tieBox, `translate(${n1(put3(52, 0))} 111)`); T(part.tieA, `rotate(${n1(mix(24, g * 6, clamp(s, 0, 1)) + (g < 0 ? clamp(s, 0, 1) * 40 : 0) + g * sway)})`); T(part.tieB, `rotate(${n1(mix(-24, -g * 6, clamp(s, 0, 1)) - (g > 0 ? clamp(s, 0, 1) * 40 : 0) + g * sway)})`);
  // the letter: in her beak, or held out in her wing (which belongs to the body, not the head)
  const h = me.flying || me.mode === 'head' ? 0 : NOW.hold, bx = put3(84, 0) + g * 30 * s, by = 84 + 12 * (1 - Math.min(1, s)), wx = 160 + b.g * 107 * b.s, wy = 112 + 30 * (1 - Math.min(1, b.s));
  T(part.letter, `translate(${n1(mix(bx, wx, h))} ${n1(mix(by, wy, h))}) rotate(${n1(-19 * mix(g * s, b.g * b.s, h))})`);
  show('letter', me.letter);
  const f = part.head.firstElementChild; if (away !== (f === part.fore)) part.head.append(away ? part.skull : part.fore);
  T(part.marks, `translate(${n1(X0)} 0) scale(${g} 1) translate(-172 0)`);
  T(part.head, `translate(${(g * NOW.hx).toFixed(2)} ${NOW.hy.toFixed(2)}) rotate(${(g * NOW.head).toFixed(2)} ${n1(X0)} 112)`);
}
function hull(pts){
  const q = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => { const h = []; for (const v of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], v) <= 0) h.pop(); h.push(v); } h.pop(); return h; };
  return curve([...half(q), ...half(q.reverse())], true);
}
function draw(t, dt){
  for (const k in NOW) NOW[k] += (AIM[k] - NOW[k]) * (1 - Math.exp(-dt * (SPEED[k] || 10)));
  me.peek += (me.peekAim - me.peek) * (1 - Math.exp(-dt * 8));
  me.size += (me.sizeAim - me.size) * (1 - Math.exp(-dt * 6));
  me.sv += ((1 - me.squash) * 420 - me.sv * 17) * dt; me.squash = clamp(me.squash + me.sv * dt, .62, 1.3);
  // the head leads and the body follows, as it does with anyone
  const aim = me.face * (me.back ? AWAY : me.flying ? 60 : VIEW);
  turnTo('gaze', me.face * (me.back ? AWAY : (me.flying ? 60 : VIEW) - NOW.look), 11, dt); turnTo('body', aim, 7.5, dt);
  if (!calm && AIM.lid === 0 && (me.blink -= dt) < 0) { NOW.lid = 1; me.blink = rnd(2, 5); }
  const u = me.size, breath = calm || me.flying ? 0 : Math.sin(t * 2.3) * .008;
  svg.style.width = 320 * u + 'px'; svg.style.height = 300 * u + 'px'; svg.style.left = -FX * u + 'px'; svg.style.top = -FY * u + 'px';
  host.style.transform = `translate3d(${me.x.toFixed(2)}px,${me.y.toFixed(2)}px,0)`;
  host.style.opacity = me.alpha; host.style.zIndex = me.z;
  const sy = me.squash + breath, sx = 1 + (1 - me.squash) * .55 - breath * .6, scale = `translate(${FX} ${FY}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-FX} ${-FY})`;
  if (me.flying) T(part.all, `rotate(${(me.rot * Math.sin(me.body * RAD)).toFixed(2)} 160 130) ${scale}`);
  else T(part.all, `translate(0 ${NOW.sit * 58}) ${me.mode === 'head' ? `rotate(${(me.face * 17 * me.peek).toFixed(2)} ${FX} 112)` : `rotate(${(me.face * NOW.lean + me.rot).toFixed(2)} ${FX} ${FY})`} ${scale}`);
  drawHead(t, drawBody(t));
  const head = me.mode === 'head'; ['trunk', 'tailInk', 'bodyInk'].forEach(k => show(k, !head)); if (head) { show('legs', false); show('crease', false); show('wrist', false); }
  part.cup.style.display = AIM.cup > .5 ? '' : 'none';
  if (AIM.cup > .5) part.steam.setAttribute('opacity', (.5 + Math.sin(t * 3) * .4).toFixed(2));
  const bw = Math.max(48, (head ? 96 : 196) * u), bh = Math.max(48, (head ? 130 : 262) * u), cx = (head ? 44 : -14) * u * me.face, cy = (head ? 72 : 152) * u - FY * u;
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
const pillSize = () => Math.min(.3, baseSize());
const baseSize = () => small() ? .255 : .273;
const seen     = r => r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;

function clear(x, y, size){
  const w = 98 * size * 1.05, box = { l: x - w * 1.5, r: x + w * 1.5, t: y - 284 * size, b: y - 3 };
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
    return x > 50 && x < innerWidth - 50 && y > 284 * size + 8 && y < innerHeight ? { x, y } : null;
  } };
}
const floor = at => { const home = surface(); return { kind: 'floor', at: () => surface() === home ? { x: innerWidth * at, y: innerHeight - 1 } : null }; };
const side  = (dir, at) => { const home = surface(); return { kind: 'side', face: dir, at: () => surface() !== home ? null : { x: dir > 0 ? 40 * baseSize() : innerWidth - 40 * baseSize(), y: innerHeight * at } }; };
// Behind the end of the pill. TUCKED and PEEKING are sizes at which nothing of her is taller
// than the pill, so it hides her by itself: she flies in behind it, then puts her head out.
const TUCKED = .15, PEEKING = .22;
const pillEnd = dir => { const home = surface(); return { kind: 'pill', face: dir, at: () => { if (surface() !== home) return null;
  const r = pill(), end = dir > 0 ? r.right : r.left, mid = r.top + r.height / 2;
  return me.mode === 'head' ? { x: end + dir * (mix(-42, -1, me.peek) + Math.max(0, NOW.look) * .13), y: mid + 208 * PEEKING } : { x: end - dir * 42, y: mid + 175 * TUCKED }; } }; };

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
    if (p.behind && p.t > .22) { p.behind = false; me.z = 525; }   // out from behind the pill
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
  const behind = me.z === 499 && perch && perch.kind === 'pill' && !o.z;
  me.flying = true; me.mode = 'stand'; me.z = behind ? 499 : o.z || 525; perch = null; me.back = false; mark(null);
  Object.assign(AIM, REST);
  const p = path = { a, behind, t: 0, last: now, phase: 0, end: z, to, dur: o.dur || clamp(d / 260, 1.2, 3.4), grow: o.grow, size: o.size || baseSize(),
    b: { x: a.x + (z.x - a.x) * rnd(.1, .4) + rnd(-90, 90), y: Math.min(a.y, innerHeight) - lift }, cx: (a.x < z.x ? -1 : 1) * rnd(50, 130), cy: -(o.drop ?? rnd(50, 120)) };
  if (!o.grow) me.sizeAim = p.size;
  await until(() => p.done);
}
async function blink(change){
  for (let i = 1; i >= 0; i -= .2) { me.alpha = i; await wait(.03); } change(); for (let i = 0; i <= 1; i += .2) { me.alpha = i; await wait(.03); } me.alpha = 1;
}
async function takeOff(){ if (calm || me.flying) return; mark(null); me.back = false; Object.assign(AIM, REST); if (me.mode === 'head') { me.peekAim = 0; await wait(.45); me.mode = 'stand'; me.size = TUCKED; const a = perch && perch.at(); if (a) { me.x = a.x; me.y = a.y; } return; } me.sv = -5; await wait(.16); }
function land(p){
  perch = p; me.flying = false; me.rot = 0; me.squash = calm ? 1 : .8; me.z = p.kind === 'pill' ? 499 : 525; settle();
  Object.assign(NOW, { sit: 0, arm: 0 });
  if (p.kind === 'pill') { me.mode = 'head'; me.squash = 1; me.size = me.sizeAim = PEEKING; me.peek = calm ? 1 : 0; me.peekAim = 1; }
  else { me.mode = 'stand'; me.sizeAim = baseSize(); }
  if (p.face) me.face = p.face; else me.face = me.x > innerWidth * .62 ? -1 : me.x < innerWidth * .38 ? 1 : me.face;
  if (p.kind === 'side') { NOW.lean = 0; AIM.lean = 13; AIM.sit = NOW.sit = 1; }
  AIM.hold = me.letter && p.kind !== 'pill' ? 1 : 0;
  if (calm) faceNow();
}
const flight = (p, o) => p.kind === 'pill' ? { ...o, size: TUCKED, z: 499 } : o;
async function moveTo(p, o){ await takeOff(); await fly(() => p.at(), flight(p, o)); if (!p.at()) return moveTo(choose(), o); land(p); await wait(.45); }

// ── What she does with herself ───────────────────────────────────────────────
const upright = () => perch && perch.kind !== 'side' && perch.kind !== 'pill';
const base = () => { Object.assign(AIM, REST, { hold: me.letter ? 1 : 0 }, perch && perch.kind === 'side' ? { lean: 13, sit: 1 } : {}); mark(null); me.back = false; };
const ACTS = {
  async coffee(){ AIM.arm = 1; AIM.cup = 1; await wait(1.1); AIM.head = 7; AIM.hx = 3; await wait(.9); AIM.head = -4; AIM.hx = 0; await wait(.8); AIM.head = 7; await wait(.8); AIM.head = -7; mark('shine'); await wait(.9); },
  async shades(){ AIM.cup = 0; AIM.armY = -34; AIM.arm = 1; await wait(.4); AIM.shades = .25; await wait(.25); AIM.shades = -.08; AIM.head = -6; mark('hey'); await wait(.7); },
  async peer(){ AIM.shades = 1; await wait(.35); AIM.look = 48; AIM.head = 4; await wait(1.7); AIM.look = 0; AIM.head = -5; await wait(.5); AIM.shades = 0; await wait(.4); },
  async around(){ AIM.look = 100; await wait(1.2); AIM.look = -14; await wait(1); AIM.look = 40; await wait(.8); },
  async tap(){ mark('dots'); for (let i = 0; i < 7; i++) { AIM.legF = -20; await wait(.14); AIM.legF = 0; await wait(.17); } },
  async strut(){ AIM.head = -9; for (let i = 0; i < 4; i++) { AIM.lean = i % 2 ? 4 : -4; AIM.legF = i % 2 ? -12 : 10; AIM.legB = i % 2 ? 10 : -12; bump(-1.6); await wait(.24); } },
  async away(){ me.back = true; bump(-1.5); await wait(1.6); me.back = false; bump(-1.5); await wait(.3); },
  async sigh(){ AIM.hy = 5; AIM.head = 10; me.sv = -2.2; mark('dots'); await wait(1.3); },
};
async function idle(){
  const names = perch.kind === 'side' ? ['shades', 'peer', 'sigh', 'coffee', 'around'] : perch.kind === 'pill' ? ['peer', 'sigh', 'nod'] : ['coffee', 'shades', 'peer', 'around', 'tap', 'strut', 'away', 'sigh'];
  const n = pick(names.filter(x => x !== idle.was)); idle.was = n;
  if (n === 'nod') { AIM.hx = 14; await wait(.6); AIM.hx = -10; await wait(.7); } else await ACTS[n]();
  base();
}
async function nag(i){
  // with the letter in her beak there is no coffee: she wants you to look
  const n = i % 3;
  if (n === 0) for (let k = 0; k < 3; k++) { AIM.head = -12; bump(-3.4); mark('hey'); await wait(.2); AIM.head = 9; await wait(.24); }
  else if (n === 1) { mark('shine'); AIM.shades = 1; AIM.look = 40; AIM.head = 4; await wait(1.9); }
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
    const p = choose(), s = startPoint(); Object.assign(me, s, { face: s.x < innerWidth / 2 ? 1 : -1, back: false }); faceNow();
    host.classList.add('here'); if (!raf) raf = requestAnimationFrame(frame);
    // from far off she starts small, and grows as she comes in
    await fly(() => p.at() || p.end, flight(p, { dur: rnd(3.2, 4.2), grow: baseSize() * rnd(.45, .8), lift: rnd(-40, 160) }));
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
    mark(null); AIM.shades = 1; await wait(.3); AIM.look = 50; AIM.head = 5; await wait(1); AIM.lid = .55; await wait(.55);
    AIM.lid = 0; AIM.look = 0; AIM.head = -13; mark('huff'); await wait(.4); AIM.shades = 0; await wait(.35);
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
    const at = () => { const r = pill(); return { x: r.left + r.width / 2 - 2, y: r.top + r.height / 2 + 224 * pillSize() }; };
    await takeOff(); await fly(() => { const a = at(); return { x: a.x, y: a.y + 40 }; }, { size: pillSize(), lift: 20, drop: -90 });
    me.flying = false; me.rot = 0; me.z = 499; me.mode = 'stand'; me.sizeAim = pillSize(); settle(); me.squash = .9;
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
    const an = post.animate([{ transform: k(x0, y0, s0, -19 * me.face), easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: k(cx, cy, big, 4), offset: .5, easing: 'linear' }, { transform: k(cx, cy, big * 1.03, 0), offset: .68, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: k(cx, cy + 34 * full * .2, full, 0) }], { duration: 1500, fill: 'forwards' });
    mark('shine'); await wait(1.45); openClub(); await wait(1.2); an.cancel(); post.remove(); gone();
  });
}
let touched = false;
btn.addEventListener('mousedown', e => e.preventDefault());   // no focus ring for a mouse or a finger, only for the keyboard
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
