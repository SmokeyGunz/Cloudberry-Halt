// Cloudberry Halt: rules, story, sound and saving.
{
const $ = id => document.getElementById(id);
const W = 7, H = 9, N = W * H, ALL = N + 6, MAX = 7, MID = 31, QUEUE = 4;   // 7 wide, 9 tall, then 6 luggage-rack slots. QUEUE: customers waiting at once
const CH = {
  tool:  ['Toolbox', ['Bolt', 'Cog', 'Spanner', 'Oil can', 'Hand lamp', 'Platform bell', 'Steam whistle']],
  bake:  ['Iron range', ['Oat biscuits', 'Seeded loaf', 'Salt pretzel', 'Berry tart', 'Cherry pie', 'Chocolate gateau', 'Patisserie stand']],
  plant: ['Potting trough', ['Seeds', 'Seedling', 'Snow lilies', 'Potted lilies', 'Bouquet', 'Flower trug', 'Cloudberry tree']],
  post:  ['Mail sack', ['Stamp', 'Postcard', 'Sealed letter', 'Tied bundle', 'Parcel', 'Travel trunk', 'Brass strongbox']],
  tea:   ['Copper urn', ['Tea leaves', 'Tea caddy', 'Cup of tea', 'Honey pot', 'Teapot', 'Tea tray', 'Grand samovar']],
};
// Generators are merged from parts. Levels 1 to 3 are parts; from level MAKE on it produces, and each level after that gives better items.
const MAKE = 4, GMAX = 6, SPARE = .06;             // SPARE: how often a tap turns up a part instead of an item
const GEN = {
  tool:  ['Toolbox handle', 'Empty tray', 'Rusty toolbox', 'Toolbox', 'Blue toolbox', 'Royal toolbox'],
  bake:  ['Stovepipe', 'Oven door', 'Cold range', 'Iron range', 'Blue range', 'Ivory range'],
  plant: ['Old planks', 'Empty crate', 'Sprouting trough', 'Potting trough', 'Teal trough', 'Ivory trough'],
  post:  ['Canvas roll', 'Folded sack', 'Empty sack', 'Mail sack', 'Blue mail sack', 'Royal mail sack'],
  tea:   ['Brass tap', 'Copper lid', 'Tarnished urn', 'Copper urn', 'Silver urn', 'Golden urn'],
};
// The workshop: ten things to improve, ten levels each, paid for in coins. A generator's levels here carry on from GMAX, where merging stops.
// Each has a name, a first price, what a level gives, and what that number means.
const UPMAX = 10, STEEP = 1.9, PER_TAP = 2, ROOM = 14;   // STEEP: how fast prices climb. PER_TAP: items from one tap. ROOM: self-running generators leave this many squares free
const pct = by => n => n * by + '%', better = pct(10);
const SHOP = {
  hands: ['Quick hands', 250, n => (PER_TAP + n * .2).toFixed(1), 'items from every tap'],
  tool: ['', 300, better, 'of items are a level better'], bake: ['', 300, better, 'of items are a level better'], plant: ['', 300, better, 'of items are a level better'],
  post: ['', 300, better, 'of items are a level better'], tea: ['', 300, better, 'of items are a level better'],
  clock: ['Clockwork', 400, n => n ? `${UPMAX + 1 - n}s` : 'Off', 'between items, without tapping'],
  luck: ['Lucky touch', 350, pct(3), 'of merges jump an extra level'],
  tips: ['Generous tips', 300, pct(10), 'more coins from customers'],
  fame: ['Good name', 200, pct(10), 'more experience'],
};
const UPS = Object.keys(SHOP), UPALL = UPS.length * UPMAX;
// ---- state
const KEY = 'cloudberry-halt-v1';
const rnd = a => a[Math.floor(Math.random() * a.length)];
let S, sel = -1, undo = null, pops = new Set();
// The opening board. G or g, a level and a chain: a generator part. . empty, A B C luggage that opens after chapter 1, 2, 3. Everything else is an item:
// $ and a number: a locked bubble of coins, freed by a merge beside it. Otherwise: level, then its chain (t toolbox, k range, p trough, o mail sack, e urn). Capital: loose. Small: caught in cobwebs. * under grit, # under heavier debris that takes two merges.
const START = [
  '$20 #4o #4p B   #4p #5o $30',
  '#4o *3p *4k *2p *4t *3p #5o',
  '*3p *4t *2k 3k  *3t *3k *2p',
  '*2k g2t G1t G1t .   *1k *3k',
  '*1t *g3t .  .   G3k g3k *1t',
  '*3k *1t .   .   .   1k  *2k',
  '*2p *3t *1t 2k  *2t *3k $10',
  '$50 *2p *3k *4t *3e *2o #4p',
  '#5o #4e #4p A   #4o #5e C'];
const KIND = { t: 'tool', k: 'bake', p: 'plant', o: 'post', e: 'tea' };
function fresh() {
  const s = { v: 2, coins: 0, done: 0, met: 0, served: 0, xp: 0, got: 0, tut: 0, cells: Array(ALL).fill(null), snow: Array(N).fill(0), ice: Array(N).fill(0), box: Array(N).fill(0), upg: { tool: 1, bake: 1 }, up: Object.fromEntries(UPS.map(k => [k, 0])), seen: {}, snd: 1, mus: 1, at: 0,
    orders: [{ who: 'ilse', need: [['tool', 2]], pay: 30 }] };
  START.flatMap(q => q.split(/ +/)).forEach((k, i) => {
    if (k === '.') return;
    if ('ABC'.includes(k)) { s.box[i] = 'ABC'.indexOf(k) + 1; return; }
    if (k[0] === '$') { s.box[i] = +k.slice(1); return; }
    if (k[0] === '#' || k[0] === '*') { s.snow[i] = k[0] === '#' ? 2 : 1; k = k.slice(1); }
    if (/^g/i.test(k)) { s.cells[i] = { c: KIND[k[2]], g: +k[1] }; s.ice[i] = k[0] === 'g' ? 1 : 0; return; }
    const c = KIND[k[1].toLowerCase()];
    s.cells[i] = { c, l: +k[0] }; s.ice[i] = k[1] === k[1].toLowerCase() ? 1 : 0;
  });
  return s;
}
// Saves from the 7x7 board: that board becomes the middle seven rows, with a new covered row above and below.
function widen(o) {
  const f = fresh(), row = (k, from, none) => [...f[k].slice(0, W), ...Array.from({ length: 49 }, (_, i) => o[k]?.[i] ?? none), ...f[k].slice(from, N)];
  const w = { ...o, cells: [...row('cells', N - W, null), ...o.cells.slice(49)], snow: row('snow', N - W, 0), ice: row('ice', N - W, 0), box: row('box', N - W, 0) };
  for (let i = 0; i < N; i++) if ((i < W || i >= N - W) && w.box[i]) { w.box[i] = 0; w.snow[i] = 2; w.cells[i] = { c: 'bake', l: 4 }; w.ice[i] = 1; }   // the old board has its own luggage
  return w;
}
// Accept only a well-formed save, so a damaged one can't break the game.
function clean(o) {
  if (!o || o.v !== 1 && o.v !== 2 || !Array.isArray(o.cells) || !Array.isArray(o.snow)) return null;
  if (o.cells.length === 55) o = widen(o);
  const v1 = o.v === 1;                                       // before generators had parts: they worked at once and had a grade from 1 to 3
  const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v)) || 0)), s = fresh();
  const ok = k => Object.hasOwn(CH, k);
  s.coins = int(o.coins, 0, 1e9); s.done = int(o.done, 0, TASKS.length); s.met = o.met ? 1 : 0; s.served = int(o.served, 0, 1e9);
  s.snd = o.snd ? 1 : 0; s.mus = o.mus ? 1 : 0; s.at = int(o.at, 0, 9e15);
  s.cells = s.cells.map((_, i) => { const a = o.cells[i]; return a && ok(a.c) ? (a.g ? { c: a.c, g: v1 ? MAKE - 1 + int(o.upg?.[a.c], 1, 3) : int(a.g, 1, GMAX) } : { c: a.c, l: int(a.l, 1, MAX) }) : null; });
  s.snow = s.snow.map((_, i) => int(o.snow[i], 0, 2));
  s.upg = {}; s.seen = {};
  for (const k in CH) { if (o.upg?.[k]) s.upg[k] = v1 ? MAKE - 1 + int(o.upg[k], 1, 3) : int(o.upg[k], 1, GMAX); s.seen[k] = int(o.seen?.[k], 0, MAX); }
  s.upg.tool ||= 1; s.upg.bake ||= 1;
  for (const k of UPS) s.up[k] = int(o.up?.[k], 0, UPMAX);
  // Added later, so older saves may not have them: they keep their board as it was.
  s.ice = s.ice.map((_, i) => int(o.ice?.[i], 0, 1) && s.cells[i] && !(s.cells[i].g >= MAKE) ? 1 : 0); s.box = s.box.map((_, i) => s.cells[i] ? 0 : [1, 2, 3, 10, 20, 30, 50].includes(o.box?.[i]) ? o.box[i] : 0);
  s.xp = int(o.xp ?? s.served * 6 + s.done * 15, 0, 1e9); s.got = int(o.got, 0, 9999); s.tut = v1 ? 9 : int(o.tut, 0, 9);
  const who = q => q?.who === 'ticket' ? { ...q, who: 'vane' } : q;       // saves from the first version
  s.orders = (Array.isArray(o.orders) ? o.orders : []).slice(0, QUEUE).map(who).filter(q => q && Object.hasOwn(WHO, q.who) && Array.isArray(q.need) && q.need.length && q.need.every(a => ok(a[0]))).map(q => ({ who: q.who, need: q.need.slice(0, 3).map(a => [a[0], int(a[1], 1, MAX)]), pay: int(q.pay, 1, 99999) }));
  return s;
}
const readLocal = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } };
let cloud = null, cloudReady = false, busy = false, dirty = false, timer = 0;
function save() {
  S.at = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  dirty = true; later();
}
const later = () => timer ||= setTimeout(() => { timer = 0; push(); }, 3000);   // not restarted by each save, so generators that run by themselves can't put it off
async function push() {
  if (!cloudReady || busy || !dirty) return;
  busy = true; dirty = false;
  try { await cloud.set({ game: JSON.stringify(S), at: S.at }); } catch { }
  busy = false; if (dirty) later();
}
async function connect() {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
    const id = await user?.id?.(); if (!db || !id) return;
    cloud = db.doc('data/users/' + id + '/saves/main');
    const snap = await cloud.get();
    if (!snap.exists && snap.metadata?.fromCache) return;
    const far = snap.exists ? clean(JSON.parse(snap.data().game)) : null;
    if (far && far.at > S.at) { S = far; fillOrders(); sel = -1; undo = null; $('modal').hidden = true; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} render(); if (!S.met) intro(); toast('Picked up your saved game.'); }
    else if (S.at) dirty = true;
    cloudReady = true; push();
  } catch { }
}
addEventListener('visibilitychange', () => { if (document.hidden) push(); });

// ---- rules
const works = a => a?.g >= MAKE;
const name = a => a.g ? GEN[a.c][a.g - 1] : CH[a.c][1][a.l - 1];
const art = a => a.g ? genPic(a.c, a.g) : itemPic(a.c, a.l);
const open = i => i >= N || !S.snow[i] && !S.box[i];
const stuck = i => i < N && !!S.ice[i];            // an item caught in cobwebs: it can be merged into, not moved
const loose = i => S.cells[i] && open(i) && !stuck(i);
const same = (a, b) => a && b && a.c === b.c && (a.g ? a.g === b.g && a.g < GMAX : !b.g && a.l === b.l && a.l < MAX);
const next = a => a.g ? { c: a.c, g: a.g + 1 } : { c: a.c, l: a.l + 1 };
const level = a => a.g ? a.g + (a.g === GMAX ? S.up[a.c] : 0) : a.l;   // as shown to the player
const upCost = k => Math.round(SHOP[k][1] * STEEP ** S.up[k] / 10) * 10;
const upOpen = k => !CH[k] || S.upg[k] >= GMAX;     // merge a generator all the way first, then improve it here
const upsDone = () => UPS.reduce((t, k) => t + S.up[k], 0);
const nextUp = () => UPS.filter(k => upOpen(k) && S.up[k] < UPMAX).sort((a, b) => upCost(a) - upCost(b))[0];   // the cheapest one left
const payFor = o => Math.round(o.pay * (1 + S.up.tips * .1));
// Gifts along the line. The first twelve are written out in STOPS; after those they go on for ever, a little further apart each time.
function stop(k) {
  if (k < STOPS.length) return STOPS[k];
  const n = k - STOPS.length + 1, all = Object.keys(CH);
  return [STOPS[STOPS.length - 1][0] + 120 * n + 3 * n * (n - 1), n % 2 ? 250 + 50 * n : [all[(n / 2 - 1) % all.length], n % 4 ? 6 : 7]];
}
const price = a => a.g ? a.g * 2 : a.l;
// A generator, or a part of one, can be sold only while another at least as good is at work.
const sellable = i => { const a = S.cells[i]; return !a.g || S.cells.some((q, j) => j !== i && works(q) && q.c === a.c && q.g >= a.g); };
const kinds = () => { const k = Object.keys(S.upg), on = k.filter(c => S.upg[c] >= MAKE); return on.length ? on : k; };   // what can be made so far
const near = i => { const x = i % W, y = Math.floor(i / W); return [x > 0 && i - 1, x < 6 && i + 1, y > 0 && i - W, y < H - 1 && i + W].filter(v => v !== false); };
function freeCell(from) {
  const fx = from % W, fy = Math.floor(from / W); let best = -1, bd = 99;
  for (let i = 0; i < N; i++) if (!S.cells[i] && open(i)) { const d = Math.hypot(i % W - fx, Math.floor(i / W) - fy); if (d < bd) { bd = d; best = i; } }
  return best;
}
const put = (i, a) => { S.cells[i] = a; pops.add(i); if (a.g) S.upg[a.c] = Math.max(S.upg[a.c] || 0, a.g); else S.seen[a.c] = Math.max(S.seen[a.c] || 0, a.l); };
function newOrder() {
  const from = kinds(), top = Math.min(MAX, 3 + Math.floor(S.done / 2)), low = Math.max(S.done ? 2 : 2, top - 2);
  const n = S.done < 1 ? 1 : S.done < 7 ? 1 + (Math.random() < .5) : 1 + Math.floor(Math.random() * 3);
  const need = Array.from({ length: n }, () => [rnd(from), low + Math.floor(Math.random() * (top - low + 1))]);
  const who = rnd(Object.keys(WHO).filter(k => k !== 'tansy' && !S.orders.some(o => o.who === k)));
  return { who, need, pay: Math.round(need.reduce((t, [, l]) => t + 4.5 * 2 ** (l - 1), 0)) };
}
const fillOrders = () => { while (S.orders.length < QUEUE) S.orders.push(newOrder()); };
function wants() { const m = {}; for (const o of S.orders) for (const [k, l] of o.need) m[k + l] = (m[k + l] || 0) + 1; return m; }
// Which cells would fill this order (one entry per wanted item, -1 where missing)
function match(o) { const used = new Set(); return o.need.map(([k, l]) => { const i = S.cells.findIndex((a, j) => loose(j) && !a.g && a.c === k && a.l === l && !used.has(j)); if (i >= 0) used.add(i); return i; }); }
function melt(i) {
  if (i >= N) return;
  for (const j of near(i)) if (S.box[j] >= 10 && !S.snow[j]) { const won = S.box[j]; S.box[j] = 0; S.coins += won; burst(j, 5); toast(`The bubble popped: ${won} coins for you.`); [784, 988, 1175].forEach((f, k) => tone(f, .25, .07, k * .06)); }
  for (const j of near(i)) if (S.snow[j]) { S.snow[j]--; pops.add(j); if (!S.snow[j] && !S.cells[j]) put(j, { c: rnd(kinds()), l: 1 + Math.floor(Math.random() * 2) }); }
}
function burst(i, l) {
  if (still) return; const q = els[i].getBoundingClientRect(); if (!q.width) return; const x = q.left + q.width / 2, y = q.top + q.height / 2;
  const bit = (cls, frames, ms, size) => { const d = document.createElement('i'); d.className = 'fx ' + cls; d.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;margin:${-size / 2}px`; document.body.append(d); d.animate(frames, { duration: ms, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => d.remove(); };
  bit('ring', [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], 520, q.width);
  for (let n = 0; n < 7 + l * 2; n++) { const a = Math.random() * 6.28, r = q.width * (.5 + Math.random() * .6); bit('dust', [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 14}px) scale(.2)`, opacity: 0 }], 480 + Math.random() * 380, 4 + Math.random() * 5); }
}
let fxLeft = 0;
function mergeInto(a, b) {
  const it = S.cells[b], up = next(it), lucky = !up.g && up.l < MAX && Math.random() < S.up.luck * .03; if (lucky) up.l++;
  S.cells[a] = null; if (stuck(b)) { S.ice[b] = 0; tone(1800, .25, .05); tone(2400, .3, .04, .05); } put(b, up); if (fxLeft-- > 0) burst(b, up.g || up.l); melt(b); return lucky;
}
function move(a, b) {
  if (a === b || !open(b) || !loose(a)) return;
  const pair = same(S.cells[a], S.cells[b]);
  if (S.tut < 3 && !pair) return render();
  if (stuck(b) && !pair) { sel = b; render(); return toast(`Only a matching ${name(S.cells[b]).toLowerCase()} will pull that one free.`); }
  undo = null; fxLeft = 1;
  if (pair) {
    const lucky = mergeInto(a, b), it = S.cells[b]; ping(it.g || it.l); if (lucky) { toast(`Lucky touch: straight to ${name(it).toLowerCase()}!`); tone(1568, .4, .07, .16); }
    if (it.g) { if (S.tut < 3 && it.g === S.tut + 2) S.tut++; if (S.tut > 3) toast(it.g < MAKE ? `${name(it)}: ${MAKE - it.g} more to go before it works.`: it.g === MAKE ? `The ${name(it).toLowerCase()} works. Tap it!` : `${name(it)}: it gives better items now.`); }
    else learn(4);
  }
  else if (works(S.cells[a]) && b >= N || works(S.cells[b]) && a >= N) { toast('Working generators stay on the board.'); return; }
  else { [S.cells[a], S.cells[b]] = [S.cells[b], S.cells[a]]; tone(220, .05, .05); }
  sel = b; save(); render();
}
// An item hops out of its generator and lands on its square.
function fly(a, b) {
  const im = els[b].querySelector('img'), p = els[a].getBoundingClientRect(), q = els[b].getBoundingClientRect(); if (still || !im || !q.width) return;
  const x = p.left - q.left, y = p.top - q.top, up = q.width * .7; els[b].style.zIndex = 5;
  im.animate([{ transform: `translate(${x}px,${y}px) scale(.35)` }, { transform: `translate(${x / 2}px,${y / 2 - up}px) scale(1.15)`, offset: .5 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }).onfinish = () => els[b].style.zIndex = '';
  els[a].querySelector('img')?.animate([{ transform: 'none' }, { transform: 'scale(1.12,.86)' }, { transform: 'scale(.95,1.08)' }, { transform: 'none' }], 220);
}
// After a quiet moment, a pair that could merge leans together.
let quiet = 0;
function hint() {
  if (still || drag || S.tut < GUIDE.length || !$('modal').hidden || document.hidden || !els[0].offsetWidth || Date.now() - quiet < 5000) return;
  quiet = Date.now() - 2000;
  for (let a = 0; a < ALL; a++) if (loose(a) && els[a].offsetWidth) for (let b = 0; b < ALL; b++) if (b !== a && els[b].offsetWidth && open(b) && same(S.cells[a], S.cells[b])) {
    const p = els[a].getBoundingClientRect(), q = els[b].getBoundingClientRect(), d = Math.hypot(q.left - p.left, q.top - p.top) || 1, x = (q.left - p.left) / d * 7, y = (q.top - p.top) / d * 7;
    const lean = (i, k) => els[i].querySelector('img')?.animate([{ transform: 'none' }, { transform: `translate(${x * k}px,${y * k}px) scale(1.06)` }, { transform: 'none' }], { duration: 520, iterations: 2, easing: 'ease-in-out' });
    lean(a, 1); lean(b, -1); return;
  }
}
for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, () => quiet = Date.now());
setInterval(hint, 1000);
// Up to n items, or now and then a spare part, from the generator at i. Returns the squares they landed on.
function produce(i, n) {
  const a = S.cells[i], u = a.g - MAKE + 1, guided = S.tut < GUIDE.length, made = [];
  while (n-- > 0) {
    const to = freeCell(i); if (to < 0) break; made.push(to);
    const want = guided ? [] : Object.keys(S.upg).filter(k => S.upg[k] < GMAX);
    if (want.length && Math.random() < SPARE) { const q = { c: rnd(want), g: Math.random() < .75 ? 1 : 2 }; put(to, q); toast(`A spare part: ${name(q).toLowerCase()}.`); tone(880, .2, .07, .08); continue; }
    const x = guided ? 0 : Math.random(), l = u === 1 ? (x < .9 ? 1 : 2) : u === 2 ? (x < .45 ? 1 : x < .92 ? 2 : 3) : (x < .2 ? 1 : x < .6 ? 2 : x < .93 ? 3 : 4);
    put(to, { c: a.c, l: l + (a.g === GMAX && Math.random() < S.up[a.c] * .1 ? 1 : 0) });
  }
  return made;
}
function tapGen(i) {
  const n = S.tut < GUIDE.length ? 1 : Math.floor(PER_TAP + S.up.hands * .2 + Math.random() + 1e-9), made = produce(i, n); sel = i;
  if (!made.length) { toast('The board is full. Merge, sell or tidy to make room.'); render(); return false; }
  undo = null; learn(3); tone(330 + Math.random() * 60, .07, .06); save(); render(); made.forEach(to => fly(i, to)); return true;
}
// Clockwork: once bought, a generator makes something by itself every few seconds, for a waiting customer if it can.
// It holds off during a touch, so that a drag or a tap is never disturbed, and while the board is getting full.
let ranAt = 0, touching = 0;
addEventListener('pointerdown', () => touching = Infinity, true);
for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, () => touching = Date.now() + 150, true);
function clockwork() {
  const now = Date.now();
  if (!S.up.clock || now < touching || now - ranAt < (UPMAX + 1 - S.up.clock) * 1000 || S.tut < GUIDE.length || working || document.hidden || !$('modal').hidden) return;
  if (S.cells.filter((a, i) => i < N && !a && open(i)).length <= ROOM) return;
  const all = S.cells.map((a, i) => i).filter(i => i < N && works(S.cells[i]) && loose(i)), asked = all.filter(i => S.orders.some(o => o.need.some(([k]) => k === S.cells[i].c)));
  if (!all.length) return;
  const i = rnd(asked.length ? asked : all), made = produce(i, 1); ranAt = now;
  if (undo && made.includes(undo[0])) undo = null;   // its square has been taken
  save(); render(); made.forEach(to => fly(i, to));
}
setInterval(clockwork, 200);
function tidy() {
  let made = 0, again = true; fxLeft = 6;
  while (again) {
    again = false; const w = wants(), by = {}, held = {};
    for (let i = 0; i < N; i++) { const a = S.cells[i]; if (a && !works(a) && open(i)) ((stuck(i) ? held : by)[a.c + (a.g ? 'g' + a.g : a.l)] ||= []).push(i); }
    for (const k in by) {
      const g = by[k], spare = g.length - (w[k] || 0); if (!same(S.cells[g[0]], S.cells[g[0]])) continue;
      if (spare >= 1 && held[k] || spare >= 2) { mergeInto(g[g.length - 1], held[k] ? held[k][0] : g[0]); made++; again = true; break; }
    }
  }
  sel = -1; undo = null; if (made) { ping(4); save(); } else toast('Nothing to pair up. Items that an order needs are left alone.'); render();
}
function boost(i) { const a = S.cells[i]; if (!a || a.g || a.l >= MAX) return; undo = null; put(i, { c: a.c, l: a.l + 1 }); burst(i, a.l); ping(a.l + 1); save(); render(); }
function split(i) { const a = S.cells[i], to = freeCell(Math.min(i, N - 1)); if (to < 0) return toast('Splitting needs one empty space.'); undo = null; put(i, { c: a.c, l: a.l - 1 }); put(to, { c: a.c, l: a.l - 1 }); tone(520, .06, .06); save(); render(); }
function sell(i) { const a = S.cells[i]; if (!sellable(i)) return; undo = [i, a]; S.coins += price(a); S.cells[i] = null; sel = -1; tone(700, .06, .06); save(); render(); }
function unsell() { const [i, a] = undo; undo = null; S.coins = Math.max(0, S.coins - price(a)); S.cells[i] = a; sel = i; save(); render(); }
function deliver(n) {
  const o = S.orders[n], m = match(o); if (m.includes(-1)) return;
  const pay = payFor(o); m.forEach(i => S.cells[i] = null); S.coins += pay; S.served++; S.xp += Math.round(o.need.reduce((t, [, l]) => t + l, 0) * (1 + S.up.fame * .1)); learn(5); S.orders.splice(n, 1); S.orders.splice(n, 0, newOrder());
  sel = -1; undo = null; [523, 659, 784].forEach((f, i) => tone(f, .16, .08, i * .08)); toast(`${WHO[o.who][0]} paid ${pay.toLocaleString()} coins.`); save(); render();
}
let working = false;                              // true while a repair is being shown, so a second one can't start
function repair() {
  const t = TASKS[S.done], at = S.done; if (working || !t || S.coins < t[1]) return;
  S.coins -= t[1]; S.done++; S.xp += 15; learn(6); [392, 494, 587, 784].forEach((f, i) => tone(f, .22, .09, i * .1));
  let gift = '';
  if (t[4] && !S.upg[t[4]]) { placeGen(t[4]); placeGen(t[4]); gift = `Merge the two halves on your board to make: ${GEN[t[4]][MAKE - 1].toLowerCase()}.`; }
  view('station'); save(); render(); look(at); working = true; document.body.classList.add('busy');
  if (!still) for (let k = 0; k < 4; k++) setTimeout(() => sparkle(at), 250 + k * 280);
  setTimeout(() => { working = false; document.body.classList.remove('busy'); story(t[3], () => { if (S.done % 4 === 0) chapterEnd(S.done / 4); else if (gift) toast(gift); }); }, still ? 400 : 1900);
}
// One half of a new generator always finds a place: an empty square, then the bag, then the lowest item's square.
function placeGen(k) {
  let i = freeCell(MID);
  if (i < 0) i = S.cells.findIndex((c, j) => j >= N && !c);
  if (i < 0) { let b = 99; for (let j = 0; j < N; j++) if (loose(j) && !S.cells[j].g && S.cells[j].l < b) { b = S.cells[j].l; i = j; } }
  if (i >= 0) put(i, { c: k, g: MAKE - 1 });
}
// The end of a chapter opens that chapter's luggage.
function chapterEnd(n) {
  const won = []; S.box.forEach((b, i) => { if (b && b <= n) { S.box[i] = 0; put(i, { c: rnd(kinds()), l: Math.min(MAX, n + 4) }); won.push(S.cells[i]); } });
  save(); render();
  modal(`<div class="plate">Chapter ${n} done</div><h2>${CHAPTERS[n - 1][0]}</h2><p>${CHAPTERS[n - 1][1]}</p>${won.length ? `<div class="won">${won.map(a => `<figure>${art(a)}<figcaption>${name(a)}</figcaption></figure>`).join('')}</div><p>The locked luggage has opened, and this was inside.</p>` : ''}${n === 3 ? `<p>It took you ${S.served} orders. Next, the workshop: tap the clipboard to spend your coins on ${UPALL} upgrades.</p>` : ''}<div class="row"><button class="pb" id="ok">${n < 3 ? `Start chapter ${n + 1}` : 'Keep playing'}</button></div>`, 'card');
  $('ok').onclick = close;
}
function upgrade(k) {
  if (!upOpen(k) || S.up[k] >= UPMAX || S.coins < upCost(k)) return;
  S.coins -= upCost(k); S.up[k]++; const n = upsDone(); [523, 659, 784, 1047].forEach((f, i) => tone(f, .2, .08, i * .07));
  if (n === UPALL) toast(`All ${UPALL} upgrades are done. The workshop has nothing left to teach you!`); else if (n % 10 === 0) toast(`${n} of ${UPALL} upgrades done!`);
  save(); render();
}
// Stops along the line: experience reaches them in order, and each one holds a gift.
function claim() {
  const st = stop(S.got); if (S.xp < st[0]) return;
  if (typeof st[1] === 'number') { S.coins += st[1]; toast(`You collected ${st[1].toLocaleString()} coins.`); }
  else {
    let to = freeCell(MID); if (to < 0) for (let i = N; i < ALL && to < 0; i++) if (!S.cells[i]) to = i;
    if (to < 0) return toast('Make a space on the board first, then collect this.');
    const a = { c: S.upg[st[1][0]] >= MAKE ? st[1][0] : 'tool', l: st[1][1] }; put(to, a); toast(`${name(a)}: it’s on your board.`);
  }
  S.got++; [659, 784, 988].forEach((f, i) => tone(f, .3, .08, i * .07)); save(); render();
}

// ---- guided start: Corrin shows one thing at a time, and the rest of the screen is dimmed
const at2 = f => S.cells.findIndex((a, i) => a && f(a, i));
// Two toolbox parts of this level: the second is loose too, or caught in cobwebs.
const part = (g, web) => { const f = (q, i) => open(i) && q.c === 'tool' && q.g === g, a = at2((q, i) => f(q, i) && loose(i)), b = at2((q, i) => i !== a && f(q, i) && stuck(i) === !!web); return a >= 0 && b >= 0 && [els[a], els[b]]; };
const GUIDE = [
  ['The toolbox is in pieces. <b>Merge 2 parts</b> to build it back up.', () => part(1, 0)],
  ['There’s another tray under those cobwebs. <b>Merge</b> yours onto it to pull it free.', () => part(2, 1)],
  ['Nearly there. <b>Merge</b> once more and it will be working again.', () => part(3, 1)],
  ['That’s a proper toolbox. <b>Tap it</b> to see what’s inside. It never runs out.', () => { const a = at2(q => works(q) && q.c === 'tool'); return a >= 0 && [els[a]]; }],
  ['A bolt, and there’s its match in the cobwebs. <b>Merge</b> them to make a cog.', () => { const a = at2((q, i) => loose(i) && q.c === 'tool' && q.l === 1), b = at2((q, i) => stuck(i) && open(i) && q.c === 'tool' && q.l === 1); return a >= 0 && b >= 0 && [els[a], els[b]]; }],
  ['Ilse has been asking for a cog. <b>Serve</b> it to her and she’ll pay you.', () => { const n = S.orders.findIndex(o => !match(o).includes(-1)); return n >= 0 && [$('orders').children[n]]; }],
  ['When you have enough coins, <b>tap the clipboard</b> and put this station right, one chore at a time.', () => { const t = TASKS[S.done]; if (!t || S.coins < t[1]) return false; view('bench'); return [$('chores')]; }],
];
function learn(k) { if (S.tut === k) S.tut++; }
function guide() {
  const g = $('guide'); let t = null;
  if (S.met && $('modal').hidden) while (S.tut < GUIDE.length && !(t = GUIDE[S.tut][1]())) S.tut++;
  if (!t) { g.hidden = true; if (S.tut >= GUIDE.length) S.tut = 9; return; }
  g.hidden = false; t[0].scrollIntoView({ block: 'nearest' });
  const q = t.map(e => e.getBoundingClientRect()), p = 7, x0 = Math.min(...q.map(r => r.left)) - p, y0 = Math.min(...q.map(r => r.top)) - p, x1 = Math.max(...q.map(r => r.right)) + p, y1 = Math.max(...q.map(r => r.bottom)) + p, W0 = innerWidth, H0 = innerHeight;
  const area = (e, x, y, w, h) => e.style.cssText = `left:${x}px;top:${y}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px`, d = g.querySelectorAll('.dim');
  area(d[0], 0, 0, W0, y0); area(d[1], 0, y1, W0, H0 - y1); area(d[2], 0, y0, x0, y1 - y0); area(d[3], x1, y0, W0 - x1, y1 - y0); area($('spot'), x0, y0, x1 - x0, y1 - y0);
  $('tip-text').innerHTML = GUIDE[S.tut][0];
  const tip = $('tip'), h = tip.offsetHeight, w = tip.offsetWidth, below = y1 + 12 + h < H0; tip.style.left = Math.max(10, Math.min(W0 - w - 10, (x0 + x1 - w) / 2)) + 'px'; tip.style.top = Math.max(10, below ? y1 + 12 : y0 - h - 12) + 'px';
  const f = $('finger'); f.hidden = still; f.className = t.length < 2 ? 'tap' : ''; if (!f.hidden) { const c = r => [r.left + r.width / 2, r.top + r.height / 2], a = c(q[0]), b = c(q[1] || q[0]); f.style.left = a[0] + 'px'; f.style.top = a[1] + 'px'; f.style.setProperty('--dx', b[0] - a[0] + 'px'); f.style.setProperty('--dy', b[1] - a[1] + 'px'); }
}
addEventListener('resize', () => guide());

// ---- drawing
const COIN = '<i class="coin"></i>';
$('ci').innerHTML = COIN;
const mk = i => `<button class="cell" data-i="${i}" tabindex="${i === MID ? 0 : -1}"></button>`;
$('board').innerHTML = Array.from({ length: N }, (_, i) => mk(i)).join('');
$('rack').innerHTML = '<span>Bag</span>' + Array.from({ length: ALL - N }, (_, i) => mk(N + i)).join('');
const els = [...document.querySelectorAll('.cell')], keys = [];
let sceneDone = -1;
// Rewrites part of the page only if it changed, so that a redraw can't swallow a tap or lose the keyboard's place.
const drawn = {}, draw = (id, html) => { if (drawn[id] !== html) $(id).innerHTML = drawn[id] = html; };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
function render() {
  const w = wants();
  els.forEach((el, i) => {
    const a = S.cells[i], sn = i < N ? S.snow[i] : 0, bx = i < N ? S.box[i] : 0, ic = !sn && stuck(i), key = sn ? 's' + sn : bx ? 'b' + bx : a ? a.c + (a.g ? 'g' + a.g : a.l) : '';
    if (keys[i] !== key) { keys[i] = key; el.innerHTML = sn ? pic(sn > 1 ? 'dirt' + (1 + i * 5 % 3) : i % 3 ? 'dirt0' : 'dirt4') : bx ? `<span class="bub">${bx < 10 ? pic('boxed') : COIN + `<b>${bx}</b>`}</span>${pic('i_lock', 'lock')}${bx < 10 ? `<em>${bx}</em>` : ''}` : a ? art(a) : ''; }
    el.className = 'cell' + (sn ? ' snow s' + sn : '') + (bx ? ' box' : '') + (ic ? ' ice' : '') + (!sn && !ic && a && !a.g && w[a.c + a.l] ? ' want' : '') + (i === sel ? ' sel' : '') + (!sn && works(a) ? ' gen' : '');
    if (pops.has(i)) { void el.offsetWidth; el.classList.add('pop'); }
    el.setAttribute('aria-label', sn ? 'Debris' : bx >= 10 ? `Locked bubble, ${bx} coins` : bx ? 'Locked luggage, opens after chapter ' + bx : a ? (ic ? 'Cobwebbed ' : '') + name(a) + (works(a) ? ', generator' : a.g ? ', generator part' : '') + ', level ' + level(a) : i < N ? 'Empty' : 'Empty rack space');
  });
  pops.clear();
  $('coins').textContent = S.coins.toLocaleString();
  draw('orders', S.orders.map((o, n) => {
    const m = match(o), ok = !m.includes(-1), pay = payFor(o);
    return `<div class="ord ${ok ? 'rdy' : ''}" data-n="${n}"><div class="por" title="${WHO[o.who][0]}, ${WHO[o.who][1]}">${face(o.who)}</div><span class="pay">${COIN}+${pay}</span><div class="need">${o.need.map(([k, l], j) => `<span class="${m[j] >= 0 ? 'ok' : ''}" title="${CH[k][1][l - 1]}">${itemPic(k, l)}</span>`).join('')}</div><button class="go" id="ord-${n}" ${ok ? '' : 'disabled'} aria-label="${ok ? 'Serve ' : ''}${WHO[o.who][0]}${ok ? '' : ' wants'} ${o.need.map(([k, l]) => CH[k][1][l - 1]).join(' and ')} for ${pay} coins">Serve</button></div>`;
  }).join(''));
  const over = S.done >= TASKS.length, ch = Math.floor(S.got / 4), stops = [0, 1, 2, 3].map(i => stop(ch * 4 + i)), from = ch ? stop(ch * 4 - 1)[0] : 0, ready = S.xp >= stop(S.got)[0];
  const pos = stops.reduce((p, [x], i) => { const lo = i ? stops[i - 1][0] : from; return p + 25 * Math.max(0, Math.min(1, (S.xp - lo) / (x - lo))); }, 0);
  draw('line', `<div class="hd"><b><small>${over ? `Level ${S.got + 1}` : `Chapter ${Math.floor(S.done / 4) + 1}`}</small>${over ? 'Down the line' : CHAPTERS[Math.floor(S.done / 4)][0]}</b><span>${ready ? 'Tap your gift' : `${S.xp.toLocaleString()} / ${stop(S.got)[0].toLocaleString()}`}${pic('i_xp')}</span></div><div class="rail"><i style="width:${pos}%"></i>${stops.map(([x, r], i) => { const k = ch * 4 + i, st = k < S.got ? 'had' : k === S.got && ready ? 'now' : ''; return `<button class="stop ${st}" style="left:${(i + 1) * 25}%" ${st === 'now' ? 'id="claim"' : 'disabled'} aria-label="Gift at ${x} experience${st === 'had' ? ', collected' : st === 'now' ? ', ready to collect' : ''}">${typeof r === 'number' ? COIN + `<small>${r}</small>` : itemPic(r[0], r[1])}</button>`; }).join('')}</div>`);
  if (sceneDone !== S.done) { sceneDone = S.done; showScene(S.done); }
  const t = TASKS[S.done], up = nextUp(), can = t ? S.coins >= t[1] : up && S.coins >= upCost(up), n = upsDone();
  draw('task', (t ? `<span class="who">${face(t[3][0][0])}</span><div class="job"><h2>${t[0]}</h2><p>${t[2]}</p></div><button class="pb" id="fix" ${can ? '' : 'disabled'} aria-label="Start: ${t[1]} coins">${can ? 'Start ' : ''}${COIN}${can ? '' : S.coins.toLocaleString() + '/'}${t[1].toLocaleString()}</button>` : `<span class="who">${face('corrin')}</span><div class="job"><h2>${up ? `Workshop: ${n} of ${UPALL}` : 'The night train runs again'}</h2><p>${up ? `Next: ${upName(up)}, for ${upCost(up).toLocaleString()} coins.` : `All ${UPALL} upgrades are done, and there are always more gifts down the line.`}</p></div>${up ? '<button class="pb" id="to-shop">Upgrade</button>' : ''}`)
    + (t ? `<div id="prog" title="${S.done} of ${TASKS.length} repairs">${TASKS.map((_, i) => `<i class="${i < S.done ? 'd' : ''}"></i>`).join('')}</div>` : `<div id="prog" title="${n} of ${UPALL} upgrades">${UPS.map((_, i) => `<i class="${i < Math.floor(n / UPMAX) ? 'd' : ''}"></i>`).join('')}</div>`));
  $('rumour').textContent = `“${RUMOURS[S.served % RUMOURS.length]}”`;
  $('mark').hidden = !t; if (t) { const [x, y] = spot(S.done); $('mark').style.left = x + '%'; $('mark').style.top = y + '%'; $('mark').setAttribute('aria-label', 'Next repair: ' + t[0]); $('mark').classList.toggle('dot', !!can); }
  const shelf = Object.keys(CH).map(k => `<button data-k="${k}" ${S.upg[k] ? '' : 'disabled'}>${genPic(k, S.upg[k] || MAKE)}<span>${S.upg[k] ? GEN[k][S.upg[k] - 1] : 'Locked'}</span>${S.upg[k] ? `<span>${S.seen[k] || 0} of ${MAX} found</span>` : ''}</button>`).join(''); draw('gens', shelf);
  $('t-station').classList.toggle('dot', ready);
  $('chores').classList.toggle('dot', !!can); $('chap').textContent = over ? S.got + 1 : Math.floor(S.done / 4) + 1; $('front').style.backgroundImage = `url(${url('st' + S.done)})`;
  const kept = S.cells.slice(N).filter(Boolean).length; $('kept').textContent = kept; $('kept').hidden = !kept;
  $('mus').classList.toggle('off', !S.mus); $('snd').classList.toggle('off', !S.snd);
  $('mus').setAttribute('aria-pressed', !!S.mus); $('snd').setAttribute('aria-pressed', !!S.snd);
  info(); guide();
}
// Where each repair is, as a percentage of the picture: on the phone's tall view, then on the wide one. scene.py prints these.
const SPOTS = [[[34.8, 65.6], [50.6, 45], [27.4, 57.6], [20, 62.1], [36.5, 44.7], [30.9, 62.2], [53.7, 54.6], [66.7, 57.8], [78.8, 51.6], [44.2, 72.5], [92, 59.3], [79.3, 61.3]],
  [[36.5, 67.6], [49.8, 36.2], [29.8, 53.1], [21.3, 62.7], [37.3, 34.2], [32.2, 62.6], [53.5, 50.4], [64.7, 56.7], [75.8, 46.1], [46.8, 77.1], [90.4, 57.5], [77.5, 59.8]]];
const phone = matchMedia('(max-width:899px)'), view1 = d => (phone.matches ? 'home' : 'st') + d, spot = n => SPOTS[phone.matches ? 0 : 1][Math.min(11, n)];
let live = 0;
function showScene(d) {   // cross-fade to the station as it now stands
  const im = new Image(), my = ++live; im.src = url(view1(d)); im.alt = `Cloudberry Halt station, ${d} of ${TASKS.length} repairs finished`; im.draggable = false;
  const put = () => { if (my !== live) return; const old = [...$('pics').children]; $('pics').append(im); if (old.length && !still) im.animate([{ opacity: 0 }, { opacity: 1 }], 1400).onfinish = () => old.forEach(o => o.remove()); else old.forEach(o => o.remove()); };
  im.onload = put; if (d < TASKS.length) new Image().src = url(view1(d + 1));
}
phone.addEventListener('change', () => { sceneDone = -1; render(); });
// Turn the view towards a repair.
function look(n) { const w = $('scene'), x = $('world').offsetWidth * spot(n)[0] / 100 - w.clientWidth / 2; w.scrollTo({ left: x, behavior: still ? 'auto' : 'smooth' }); }
function sparkle(n) {
  const q = $('world').getBoundingClientRect(), [x, y] = spot(n);
  for (let k = 0; k < 9; k++) { const d = document.createElement('i'), a = Math.random() * 6.28, r = 30 + Math.random() * 70, z = 8 + Math.random() * 14; d.className = 'fx star'; d.style.cssText = `left:${q.left + q.width * x / 100}px;top:${q.top + q.height * y / 100}px;width:${z}px;height:${z}px;margin:${-z / 2}px`; document.body.append(d);
    d.animate([{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(120deg) scale(1.2)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * r * 1.2}px,${Math.sin(a) * r * 1.2 + 12}px) rotate(180deg) scale(0)`, opacity: 0 }], 900).onfinish = () => d.remove(); }
}
if (!still) $('flakes').innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="left:${i * 6.3 + 1}%;--s:${3 + i * 7 % 5}px;animation-duration:${9 + i * 5 % 8}s;animation-delay:-${i * 3.7 % 13}s"></i>`).join('');
{ let g = null; const w = $('scene');              // with a mouse, drag the view; fingers scroll it already
  w.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.target.closest('button')) g = [e.clientX, w.scrollLeft]; });
  addEventListener('pointermove', e => { if (g) w.scrollLeft = g[1] - e.clientX + g[0]; }); addEventListener('pointerup', () => g = null); }
function info() {
  const a = sel >= 0 && open(sel) ? S.cells[sel] : null, b = (id, t, x = '', dis = '') => `<button class="sb" id="${id}" ${dis}>${t}${x ? `<small>${x}</small>` : ''}</button>`;
  let head = '', txt, act = '';
  if (!a) {
    txt = undo ? `Sold: ${name(undo[1]).toLowerCase()}.` : S.served < 1 ? '<b>MERGE</b> two matching things. <b>TAP</b> a generator to produce more.' : '<b>TAP</b> an item to read its details here.';
    act = undo ? b('a-undo', 'Undo', `${COIN}-${price(undo[1])}`) : '';
  } else if (a.g) {
    head = `${name(a)} (Lvl ${level(a)})`;
    txt = stuck(sel) ? '<b>MERGE</b> a matching one onto it to pull it out of the cobwebs.' : (a.g < GMAX ? '<b>MERGE</b> to reach its next level. ' : '') + (works(a) ? '<b>TAP</b> to produce new items.' : `It works from level ${MAKE}.`);
    const grow = a.g === GMAX && S.up[a.c] < UPMAX, spare = sellable(sel);   // there is room for two buttons; the journal shows the items too
    act = (grow && spare ? '' : b('a-chain', 'Items')) + (grow ? b('a-up', 'Upgrade') : '') + (spare ? b('a-sell', 'Sell', `${COIN}+${price(a)}`) : '');
  } else if (stuck(sel)) {
    head = `${name(a)} (Lvl ${a.l})`; txt = '<b>MERGE</b> a matching one onto it to pull it out of the cobwebs.';
  } else {
    head = `${name(a)} (Lvl ${a.l})`; txt = a.l < MAX ? '<b>MERGE</b> to reach its next level.' : ABOUT[a.c][a.l - 1];
    act = (a.l < MAX ? b('a-boost', 'Boost') : '') + (a.l > 1 ? b('a-split', 'Split') : '') + b('a-sell', 'Sell', `${COIN}+${a.l}`);
  }
  $('info').className = head ? 'on' : ''; draw('info', (head ? `<h3>${head}</h3>` : '') + `<div class="txt">${txt}</div><div class="act">${act}</div>`);
}
let tt; function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); }

// ---- dialogs
let back = null;
function modal(html, k = '') { if ($('modal').hidden) back = document.activeElement; $('modal').innerHTML = `<div class="box ${k}">${html}</div>`; $('modal').className = k === 'vn' ? 'stage' : ''; $('modal').hidden = false; $('guide').hidden = true; $('modal').querySelector('.pb')?.focus(); }
function close() { $('modal').hidden = true; if (back?.isConnected) back.focus(); guide(); }
function story(lines, then) {
  let i = 0, left = '', right = '', prev = '';     // Tansy stands on the left, and whoever she is with on the right
  const end = () => { then ? ($('modal').hidden = true, then()) : close(); if ($('modal').hidden) close(); };
  const frame = (k, body, buttons) => {
    if (k === 'tansy') left = k; else right = k;
    const who = (n, side) => n ? `<div class="act ${side} ${n === k ? 'on' : 'off'} ${n !== prev && n === k ? 'in' : ''}">${face(n)}</div>` : '';
    modal(`<div class="cast">${who(left, 'l')}${who(right, 'r')}</div><div class="bubble ${k === 'tansy' ? 'l' : 'r'}"><h2>${WHO[k][0]}<small>${WHO[k][1]}</small></h2>${body}<div class="row">${buttons}</div></div>`, 'vn'); prev = k;
    $('modal').querySelector('.vn').style.backgroundImage = `linear-gradient(rgba(255,240,205,.12),rgba(60,40,70,.38)),url(${url(view1(S.done))})`;
    if ($('skip')) $('skip').onclick = ev => { ev.stopPropagation(); end(); };
  };
  const step = () => {
    if (i >= lines.length) return end();
    const q = lines[i++], more = i < lines.length, skip = more ? '<button class="pb q" id="skip">Skip</button>' : '';
    if (q[0] === '?') {
      frame('tansy', '<p>What does Tansy do?</p>', skip + q.slice(1).map((o, n) => `<button class="pb" id="pick-${n}">${o[0]}</button>`).join(''));
      q.slice(1).forEach((o, n) => $('pick-' + n).onclick = () => { frame(o[1], `<p>${o[2]}</p>`, skip + '<button class="pb" id="next">Next</button>'); $('next').onclick = step; $('next').focus(); });
      $('pick-0').focus();
    } else { frame(q[0], `<p>${q[1]}</p>`, skip + '<button class="pb" id="next">Next</button>'); $('next').onclick = step; $('next').focus(); }
  };
  step();
}
// Anywhere on a story scene moves it on, unless there is a choice to make.
$('modal').addEventListener('click', ev => { if (!ev.target.closest('button') && $('modal').className === 'stage') $('next')?.click(); });
const intro = () => story(INTRO, () => { S.met = 1; save(); view('bench'); });
function chain(k) { modal(`<div class="plate">${CH[k][0]}</div><div class="chain six">${GEN[k].map((s, i) => `<span class="${i < (S.upg[k] || 0) ? '' : 'un'}" title="${i < (S.upg[k] || 0) ? s : 'Not found yet'}">${genPic(k, i + 1)}</span>`).join('')}</div><p>It produces from level ${MAKE}, and each level after that gives better items. Spare parts turn up while you tap. ${S.upg[k] >= GMAX ? `The workshop has taken it to level ${GMAX + S.up[k]} of ${GMAX + UPMAX}.` : `From level ${GMAX}, the workshop takes over.`}</p><div class="chain">${CH[k][1].map((s, i) => `<span class="${i < (S.seen[k] || 0) ? '' : 'un'}" title="${i < (S.seen[k] || 0) ? CH[k][1][i] : 'Not found yet'}">${itemPic(k, i + 1)}</span>`).join('')}</div><p>Two of a kind make the next one along.</p><div class="row"><button class="pb" id="ok">Close</button></div>`, 'card'); $('ok').onclick = close; }
// The journal: the latest rumour, and every generator with what it has made.
function journal() {
  modal(`<div class="plate">Journal</div><button class="x" id="ok" aria-label="Close">×</button><h3 class="rule">Heard at the counter</h3><p class="rum">${$('rumour').textContent}</p><h3 class="rule">Your collection</h3><div class="shelf">${$('gens').innerHTML}</div>`, 'card');
  $('ok').onclick = close; $('modal').querySelector('.shelf').onclick = ev => { const b = ev.target.closest('button'); if (b && !b.disabled) chain(b.dataset.k); };
}
// The clipboard: the next repair, what it earns, and how far along the chapter is.
function chores() {
  learn(6); save();
  const t = TASKS[S.done]; if (!t) return shop();
  const can = S.coins >= t[1], c = Math.floor(S.done / 4), n = S.done - c * 4;
  modal(`<div class="plate">Chores</div><button class="x" id="ok" aria-label="Close">×</button>` + `<div class="note"><span>${face(t[3][0][0])}</span><div><h2>${t[0]}</h2><p>${t[2]}</p></div></div><h3 class="rule">Rewards</h3><div class="gifts"><span>${pic('i_xp')}<b>15</b></span>${t[4] ? `<span>${genPic(t[4], MAKE)}<b>New</b></span>` : ''}</div><button class="pb green" id="start" ${can ? '' : 'disabled'}>Start ${COIN}${t[1].toLocaleString()}</button>${can ? '' : `<p class="short">Serve customers to earn ${(t[1] - S.coins).toLocaleString()} more coins.</p>`}
    <div class="row"><button class="see" id="see">See the station</button><button class="see" id="to-shop2">Workshop (${upsDone()} of ${UPALL})</button></div><div class="day"><div class="cal"><small>Chapter</small><b>${c + 1}</b></div><div class="seg">${[0, 1, 2, 3].map(i => `<i class="${i < n ? 'd' : ''}"></i>`).join('')}</div><span>${pic('boxed')}</span></div>`, 'card');
  $('ok').onclick = close; $('see').onclick = () => { close(); view('station'); };
  $('to-shop2').onclick = () => shop(); $('start').onclick = () => { $('modal').hidden = true; repair(); };
}
// The workshop. It redraws in place after each upgrade, so the list stays where it was scrolled to.
const upName = k => CH[k] ? GEN[k][GMAX - 1] : SHOP[k][0];
const upPic = k => CH[k] ? genPic(k, GMAX) : k === 'tips' ? COIN : pic({ hands: 'i_hand', clock: 'tool2', luck: 'plant7', fame: 'i_xp' }[k]);
function shop(show) {
  modal(`<div class="plate">Workshop</div><button class="x" id="ok" aria-label="Close">×</button><div id="purse"></div><div id="ups"></div>`, 'card');
  const fill = () => {
    $('purse').innerHTML = `<b>${upsDone()} of ${UPALL} upgrades</b><span>${COIN}${S.coins.toLocaleString()}</span>`;
    $('ups').innerHTML = UPS.map(k => {
      const n = S.up[k], full = n >= UPMAX, val = SHOP[k][2], ok = upOpen(k);
      return `<div class="up ${full ? 'full' : ''}" id="row-${k}"><span class="pi">${upPic(k)}</span><div><h3>${upName(k)}<small>Lvl ${CH[k] ? (ok ? GMAX + n : S.upg[k] || 0) : n}</small></h3><p>${ok ? `<b>${val(n)}${full ? '' : ' → ' + val(n + 1)}</b> ${SHOP[k][3]}` : `Merge parts to level ${GMAX} first.`}</p><div class="pips">${Array.from({ length: UPMAX }, (_, i) => `<i class="${i < n ? 'd' : ''}"></i>`).join('')}</div></div>${full ? '<em>Done</em>' : `<button class="pb" data-k="${k}" ${ok && S.coins >= upCost(k) ? '' : 'disabled'} aria-label="Upgrade ${upName(k)} for ${upCost(k)} coins">${ok ? COIN + upCost(k).toLocaleString() : pic('i_lock')}</button>`}</div>`;
    }).join('');
  };
  fill(); $('ok').onclick = close; ($('ups').querySelector(`.pb[data-k="${show}"]:not(:disabled)`) || $('ok')).focus({ preventScroll: !show });
  if (show) $('row-' + show).scrollIntoView({ block: 'nearest' });
  $('ups').onclick = ev => {
    const k = ev.target.closest('.pb')?.dataset.k; if (!k) return; upgrade(k); fill();
    if (!still) $('row-' + k).querySelector('.pi').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3) rotate(-6deg)' }, { transform: 'scale(1)' }], 320);
    ($('ups').querySelector(`.pb[data-k="${k}"]:not(:disabled)`) || $('ok')).focus({ preventScroll: true });
  };
}
const pack = () => btoa(JSON.stringify(S));
function menu() {
  modal(`<div class="plate">Menu</div><p>Your game saves by itself. To move it to or from another device, copy the code there, paste it here and choose Load code.</p><textarea id="code" aria-label="Save code" spellcheck="false"></textarea><div class="row"><button class="pb q" id="wipe">Start over</button><button class="pb q" id="load">Load code</button><button class="pb q" id="copy">Copy code</button><button class="pb" id="ok">Close</button></div>
<p><b>Boost</b> raises an item one level, <b>Split</b> turns it into two of the level below, and <b>Tidy up</b> merges every spare pair (the broom), but leaves working generators alone. All three are free and unlimited. The <b>Workshop</b>, on the clipboard, sells ${UPALL} upgrades. On a keyboard, use the arrow keys to move around, Enter to pick an item up or put it down, and Enter to tap a generator.</p><p class="ver">Version ${VERSION}</p>`, 'card');
  $('code').value = pack(); $('ok').onclick = close;
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('code').value); toast('Save code copied.'); } catch { $('code').select(); toast(document.execCommand('copy') ? 'Save code copied.' : 'Hold the code, then choose Copy.'); } };
  $('load').onclick = () => { let s = null; try { s = clean(JSON.parse(atob($('code').value.trim()))); } catch {} if (!s) return toast('That code isn’t a Cloudberry Halt save.'); S = s; fillOrders(); sel = -1; undo = null; save(); render(); close(); toast('Game loaded.'); };
  $('wipe').onclick = () => { modal('<div class="plate">Start over?</div><p>This erases your coins, items and repairs. It can’t be undone.</p><div class="row"><button class="pb q" id="yes">Erase and start over</button><button class="pb" id="ok">Keep my game</button></div>', 'card'); $('ok').onclick = close; $('yes').onclick = () => { S = fresh(); fillOrders(); sel = -1; undo = null; save(); render(); close(); intro(); }; };
}

// ---- input
let drag = null;
const cellAt = (x, y) => { const el = document.elementFromPoint(x, y)?.closest?.('.cell'); return el ? +el.dataset.i : -1; };
function endDrag() { if (!drag) return; clearTimeout(drag.hold); clearInterval(drag.rep); drag.ghost?.remove(); els.forEach(el => el.classList.remove('to', 'lift')); drag = null; }
document.querySelector('.tray').addEventListener('pointerdown', ev => {
  const el = ev.target.closest('.cell'); if (!el || drag || ev.button) return;
  const i = +el.dataset.i; if (i < N && S.box[i] && !S.snow[i]) toast(S.box[i] < 10 ? `This luggage opens when you finish chapter ${S.box[i]}.` : 'Merge two items beside this bubble to pop it.');
  if (!open(i) || !S.cells[i]) { if (sel >= 0) { sel = -1; render(); } return; }
  drag = { i, x: ev.clientX, y: ev.clientY, id: ev.pointerId };
  if (works(S.cells[i]) && !stuck(i)) drag.hold = setTimeout(() => { const d = drag; d.held = true; const go = () => { if (!tapGen(i)) clearInterval(d.rep); }; d.rep = setInterval(go, 100); go(); }, 260);
});
addEventListener('pointermove', ev => {
  if (!drag || ev.pointerId !== drag.id || drag.held || stuck(drag.i)) return;
  if (!drag.ghost) {
    if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 7) return;
    clearTimeout(drag.hold); const s = els[drag.i].clientWidth;
    drag.ghost = document.createElement('div'); drag.ghost.id = 'ghost'; drag.ghost.style.width = drag.ghost.style.height = s + 'px'; drag.s = s;
    drag.ghost.innerHTML = art(S.cells[drag.i]); document.body.append(drag.ghost); els[drag.i].classList.add('lift');
  }
  drag.ghost.style.transform = `translate(${ev.clientX - drag.s / 2}px,${ev.clientY - drag.s / 2}px) scale(1.12)`;
  const t = cellAt(ev.clientX, ev.clientY);
  if (t !== drag.t) { els[drag.t]?.classList.remove('to'); if (t >= 0 && t !== drag.i && open(t)) els[t].classList.add('to'); drag.t = t; }
});
addEventListener('pointerup', ev => {
  if (!drag || ev.pointerId !== drag.id) return;
  const d = drag, t = cellAt(ev.clientX, ev.clientY); endDrag();
  if (d.held) return;
  if (d.ghost) {
    const inBag = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('#bag');
    if (inBag && d.i < N) { const to = S.cells.findIndex((c, j) => j >= N && !c); if (to < 0) toast('The bag is full.'); else { move(d.i, to); sel = -1; render(); } }
    else if (t >= 0) move(d.i, t);
  }
  else if (works(S.cells[d.i])) tapGen(d.i);
  else { sel = sel === d.i ? -1 : d.i; render(); }
});
addEventListener('pointercancel', endDrag); addEventListener('blur', endDrag);
document.querySelector('.tray').addEventListener('keydown', ev => {
  const i = +ev.target.dataset?.i; if (Number.isNaN(i)) return;
  const col = i < N ? i % W : i - N + 1, row = i < N ? Math.floor(i / W) : H;
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
  if (d) {
    const y = Math.max(0, Math.min(H, row + d[1])), x = Math.max(y === H ? 1 : 0, Math.min(6, col + d[0])), j = y === H ? N + x - 1 : y * W + x;
    if (y === H) bag(true); els[i].tabIndex = -1; els[j].tabIndex = 0; els[j].focus(); ev.preventDefault();
  } else if (ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault();
    if (sel >= 0 && sel !== i && loose(sel) && open(i) && (same(S.cells[sel], S.cells[i]) || !works(S.cells[sel]) && !works(S.cells[i]))) move(sel, i), sel = -1, render();
    else if (works(S.cells[i]) && open(i)) tapGen(i);
    else { sel = sel === i || !S.cells[i] || !open(i) ? -1 : i; render(); }
  }
});
$('orders').onclick = ev => { const b = ev.target.closest('.ord'); if (b) deliver(+b.dataset.n); };
$('task').onclick = ev => { if (ev.target.closest('#fix')) repair(); if (ev.target.closest('#to-shop')) shop(nextUp()); };
$('line').onclick = ev => { if (ev.target.closest('#claim')) claim(); };
$('tip-skip').onclick = () => { S.tut = 9; save(); render(); };
$('gens').onclick = ev => { const b = ev.target.closest('button'); if (b && !b.disabled) chain(b.dataset.k); };
$('info').onclick = ev => { const a = S.cells[sel]; ({ 'a-boost': () => boost(sel), 'a-split': () => split(sel), 'a-sell': () => sell(sel), 'a-undo': unsell, 'a-chain': () => chain(a.c), 'a-up': () => shop(a.c) })[ev.target.closest('button')?.id]?.(); };
const view = v => { document.querySelector('.app').dataset.view = v; for (const k of ['bench', 'station']) $('t-' + k).setAttribute('aria-pressed', k === v); if (v === 'station') { scrollTo(0, 0); look(S.done); } };
$('t-bench').onclick = () => view('bench'); $('t-station').onclick = () => view('station');
$('menu').onclick = menu; $('chores').onclick = chores; $('mark').onclick = chores; $('journal').onclick = journal; $('broom').onclick = tidy;
const bag = on => { $('rack').hidden = !on; $('bag').setAttribute('aria-expanded', on); };
$('bag').onclick = () => bag($('rack').hidden); bag(false);
$('snd').onclick = () => { S.snd ^= 1; save(); render(); ping(3); };
$('mus').onclick = () => { S.mus ^= 1; save(); render(); audio(); };
$('modal').addEventListener('keydown', ev => {
  if (ev.key === 'Escape') ($('skip') || $('ok') || $('next') || $('pick-0'))?.click();
  if (ev.key === 'Tab') { const f = [...$('modal').querySelectorAll('button:not(:disabled),textarea')], k = f.indexOf(document.activeElement) + (ev.shiftKey ? -1 : 1); f[(k + f.length) % f.length].focus(); ev.preventDefault(); }
});

// The Android back button calls this. True means the game used the press.
window.gameBack = () => {
  if (!$('modal').hidden) { const b = $('ok') || $('skip') || $('next') || $('pick-0'); b.click(); return true; }
  if (document.querySelector('.app').dataset.view === 'station' && innerWidth < 900) { view('bench'); return true; }
  push(); return false;
};

// ---- sound: a slow waltz that writes its own tune over a fixed set of chords
let ac, out, room, fx, bar = 0, at = 0;
function audio() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    room = ac.createConvolver(); const im = ac.createBuffer(2, ac.sampleRate * 2.2, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = im.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
    const wet = ac.createGain(); wet.gain.value = .22; room.buffer = im; out.connect(room); fx = ac.createGain(); fx.connect(ac.destination); fx.connect(room); room.connect(wet).connect(ac.destination); at = ac.currentTime + .1; setInterval(music, 250); }
  if (ac.state === 'suspended') ac.resume().catch(() => { });
  out.gain.setTargetAtTime(S.mus && !document.hidden ? .5 : 0, ac.currentTime, .15);
}
function voice(f, t, len, vol, type, to) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .05); }
const hz = m => 440 * 2 ** ((m - 69) / 12);
const CHORDS = [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57], [52, 55, 59], [45, 48, 52], [47, 51, 54], [47, 50, 54]];
let note = 74;
function music() {
  if (at < ac.currentTime) at = ac.currentTime + .05;
  while (at < ac.currentTime + .7) {
    const ch = CHORDS[bar % 8], b = .66;
    voice(hz(ch[0] - 12), at, 1.2, .16, 'triangle', out);
    for (const k of [1, 2]) for (const m of ch.slice(1)) voice(hz(m), at + k * b, .4, .05, 'triangle', out);
    const tones = ch.flatMap(m => [m + 12, m + 24]).filter(m => m > 66 && m < 87);
    for (const k of bar % 8 === 7 ? [0] : [0, 1, 2, 2.5]) if (k === 0 || Math.random() < .55) { const best = tones.filter(m => m !== note).sort((x, y) => Math.abs(x - note) - Math.abs(y - note)); note = best[Math.floor(Math.random() * Math.min(3, best.length))]; voice(hz(note), at + k * b, 1, .11, 'sine', out); voice(hz(note + 12), at + k * b, .4, .025, 'sine', out); }
    at += 3 * b; bar++;
  }
}
function tone(f, len, vol, delay = 0) { if (S.snd && ac && ac.state === 'running') { voice(f, ac.currentTime + delay, len, vol, 'sine', fx); voice(f * 2.76, ac.currentTime + delay, len * .45, vol * .22, 'sine', fx); }; }
const ping = l => { const f = hz(64 + [0, 2, 4, 7, 9, 12, 14, 16][l]); tone(f, .5, .11); tone(f * 1.5, .8, .06, .07); };
addEventListener('pointerdown', audio); addEventListener('keydown', audio); addEventListener('visibilitychange', () => ac && audio());

S = readLocal() || fresh(); fillOrders(); render(); if (!S.met) intro();
connect();
}
