// Tidying Up. World: 400 units wide, table top at y=0, up is negative. 120 sim steps a second.
const game = (() => {
const { Engine, Bodies, Body, Composite, Events, Vertices } = Matter;
const $ = id => document.getElementById(id), cv = $('view');
let c = cv.getContext('2d');                               // current drawing target
const INK = '#12302e', HZ = 120, CM = .4, FLOOR = 92;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const store = { get(k) { try { return localStorage[k]; } catch { return; } }, set(k, v) { try { localStorage[k] = v; } catch {} native.save(k, v); } };

// ---------- items: shape (parts in local units), weight, grip ----------
const poly = pts => ({ pts }), box = (x, y, w, h) => poly([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]);
const oval = (x, y, rx, ry, n = 14) => poly(Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 2 * Math.PI; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; }));
const ITEMS = {
  toaster: { name: 'Toaster', parts: [box(0, 0, 74, 50)], mass: 6, grip: .8 },
  cat: { name: 'Cat', parts: [poly([[-42,22],[-42,2],[-28,-14],[-4,-20],[22,-16],[40,0],[42,22]])], mass: 5, grip: 1 },
  fan: { name: 'Desk fan', parts: [oval(0, -12, 29, 29), box(0, 33, 50, 12)], mass: 2.6, grip: .7, mirror: 1 },
  mail: { name: 'Unread mail', parts: [box(0, 0, 78, 24)], mass: 1.6, grip: .09 },
  oranges: { name: 'Bag of oranges', parts: [poly([[-30,20],[-33,4],[-20,-16],[0,-21],[20,-16],[33,4],[30,20]])], mass: 2.6, grip: .9 },
  bottle: { name: 'Soda bottle', parts: [box(0, 10, 30, 66), box(0, -34, 14, 22)], mass: 2, grip: .6 },
  board: { name: 'Ironing board', parts: [poly([[-78,-7],[60,-7],[78,-2],[78,3],[60,7],[-78,7]])], mass: 2.8, grip: .8 },
  laptop: { name: 'Laptop', parts: [box(0, 24, 88, 9), poly([[34,20],[43,20],[57,-34],[49,-36]])], mass: 2.6, grip: .7 },
  takeaway: { name: 'Takeaway', parts: [poly([[-24,-20],[24,-20],[19,22],[-19,22]])], mass: 1.5, grip: .13 },
  sponge: { name: 'Wet sponge', parts: [box(0, 0, 62, 26)], mass: 1.4, grip: 1 },
  ball: { name: 'Yoga ball', parts: [oval(0, 0, 31, 31, 24)], mass: 1.8, grip: .8, bounce: .6 },
  cactus: { name: 'Cactus', parts: [poly([[-19,12],[19,12],[14,38],[-14,38]]), box(0, -12, 24, 48)], mass: 2.4, grip: .8 },
  clock: { name: 'Alarm clock', parts: [oval(0, 0, 25, 25, 16), box(0, 24, 34, 6)], mass: 2, grip: .7 },
  bowl: { name: 'Goldfish bowl', parts: [poly([[-18,23],[-30,8],[-30,-6],[-20,-23],[20,-23],[30,-6],[30,8],[18,23]])], mass: 3, grip: .7 },
  vacuum: { name: 'Robot vacuum', parts: [box(0, 0, 84, 18)], mass: 3.4, grip: .9 },
  orange: { name: 'Orange', parts: [], mass: .5, grip: .3 },
  slab: { name: 'Dead laptop', parts: [box(0, 0, 88, 13)], mass: 2.6, grip: .5 }
};
const DECK = ['toaster', 'cat', 'fan', 'mail', 'oranges', 'bottle', 'board', 'laptop', 'takeaway', 'sponge', 'ball', 'cactus', 'clock', 'bowl', 'vacuum'];
// key: [album title, captions, the two items]
const REACT = {
  cat: ['Cat launch', ['The cat has resigned.', 'The cat would like a word.'], ['toaster', 'cat']],
  mail: ['Final notice', ['You have been evicted.', 'Paperless billing achieved.'], ['fan', 'mail']],
  bowl: ['Bowling night', ['Strike.', 'Five a day, all at once.'], ['board', 'oranges']],
  leak: ['Liquid damage', ['Your work was not saved.', 'It was only one drop.'], ['bottle', 'laptop']],
  drip: ['Deep clean', ['Moisture detected.', 'You did say wipe the laptop.'], ['sponge', 'laptop']],
  puck: ['Hockey night', ['Extra greasy, as requested.', 'He shoots...'], ['takeaway', 'bottle']],
  bang: ['Core workout', ['Namaste.', 'Inner peace has burst.'], ['cactus', 'ball']],
  juice: ['Fresh juice', ['With bits.', 'Hand-squeezed. Sort of.'], ['cactus', 'oranges']],
  alarm: ['Morning person', ['Five more minutes denied.', 'The cat is up. So is everything else.'], ['clock', 'cat']],
  ride: ['Company car', ['The cat drives now.', 'No licence. No regrets.'], ['vacuum', 'cat']],
  dark: ['Fuse box', ['Who turned off the lights?', 'The fish is fine. The fuse is not.'], ['bowl', 'toaster']],
  swell: ['Big sponge', ['It was thirsty.', 'The fish has moved house.'], ['bowl', 'sponge']]
};
const PARTNERS = Object.values(REACT).map(r => r[2]);
const album = {};

let engine, S, held, bits = [], cam = 0, slow = 0, shake = 0, sayT = 0, sx = 200, dpr = 1, H = 700, mode = 'demo';
let best = 0, muted = false, padT = 0, padB = 0;           // pads: notch and home bar, in world units
function restore(saved) {                                  // the iPhone app's own storage wins over the browser's
  const get = k => saved[k] ?? store.get(k);
  best = +get('tidy-best') || 0; muted = get('tidy-mute') === '1';
  try { const a = JSON.parse(get('tidy-album') || '{}'); for (const k in REACT) if (+a?.[k] > 0) album[k] = +a[k]; } catch {}
  try { const d = JSON.parse(get('tidy-daily') || '{}'); if (/^\d{4}-\d\d-\d\d$/.test(d?.day)) Object.assign(daily, { day: d.day, tries: +d.tries || 0, best: +d.best || 0, streak: +d.streak || 0, seen: Array.isArray(d.seen) ? d.seen.filter(k => REACT[k]) : [] }); } catch {}
}

function make(type, x, y, turns = 0, flip = false) {
  const d = ITEMS[type], parts = d.parts.map(p => {
    const v = p.pts.map(([x, y]) => ({ x, y })), m = Vertices.centre(v);
    return Body.create({ position: m, vertices: v });
  });
  const b = type === 'orange' ? Bodies.circle(0, 0, 9) : parts.length > 1 ? Body.create({ parts }) : parts[0];
  b.off = { x: -b.position.x, y: -b.position.y };          // body centre -> drawing origin
  Body.setMass(b, d.mass);
  for (const p of b.parts) { p.friction = d.grip; p.frictionStatic = type === 'mail' ? 1 : 3; p.restitution = d.bounce || (type === 'orange' ? .35 : .03); p.slop = .03; }
  b.frictionAir = .008;
  Object.assign(b, { kind: type, flip, born: S.t, touch: -9, sheets: 6, size: 1 });
  const a = turns * Math.PI / 2, o = rot(-b.off.x, -b.off.y, a);
  Body.setAngle(b, a); Body.setPosition(b, { x: x + o.x, y: y + o.y }); Body.setVelocity(b, { x: 0, y: 0 });
  S.items.push(b); Composite.add(engine.world, b);
  return b;
}
const rot = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
const origin = b => { const o = rot(b.off.x, b.off.y, b.angle); return { x: b.position.x + o.x, y: b.position.y + o.y }; };
function drop(b) { Composite.remove(engine.world, b); S.items = S.items.filter(i => i !== b); }

function reset(m) {
  mode = m;
  engine = Engine.create({ positionIterations: 12, velocityIterations: 10 });
  const st = { isStatic: true, friction: 1, frictionStatic: 3 };
  const table = Bodies.rectangle(200, 9, 196, 18, st), floor = Bodies.rectangle(200, FLOOR + 40, 9000, 80, st);
  floor.isFloor = true; Composite.add(engine.world, [table, floor]);
  S = { t: 0, items: [], strikes: 0, height: 0, seen: {}, fresh: [], dark: 0, deck: [], jobs: [], hold: 0, over: false, n: 0 };
  bits = []; cam = 132 + padB - H; slow = shake = 0; held = null; sx = 200;
  Events.on(engine, 'collisionStart', e => { for (const p of e.pairs) contact(p, true); });
  Events.on(engine, 'collisionActive', e => { for (const p of e.pairs) contact(p, false); });
}
const after = (s, f) => S.jobs.push({ at: S.t + s, f });

// ---------- contacts and chain reactions ----------
function contact(p, first) {
  const a = p.bodyA.parent, b = p.bodyB.parent;
  if (first) {
    const v = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
    if (v > 2.5) { snd.thud(v, a.kind || b.kind); shake = Math.max(shake, Math.min(v * .5, 6)); buzz('hit'); }
  }
  for (const [x, y] of [[a, b], [b, a]]) {
    if (!x.kind) continue;
    if (y.isFloor) { hitFloor(x); continue; }
    x.touch = S.t; x.landed ??= S.t;
    if (y.kind) pair(x, y);
  }
}
function pair(x, y) {
  if (x.gone || y.gone) return;
  if (x.kind === 'toaster' && !x.fuse) {
    // squarely on top, relative to the slots
    const l = rot(y.position.x - x.position.x, y.position.y - x.position.y, -x.angle);
    if (l.y < -26 && Math.abs(l.x) < 44) arm(x);
  }
  if (x.kind === 'fan' && y.kind === 'mail') strip(y);
  if (x.kind === 'oranges' && !x.burst) {
    if (y.kind === 'board') { x.burst = 1; after(.7, () => burst(x, y)); }
    else if (ITEMS[y.kind].mass >= 5 && y.position.y < x.position.y - 18) { x.burst = 1; after(1.4, () => burst(x)); }
  }
  if (x.kind === 'bottle' && y.kind === 'laptop' && !y.wet) {
    y.wet = 1; snd.fizz();
    for (let i = 0; i < 14; i++) after(i * .08, () => bit('drop', x.position.x + rnd(-12, 12), x.position.y + 20, rnd(-1, 1), rnd(-1, 1)));
    after(1.2, () => fry(y, 'leak'));
  }
  if (x.kind === 'sponge' && y.kind === 'laptop' && !y.wet) {
    y.wet = 1; snd.fizz();
    for (let i = 0; i < 12; i++) after(i * .1, () => bit('water', x.position.x + rnd(-24, 24), x.position.y + 14, rnd(-.5, .5), 0));
    after(1.3, () => fry(y, 'drip'));
  }
  if (x.kind === 'bottle' && y.kind === 'takeaway' && !x.slick) { x.slick = 1; after(.5, () => puck(x)); }
  if (x.kind === 'cactus' && y.kind === 'ball' && !y.hit) { y.hit = 1; after(.25, () => bang(y)); }
  if (x.kind === 'cactus' && y.kind === 'oranges' && !y.burst) { y.burst = 1; after(.5, () => juice(y)); }
  if (x.kind === 'clock' && y.kind === 'cat' && !x.rung && !y.awake) { x.rung = 1; x.ring = S.t + 1.6; snd.ring(); after(.9, () => bolt(y, x)); }
  if (x.kind === 'vacuum' && y.kind === 'cat' && !x.go && !y.awake && y.position.y < x.position.y - 14) { x.go = pick([-1, 1]); after(.5, () => ride(x, y)); }
  if (x.kind === 'bowl' && y.kind === 'toaster' && !x.empty && !y.zapped) { y.zapped = 1; after(.4, () => lightsOut(x, y)); }
  if (x.kind === 'bowl' && y.kind === 'sponge' && !x.empty && !y.fed) { y.fed = 1; after(.4, () => swell(x, y)); }
}
// Anything a reaction throws off the table is excused from the three-on-the-floor count.
function puck(b) {
  if (b.gone) return;
  for (const p of b.parts) { p.friction = .005; p.frictionStatic = 0; }
  b.excused = 1; Body.setVelocity(b, { x: pick([-1, 1]) * 4, y: -.6 }); snd.squeak(); react('puck');
}
function bang(b) {
  if (b.gone) return;
  const { x, y } = b.position; remove(b); snd.bang(); shake = 9;
  bit('rubber', x, y, pick([-5, 5]), -8); for (let i = 0; i < 8; i++) bit('puff', x + rnd(-26, 26), y + rnd(-26, 26), rnd(-2, 2), rnd(-2, 1));
  for (const o of S.items) { const dx = o.position.x - x, dy = o.position.y - y, d = Math.hypot(dx, dy); if (d < 105) { o.excused = 1; Body.setVelocity(o, { x: dx / d * 1.6, y: -4.5 / Math.sqrt(ITEMS[o.kind].mass / 2) }); } }
  react('bang');
}
function juice(b) {
  if (b.gone) return;
  const { x, y } = b.position; remove(b); snd.squeak();
  for (let i = 0; i < 34; i++) bit('juice', x + rnd(-18, 18), y + rnd(-10, 10), rnd(-4, 4), rnd(-7, 0));
  react('juice');
}
function bolt(b, from) {
  if (b.gone || b.awake) return;
  b.awake = b.free = from.excused = 1; snd.meow(); react('alarm');
  Body.setVelocity(b, { x: (Math.sign(b.position.x - from.position.x) || 1) * 4.5, y: -9.5 }); Body.setAngularVelocity(b, rnd(-.05, .05));
}
function ride(v, b) {
  if (v.gone || b.gone || b.awake) { v.go = 0; return; }
  b.cool = b.excused = v.excused = 1; v.until = S.t + 5; v.rider = b; snd.motor(); react('ride');
}
function lightsOut(b, t) {
  if (b.gone || t.gone) return;
  t.spent = 1; S.dark = S.t + 4.5; snd.zap(); shake = 6;
  for (let i = 0; i < 18; i++) bit('spark', t.position.x + rnd(-20, 20), t.position.y - 20, rnd(-5, 5), rnd(-7, 0));
  react('dark');
}
function swell(b, p) {
  if (b.gone || p.gone) return;
  b.empty = p.fish = 1; snd.fizz(); react('swell');
  for (let i = 0; i < 24; i++) after(i * .05, () => { if (p.gone) return; Body.scale(p, 1.02, 1.02); Body.setMass(p, 2); p.size *= 1.02; });
}
function arm(t) {
  t.fuse = S.t;
  if (mode === 'demo' && calm) return;
  for (let i = 0; i < 4; i++) after(i * .5, () => !t.gone && snd.tick(i));
  after(2, () => pop(t));
}
function pop(t) {
  if (t.gone || t.spent) return;                              // a blown fuse means no toast
  t.spent = 1; snd.pop(); shake = 7;
  const up = rot(0, -1, t.angle);
  for (const s of [-1, 1]) bit('toast', t.position.x + s * 14 + up.x * 30, t.position.y + up.y * 30, up.x * 8 + s, up.y * 8);
  if (up.y > -.75) return say('Toast went sideways. Clever.');
  const on = S.items.filter(b => b !== t && !b.gone && engine.pairs.list.some(p => p.isActive && [p.bodyA.parent, p.bodyB.parent].includes(b) && [p.bodyA.parent, p.bodyB.parent].includes(t)) && b.position.y < t.position.y - 20);
  if (!on.length) return;
  const top = on.find(b => b.kind === 'cat') || on.sort((a, b) => a.position.y - b.position.y)[0], cat = top.kind === 'cat';
  if (cat) { top.awake = 1; top.free = 1; snd.meow(); react('cat'); }
  else say(`${ITEMS[top.kind].name}, lightly toasted.`);
  Body.setVelocity(top, { x: (cat ? pick([-3.2, 3.2]) : rnd(-.7, .7)), y: cat ? -12.5 : -7 });
  Body.setAngularVelocity(top, cat ? pick([-.09, .09]) : rnd(-.02, .02));
}
function strip(m) {
  if (m.strip) return; m.strip = 1; react('mail');
  const go = () => {
    if (m.gone) return;
    const last = m.sheets === 1, d = pick([-1, 1]);
    bit(last || m.sheets === 6 ? 'notice' : 'letter', m.position.x, m.position.y - 10, d * rnd(2, 4), rnd(-3, -1)); snd.paper();
    if (last) return remove(m);
    Body.scale(m, 1, (m.sheets - 1) / m.sheets); Body.setMass(m, 1.6); m.sheets--;
    after(.45, go);
  };
  after(.4, go);
}
function burst(b, board) {
  if (b.gone) return;
  const { x, y } = b.position; remove(b); snd.pop();
  const dir = board && Math.abs(board.angle % Math.PI) > .03 ? Math.sign(Math.sin(2 * board.angle)) || 1 : pick([-1, 1]);
  for (let i = 0; i < 6; i++) {
    const o = make('orange', x - 18 + (i % 3) * 18, y - 8 + (i / 3 | 0) * 17 - 6); o.free = 1;
    Body.setVelocity(o, { x: board ? dir * rnd(2.5, 4.5) : rnd(-2.5, 2.5), y: rnd(-2, 0) });
    after(rnd(7, 9), () => remove(o));
  }
  board ? react('bowl') : say('The bag had one job.');
}
function fry(l, key) {
  if (l.gone) return;
  const p = origin(l), o = rot(0, 24, l.angle);
  for (let i = 0; i < 16; i++) bit('spark', p.x + o.x, p.y + o.y, rnd(-5, 5), rnd(-7, 0));
  remove(l);
  const s = make('slab', p.x + o.x, p.y + o.y, 0); Body.setAngle(s, l.angle);
  snd.sad(); react(key);
}
function react(k) {
  if (mode === 'play') { if (!album[k]) S.fresh.push(k); album[k] = (+album[k] || 0) + 1; store.set('tidy-album', JSON.stringify(album)); }
  S.seen[k] = 1; say(pick(REACT[k][1])); slow = 1.1; buzz('react'); }
function remove(b) { if (!b.gone) { b.gone = 1; drop(b); } }
function hitFloor(b) {
  if (b.floor) return; b.floor = 1;
  if (b.kind === 'cat' && (b.awake || b.cool)) after(.5, () => { bit('walk', b.position.x, FLOOR, b.position.x < 200 ? -1.4 : 1.4, 0); remove(b); });
  else after(b.free ? .8 : 1.3, () => { for (let i = 0; i < 6; i++) bit('puff', b.position.x + rnd(-20, 20), b.position.y, rnd(-1, 1), rnd(-1, 0)); remove(b); });
  if (b.free || b.excused || mode !== 'play' || S.over) return;
  S.strikes++; snd.bad(); buzz('bad'); hud();
  if (S.strikes >= 3) finish();
  else if (!sayT) say(pick([`${ITEMS[b.kind].name}: on the floor.`, 'That lives there now.', `The ${ITEMS[b.kind].name.toLowerCase()} has left the pile.`]));
}

// ---------- turns ----------
function shuffled(rand, first) {
  const d = DECK.map(k => [rand(), k]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
  if (first) { const f = d.findIndex(t => t === 'board' || t === 'laptop'); d.unshift(d.splice(f, 1)[0]); }
  for (let i = 0; i < d.length - 1; i++) {                 // often deal something that will react next
    const j = d.findIndex((k, n) => n > i + 1 && PARTNERS.some(p => p.includes(k) && p.includes(d[i])));
    if (j > 0 && rand() < .55) d.splice(i + 1, 0, d.splice(j, 1)[0]);
  }
  return d;
}
function deal() {
  if (!S.daily) while (S.deck.length < 2) S.deck.push(...shuffled(Math.random, !S.n && !S.deck.length));
  if (!S.deck.length) { S.done = true; return after(2.5, () => { if (!S.over) finish(); }); }   // daily: let the last one settle
  held = { kind: S.deck.shift(), turns: 0, flip: false, x: 200, t0: S.t }; S.n++;
  drawNext();
}

// ---------- daily challenge: the date decides the order, so everyone gets the same one ----------
const DAILY_SEED = 'v1', TRIES = 3;
const daily = { day: '', tries: 0, best: 0, seen: [], streak: 0 };
const dayKey = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const dayBefore = k => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };
const dayName = (k, month) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month }); };
function seeded(text) {
  let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const dailyOrder = day => shuffled(seeded(DAILY_SEED + day), true);
const triesLeft = (day = dayKey()) => daily.day === day ? Math.max(0, TRIES - daily.tries) : TRIES;
const saveDaily = () => store.set('tidy-daily', JSON.stringify(daily));
const count = (n, word) => `${n} ${n === 1 ? word : word === 'try' ? 'tries' : word + 's'}`;
function useTry(day) {
  if (daily.day !== day) Object.assign(daily, { streak: daily.day === dayBefore(day) ? daily.streak + 1 : 1, day, tries: 0, best: 0, seen: [] });
  daily.tries++; saveDaily();
}
function dailyLabel() {
  const day = dayKey(), left = triesLeft(day);
  $('daily').disabled = !left;
  $('dailynote').textContent = left ? `${dayName(day, 'short')}, ${count(left, 'try')} left` : `Best ${daily.best.toFixed(2)} m. New one tomorrow`;
}
function resultText() {
  return `Tidying Up, ${dayName(daily.day, 'long')}\n${daily.best.toFixed(2)} m, best of ${count(daily.tries, 'try')}\n${daily.seen.length ? 'Disasters: ' + daily.seen.map(k => REACT[k][0]).join(', ') : 'No disasters. Suspicious.'}`;
}
async function copyResult() {
  const t = resultText(); let done = false;
  try { await navigator.clipboard.writeText(t); done = true; } catch {
    const a = Object.assign(document.createElement('textarea'), { value: t, readOnly: true }); a.style.cssText = 'position:fixed;opacity:0;font-size:16px';
    document.body.append(a); a.select(); a.setSelectionRange(0, t.length); try { done = document.execCommand('copy'); } catch {} a.remove();
  }
  $('copy').textContent = done ? 'Copied' : 'Could not copy';
}
function turn() { if (!held) return; ITEMS[held.kind].mirror ? held.flip = !held.flip : held.turns = (held.turns + 1) % 4; snd.tick(1); }
function release() {
  if (!held || S.over) return;
  if (S.daily && !S.used) { S.used = true; useTry(S.daily); }
  make(held.kind, held.x, spawnY(), held.turns, held.flip); held = null;
  after(1.1, () => { if (!S.over && mode === 'play') deal(); });
}
const spawnY = () => cam + 178 + padT;
function start(day) {
  reset('play'); if (day) { S.daily = day; S.deck = dailyOrder(day); }
  $('say').className = ''; sayT = 0; $('intro').hidden = $('end').hidden = true; $('hud').hidden = false; hud(); deal(); cv.focus({ preventScroll: true }); }
function finish() {
  const all = S.done && S.strikes < 3; S.over = true; held = null; all ? snd.win() : snd.sad();
  const rec = S.height > best; if (rec) { best = S.height; store.set('tidy-best', best); }
  after(all ? .8 : 1.6, () => {
    const m = S.height, left = S.daily ? triesLeft(S.daily) : 0;
    $('verdict').textContent = all ? 'Everything is on the table.' : m < .4 ? 'It looks worse now.' : m < .9 ? 'Tidy-ish.' : m < 1.6 ? 'Your landlord is concerned.' : 'Structurally unforgivable.';
    $('final').textContent = m.toFixed(2) + ' m';
    $('record').textContent = S.daily ? `Today's best is ${daily.best.toFixed(2)} m. ${left ? count(left, 'try') + ' left.' : 'New challenge tomorrow.'}${daily.streak > 1 ? ` ${daily.streak} days in a row.` : ''}`
      : rec ? 'A new personal best.' : `Your best is ${best.toFixed(2)} m.`;
    const ks = Object.keys(S.seen);
    $('seen').innerHTML = ks.map(k => `<li>${REACT[k][0]}${S.fresh.includes(k) ? '<b>New</b>' : ''}</li>`).join('') || '<li>No disasters. Suspicious.</li>';
    $('again').textContent = S.daily ? left ? 'Try again' : 'Tidy for fun' : 'Tidy again';
    $('copy').hidden = !S.daily; $('copy').textContent = 'Copy result';
    albumCount(); $('end').hidden = false; $('end').scrollTop = 0; $('hud').hidden = true;
  });
}
const found = () => Object.keys(REACT).filter(k => album[k]).length;
function albumCount() { for (const e of document.querySelectorAll('.count')) e.textContent = `${found()}/${Object.keys(REACT).length}`; }
function openAlbum() {
  albumCount();
  $('cards').innerHTML = Object.entries(REACT).map(([k, r]) => `<li class="${album[k] ? 'on' : ''}"><canvas width="260" height="130" aria-hidden="true"></canvas><h3>${album[k] ? r[0] : 'Not yet'}</h3><p>${album[k] ? r[1][0] : ITEMS[r[2][0]].name + ' and something else'}</p></li>`).join('');
  [...$('cards').querySelectorAll('canvas')].forEach((n, i) => {
    const g = n.getContext('2d'), [k, r] = Object.entries(REACT)[i];
    icon(g, r[2][0], 68, 65, .92);
    if (album[k]) icon(g, r[2][1], 192, 65, .92);
    else { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#12302e'; g.font = '80px "Lilita One",Impact,sans-serif'; g.textAlign = 'center'; g.fillText('?', 192, 92); }
  });
  $('album').hidden = false; $('album').scrollTop = 0; $('close').focus({ preventScroll: true });
}
function title() { $('end').hidden = $('hud').hidden = true; $('intro').hidden = false; $('say').className = ''; demo(); }
const target = () => S.daily ? (daily.day === S.daily ? daily.best : 0) : best;
function hud() {
  $('height').textContent = S.height.toFixed(2) + ' m';
  const goal = target(); $('best').textContent = goal ? `${S.daily ? "Today's best" : 'Best'} ${goal.toFixed(2)} m` : '';
  [...$('drops').children].forEach((e, i) => e.className = i < S.strikes ? 'on' : '');
}
function say(t) { if (mode !== 'play') return; $('say').textContent = t; $('say').className = 'on'; sayT = 2.2; }

function demo() {
  reset('demo'); dailyLabel();
  make('board', 200, -8); const t = make('toaster', 200, -42);
  if (calm) t.fuse = 1;
  after(.8, () => make('cat', 200, -190));
  after(7.5, () => { if (mode === 'demo') demo(); });
}

// ---------- simulation ----------
function tick() {
  S.t += 1 / HZ;
  const due = S.jobs.filter(j => j.at <= S.t), run = S; S.jobs = S.jobs.filter(j => j.at > S.t);
  for (const j of due) { j.f(); if (S !== run) return; }
  let top = 0;
  for (const b of S.items) {
    if (b.kind === 'fan' && b.landed != null) {
      b.on = (S.t - b.landed) % 5 < 2.4;
      if (b.on) blow(b);
    }
    if (b.kind === 'bottle' && b.landed != null) {
      const k = S.t - b.landed;
      if (k < 7 && !b.slick && Math.abs(Math.sin(b.angle)) < .5) b.torque += b.mass * .011 * Math.sin(k * 7) * (1 - k / 7);
    }
    if (b.kind === 'bowl' && b.landed != null && S.t - b.landed < 4 && !b.empty) b.torque += b.mass * .004 * Math.sin((S.t - b.landed) * 6);
    if (b.kind === 'clock' && b.landed != null) {
      if (!b.rung && S.t - b.landed > 4) { b.rung = 1; b.ring = S.t + .8; snd.ring(); }
      if (S.t < b.ring) b.torque += b.mass * .012 * Math.sin(S.t * 70);
    }
    if (b.kind === 'vacuum' && S.t < b.until && !b.floor && S.t - b.touch < .1) {
      Body.setVelocity(b, { x: b.go * 1.15, y: b.velocity.y });
      const w = b.rider; if (!w.gone && !w.floor && Math.abs(w.position.x - b.position.x) < 50 && w.position.y < b.position.y) Body.setVelocity(w, { x: b.go * 1.15, y: w.velocity.y });
    }
    if (!b.floor && !b.free && S.t - b.touch < .1 && Math.hypot(b.velocity.x, b.velocity.y) < .5) top = Math.min(top, b.bounds.min.y);
    if (b.position.y > 900 || Math.abs(b.position.x) > 3000) remove(b);
  }
  S.top = top;
  const h = -top * CM / 100;
  if (mode === 'play' && !S.over && h > S.height + .004) { if ((S.hold += 1 / HZ) > .5) { S.height = h; S.hold = 0; if (S.daily && h > daily.best && daily.day === S.daily) { daily.best = h; daily.seen = Object.keys(S.seen); saveDaily(); } hud(); } } else S.hold = 0;
  for (const b of bits) {
    b.life -= 1 / HZ; b.x += b.vx * .5; b.y += b.vy * .5;
    if (b.k === 'letter' || b.k === 'notice') { b.vy = Math.min(b.vy + .03, .9); b.vx += Math.sin(b.life * 5) * .06; b.a = Math.sin(b.life * 4) * .7; }
    else if (b.k !== 'walk' && b.k !== 'puff') { b.vy += .14; b.a += b.vx * .02; }
  }
  bits = bits.filter(b => b.life > 0);
  Engine.update(engine, 1000 / HZ);
}
function blow(f) {
  const d = rot(f.flip ? -1 : 1, 0, f.angle);
  for (const b of S.items) if (b !== f) {
    const x = b.position.x - f.position.x, y = b.position.y - f.position.y, along = x * d.x + y * d.y, side = Math.abs(x * d.y - y * d.x);
    if (along > 10 && along < 190 && side < 42) {
      if (b.kind === 'mail' && b.landed != null) strip(b);
      Body.applyForce(b, b.position, { x: d.x * .0006, y: d.y * .0006 });
    }
  }
  if (Math.random() < .12) bit('wind', f.position.x + d.x * 34 + d.y * rnd(-20, 20), f.position.y - 12 + d.y * 34 + d.x * rnd(-20, 20), d.x * 5, d.y * 5);
}
const LIFE = { letter: 5, notice: 6, walk: 5, toast: 2.5, wind: .35, puff: .5, spark: .8, drop: .7, water: .8, juice: 1.2, rubber: 2.5 };
function bit(k, x, y, vx, vy) { bits.push({ k, x, y, vx, vy, a: 0, life: LIFE[k] }); }

// ---------- drawing ----------
function shape(pts, fill, line = 3) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); paint(fill, line); }
function paint(fill, line = 3) { if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = INK; c.lineWidth = line; c.lineJoin = c.lineCap = 'round'; c.stroke(); } }
function rr(x, y, w, h, r, fill, line) { c.beginPath(); c.roundRect(x, y, w, h, r); paint(fill, line); }
function circ(x, y, r, fill, line) { c.beginPath(); c.arc(x, y, r, 0, 7); paint(fill, line); }
function curve(d, col = INK, w = 3) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(new Path2D(d)); }
function fillp(d, fill, line = 3) { const p = new Path2D(d); c.fillStyle = fill; c.fill(p); if (line) { c.strokeStyle = INK; c.lineWidth = line; c.lineJoin = 'round'; c.stroke(p); } }

const ART = {
  takeaway() {
    curve('M-14 -21Q0 -42 14 -21', INK, 2.5);
    shape([[-24,-20],[24,-20],[19,22],[-19,22]], '#fff4dc'); shape([[-20,6],[20,6],[18,20],[-18,20]], '#e9c56a', 0);
    fillp('M-26 -20L-15 -27L15 -27L26 -20Z', '#f0dfba', 2.5); circ(0, -5, 8, '#d5331d', 0); curve('M-4 -8Q0 -4 4 -8M-4 -3Q0 1 4 -3', '#fff4dc', 1.8);
    curve('M-10 7Q-12 16 -8 18M7 7Q10 13 6 17', '#c98a2a', 3);
  },
  sponge(b) {
    c.save(); c.scale(b.size || 1, b.size || 1);
    rr(-31, -13, 62, 26, 5, '#ffe066'); c.fillStyle = '#4fa35a'; c.beginPath(); c.roundRect(-29.5, 4, 59, 7.5, 3); c.fill();
    for (const [x, y, q] of [[-22,-6,3],[-9,-3,2],[3,-8,2.5],[14,-3,3],[24,-8,2]]) circ(x, y, q, '#d9ab2b', 0);
    if (b.fish) { c.save(); c.translate(0, -3); c.scale(.8, .8); fishy(); c.restore(); } c.restore();
  },
  ball() { circ(0, 0, 30, '#ff5fa2'); c.save(); c.beginPath(); c.arc(0, 0, 28.5, 0, 7); c.clip(); for (const y of [-16, 0, 16]) curve(`M-34 ${y - 5}Q0 ${y + 9} 34 ${y - 5}`, '#d63a7e', 3); c.restore(); c.save(); c.rotate(-.7); c.beginPath(); c.ellipse(0, -20, 10, 4, 0, 0, 7); c.fillStyle = '#ffc4de'; c.fill(); c.restore(); },
  cactus() {
    for (const [w, k] of [[14, INK], [8, '#5fa845']]) { curve('M-10 -4Q-21 -4 -20 -18', k, w); curve('M10 -12Q21 -12 20 -24', k, w); }
    rr(-12, -36, 24, 52, 12, '#5fa845'); curve('M-4 -26L-4 8M4 -26L4 8', '#3f7d2e', 2); for (const [x, y] of [[-9,-18],[9,-6],[-9,4],[8,-24],[0,-14]]) curve(`M${x - 2} ${y - 2}L${x + 2} ${y + 2}`, '#fff4dc', 1.6);
    circ(0, -37, 5, '#ff5fa2', 2); shape([[-17,16],[17,16],[14,38],[-14,38]], '#c2603a'); rr(-20, 11, 40, 8, 2, '#d97b52', 2.5);
  },
  clock(b) {
    const on = b.ring > (S?.t || 0); if (on && !calm) c.rotate(Math.sin(S.t * 70) * .09);
    curve('M-14 20L-18 27M14 20L18 27', INK, 5); circ(-14, -23, 8, '#ffb800', 2.5); circ(14, -23, 8, '#ffb800', 2.5); curve('M0 -24L0 -31', INK, 4);
    circ(0, 0, 24, '#ff4b33'); circ(0, 0, 17, '#fff4dc', 2); curve('M0 0L0 -11M0 0L8 4', INK, 3); circ(0, 0, 2.5, '#d5331d', 0);
    if (on) curve('M-31 -30L-38 -38M31 -30L38 -38M-34 -18L-43 -20M34 -18L43 -20', '#fff4dc', 3);
  },
  bowl(b) {
    const p = new Path2D('M-19 -23L19 -23Q34 -8 29 8Q26 19 18 23L-18 23Q-26 19 -29 8Q-34 -8 -19 -23Z');
    c.fillStyle = '#dff6fb'; c.fill(p); c.save(); c.clip(p);
    if (!b.empty) { const s = Math.sin((S?.t || 0) * 6) * 2; shape([[-36, -9 + s], [36, -9 - s], [36, 30], [-36, 30]], '#5cc3e0', 0); c.fillStyle = '#e8c46f'; c.fillRect(-36, 17, 72, 8); c.save(); c.translate(Math.sin((S?.t || 0) * 1.5) * 7, 4); fishy(); c.restore(); }
    curve('M-22 -8Q-26 2 -21 12', '#ffffffb0', 4); c.restore(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(p); rr(-22, -26, 44, 6, 3, '#eefbfd', 2.5);
  },
  vacuum(b) {
    rr(-34, 4, 14, 7, 3, INK, 0); rr(20, 4, 14, 7, 3, INK, 0); rr(-42, -9, 84, 17, 8, '#59636b'); rr(-38, -6, 76, 4, 2, '#8b979f', 0);
    rr(-9, -12, 18, 5, 2, '#2f373c', 2); circ(30, 1, 2.6, b.go ? '#ff4b33' : '#7be08a', 0); circ(-14, 1, 2, '#fff4dc', 0); circ(-4, 1, 2, '#fff4dc', 0);
  },
  toaster(b) {
    const hot = b.fuse && !b.spent, g = hot ? '#ffd23f' : '#4a1410';
    if (hot) { rr(-24, -31, 20, 12, 3, '#d9964a', 2); rr(4, -31, 20, 12, 3, '#d9964a', 2); }
    rr(-37, -25, 74, 50, 13, '#ff4b33');
    rr(-35, 9, 70, 14, 9, '#c9301d', 0); rr(-29, -20, 52, 5, 2, '#ff9a86', 0);
    rr(-26, -25, 22, 5, 2, g, 1.5); rr(4, -25, 22, 5, 2, g, 1.5);
    circ(-10, 0, 3, INK, 0); circ(12, 0, 3, INK, 0); curve(hot ? 'M-4 9Q1 2 6 9' : 'M-5 6Q1 11 7 6', INK, 2.5);
    rr(29, hot ? 2 : -10, 11, 7, 3, '#ffe3d6', 2);
  },
  cat(b) {
    const up = b.awake;
    if (up) { for (const [x, d] of [[-30, -14], [-14, -6], [16, 6], [32, 14]]) curve(`M${x} 14L${x + d} 32`, INK, 11), curve(`M${x} 14L${x + d} 32`, '#8d8794', 6); curve('M38 0Q58 -14 52 -34', INK, 12); curve('M38 0Q58 -14 52 -34', '#8d8794', 7); }
    fillp('M-42 22Q-46 0 -28 -13Q0 -28 26 -15Q46 -2 42 22Z', '#8d8794');
    c.save(); c.clip(new Path2D('M-42 22Q-46 0 -28 -13Q0 -28 26 -15Q46 -2 42 22Z'));
    for (const x of [4, 17, 30]) curve(`M${x} -26Q${x + 5} -12 ${x + 1} -2`, '#605a68', 5); c.restore();
    if (!up) { curve('M38 17Q10 24 -8 17', INK, 11); curve('M38 17Q10 24 -8 17', '#a59fac', 6); }
    fillp('M-41 -2L-42 -20L-30 -11Q-23 -13 -17 -11L-7 -19L-7 0Q-8 16 -24 16Q-41 15 -41 -2Z', '#a59fac');
    if (up) { circ(-32, -1, 5.5, '#ffd23f', 2); circ(-16, -1, 5.5, '#ffd23f', 2); circ(-32, -1, 2, INK, 0); circ(-16, -1, 2, INK, 0); circ(-24, 9, 3.5, '#d96a6a', 2); }
    else if (b.cool) { rr(-40, -5, 15, 9, 3, INK, 0); rr(-23, -5, 15, 9, 3, INK, 0); curve('M-26 -2L-22 -2'); curve('M-37 -2L-33 -2M-20 -2L-16 -2', '#9fe8ff', 2); curve('M-28 9Q-23 12 -19 7', INK, 2); }
    else { curve('M-36 0Q-32 4 -29 0M-20 0Q-16 4 -13 0', INK, 2.5); curve('M-27 8Q-24 11 -21 8', INK, 2); }
  },
  fan(b) {
    if (b.flip) c.scale(-1, 1);
    rr(-5, 12, 10, 20, 2, '#d99a00'); rr(-25, 27, 50, 12, 6, '#ffb800');
    circ(0, -12, 28, '#fff2b8');
    c.save(); c.translate(0, -12); c.rotate(b.on ? S.t * 18 : .4);
    for (let i = 0; i < 3; i++) { c.rotate(2.094); fillp('M0 0Q-4 -24 10 -22Q18 -14 0 0Z', '#ff8a1f', 2); } c.restore();
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 6; c.moveTo(28 * Math.cos(a), -12 + 28 * Math.sin(a)); c.lineTo(-28 * Math.cos(a), -12 - 28 * Math.sin(a)); } c.strokeStyle = '#12302e66'; c.lineWidth = 1.5; c.stroke();
    circ(0, -12, 28, null); circ(0, -12, 6, '#ffb800', 2); fillp('M30 -20L39 -12L30 -4Z', '#ff4b33', 2);
  },
  mail(b) {
    const n = b.sheets || 6, h = n * 4;
    for (let i = 0; i < n; i++) { const x = [0, 3, -2, 1, -3, 2][i]; rr(-39 + Math.max(x, 0), h / 2 - 4 - i * 4, 78 - Math.abs(x), 4, 1, ['#fff8e6', '#e9dcbf', '#fff8e6', '#d9e4dc'][i % 4], 1.6); }
    if (n > 2) { rr(14, -h / 2 + 5, 18, 5, 1, '#d5331d', 0); }
  },
  oranges(b) {
    curve('M-7 -20Q0 -36 7 -20', INK, 3);
    c.save(); const p = new Path2D('M-30 20Q-37 6 -24 -11Q-10 -22 0 -21Q10 -22 24 -11Q37 6 30 20Z'); c.fillStyle = '#d95f00'; c.fill(p); c.clip(p);
    for (const [x, y] of [[-22,11],[0,12],[22,11],[-12,-5],[11,-5]]) { circ(x, y, 11.5, '#ff8a1f', 1.6); circ(x - 3, y - 4, 3, '#ffc27a', 0); }
    c.beginPath(); for (let i = -60; i < 70; i += 9) { c.moveTo(i, -24); c.lineTo(i + 40, 24); c.moveTo(i, -24); c.lineTo(i - 40, 24); } c.strokeStyle = '#d5331d99'; c.lineWidth = 1.3; c.stroke();
    c.restore(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(p);
  },
  bottle() {
    rr(-7, -45, 14, 9, 2, '#ff4b33');
    const p = 'M-6 -35L6 -35L7 -27Q15 -20 15 -12L15 38Q15 43 10 43L-10 43Q-15 43 -15 38L-15 -12Q-15 -20 -7 -27Z';
    fillp(p, '#d7f7c4'); c.save(); c.clip(new Path2D(p));
    const s = Math.sin((S?.t || 0) * 7) * 3; shape([[-20, 6 + s], [20, 6 - s], [20, 50], [-20, 50]], '#7a2b12', 0);
    c.fillStyle = '#d5331d'; c.fillRect(-20, 6, 40, 18); c.fillStyle = '#fff4dc'; c.font = '11px "Lilita One",Impact,sans-serif'; c.textAlign = 'center'; c.fillText('FIZZ', 0, 19);
    c.fillStyle = '#ffffff88'; c.fillRect(-11, -14, 4, 52); c.restore(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(new Path2D(p));
  },
  board() {
    fillp('M-78 -7L58 -7Q78 -5 78 0Q78 5 58 7L-78 7Z', '#b9c2ae');
    c.save(); c.clip(new Path2D('M-78 -7L58 -7Q78 -5 78 0Q78 5 58 7L-78 7Z')); for (let x = -70; x < 78; x += 16) { circ(x, -3, 2.6, '#8a5f6d', 0); } c.fillStyle = '#6b7467'; c.fillRect(-80, 2, 170, 6); c.restore();
    curve('M-60 4.5L48 4.5', '#dfe4d8', 2);
  },
  laptop(b) {
    shape([[34, 20], [43, 20], [57, -34], [49, -36]], '#9aa5a3');
    shape([[36, 16], [38, 16], [50, -31], [48, -32]], '#9fe8ff', 0);
    rr(-44, 19.5, 88, 9, 3, '#c3ccc8'); rr(-30, 17.5, 56, 3.5, 1, '#4c5957', 1);
    if (b.wet) for (let i = 0; i < 3; i++) curve(`M${rnd(-30, 30)} 16L${rnd(-30, 30)} ${rnd(-4, 10)}`, '#ffd23f', 2.5);
  },
  slab() { rr(-44, -6.5, 88, 13, 4, '#7d8886'); curve('M-40 0L40 0', INK, 1.5); curve('M-6 -3L-2 1M-2 -3L-6 1M4 -3L8 1M8 -3L4 1', INK, 1.5); },
  orange() { circ(0, 0, 8.5, '#ff8a1f', 2.2); circ(-3, -3, 2.3, '#ffd09a', 0); }
};
function fishy() { fillp('M8 0L18 -7L18 7Z', '#ff8a1f', 1.8); c.beginPath(); c.ellipse(0, 0, 11, 7.5, 0, 0, 7); paint('#ff8a1f', 1.8); circ(-5, -2, 1.7, INK, 0); }
const BIT = {
  water() { circ(0, 0, 3, '#5cc3e0', 1); }, juice() { circ(0, 0, 3.4, '#ffb03b', 1); },
  rubber(b) { c.rotate(b.life * 14); fillp('M-16 -8Q-4 -14 2 -5Q16 -12 15 2Q8 12 0 6Q-14 12 -16 -8Z', '#ff5fa2', 2.4); },
  letter() { rr(-13, -8, 26, 16, 1, '#fff8e6', 2); curve('M-13 -8L0 2L13 -8', INK, 1.6); },
  notice() { rr(-19, -14, 38, 28, 2, '#ffd23f', 2.4); c.fillStyle = '#d5331d'; c.font = '9px "Lilita One",Impact,sans-serif'; c.textAlign = 'center'; c.fillText('EVICTION', 0, -2); c.fillText('NOTICE', 0, 8); },
  toast() { fillp('M-9 10L-9 -3Q-14 -11 0 -11Q14 -11 9 -3L9 10Z', '#e0a25a', 2.4); },
  drop() { circ(0, 0, 3, '#7a2b12', 1); }, spark() { circ(0, 0, 2.6, '#ffd23f', 1); },
  wind(b) { curve(`M0 0L${-b.vx * 5} ${-b.vy * 5}`, '#ffffffb0', 2.5); }, puff(b) { c.globalAlpha = b.life * 1.6; circ(0, 0, 9, '#fff4dc', 0); },
  walk(b) { const s = Math.sin(b.life * 14) * 5; c.translate(0, -30); if (b.vx > 0) c.scale(-1, 1); for (const [x, d] of [[-24, s], [-12, -s], [16, s], [28, -s]]) { curve(`M${x} 14L${x + d} 28`, INK, 10); curve(`M${x} 14L${x + d} 28`, '#8d8794', 5); } c.scale(1, .9); ART.cat({ awake: 0 }); }
};
const MARKS = [[.5, 'Knee-high mess'], [1, 'Toddler'], [1.5, 'Fridge'], [2, 'Basketball player'], [3, 'The ceiling, formerly'], [3.5, 'Upstairs neighbour'], [5, 'Giraffe'], [8, 'Two giraffes']];

function render() {
  const k = cv.width / 400; c.setTransform(k, 0, 0, k, 0, 0);
  const roof = -300 / CM;
  c.fillStyle = '#2b7a73'; c.fillRect(0, 0, 400, H);
  c.save(); if (shake > .3 && !calm) c.translate(rnd(-shake, shake), rnd(-shake, shake)); c.translate(0, -cam);
  // wallpaper, then sky above the ceiling
  c.fillStyle = '#2f867e'; for (let x = 0; x < 420; x += 50) c.fillRect(x - 5, cam - 10, 25, H + 20);
  if (cam < roof) { const g = c.createLinearGradient(0, roof - 900, 0, roof); g.addColorStop(0, '#2d6fb7'); g.addColorStop(1, '#ffc9a3'); c.fillStyle = g; c.fillRect(-10, cam - 10, 420, roof - cam + 10); c.fillStyle = '#c98a52'; for (let x = -20; x < 420; x += 40) shape([[x, roof], [x + 40, roof], [x + 34, roof - 16], [x + 20, roof - 5], [x + 8, roof - 20]], '#e9dcbf'); }
  room();
  c.textAlign = 'left'; c.font = '13px "Lilita One",Impact,sans-serif';
  for (const [m, t] of MARKS) { const y = -m * 100 / CM; if (mode === 'demo' || y < cam + 105 + padT || y > cam + H) continue; c.fillStyle = '#fff4dccc'; c.fillRect(0, y, 26, 3); c.fillText(`${m} m  ${t}`, 8, y - 6); }
  if (target() && mode === 'play') { const y = -target() * 100 / CM; c.setLineDash([8, 8]); curve(`M0 ${y}L400 ${y}`, '#ffd23f', 2); c.setLineDash([]); }
  // floor and table
  c.fillStyle = '#c98a52'; c.fillRect(-10, FLOOR, 420, 200); c.fillStyle = '#8f5a30'; c.fillRect(-10, FLOOR, 420, 5);
  for (const [x, y] of [[40, 20], [230, 20], [130, 34], [330, 34]]) { c.fillStyle = '#ad7341'; c.fillRect(x, FLOOR + y, 70, 2.5); }
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(200, FLOOR + 9, 112, 8, 0, 0, 7); c.fill();
  for (const s of [-1, 1]) shape([[200 + s * 84, 14], [200 + s * 70, 14], [200 + s * 80, FLOOR + 8], [200 + s * 88, FLOOR + 8]], '#8c4a2f');
  rr(102, 0, 196, 18, 5, '#b8623c'); c.fillStyle = '#d98058'; c.fillRect(108, 3, 184, 4);
  for (const b of S.items) { c.save(); const o = origin(b); c.translate(o.x, o.y); c.rotate(b.angle); ART[b.kind](b); c.restore(); }
  for (const b of bits) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); BIT[b.k](b); c.restore(); }
  night();
  if (held) {
    const y = spawnY(); c.setLineDash([3, 9]); curve(`M${held.x} ${y + 50}L${held.x} ${Math.min(FLOOR, cam + H)}`, '#fff4dc77', 3); c.setLineDash([]);
    c.save(); c.translate(held.x, y); c.rotate(held.turns * Math.PI / 2); ART[held.kind](held); c.restore();
  }
  c.restore();
}
// Power cut: a torch follows the held object, and cats' eyes stay visible.
function night() {
  const left = S.dark - S.t; if (left <= 0) return;
  const y = held ? spawnY() + 40 : cam + H * .62, x = held ? held.x : 200, g = c.createRadialGradient(x, y, 45, x, y, 170);
  g.addColorStop(0, '#06121400'); g.addColorStop(1, '#061214'); c.globalAlpha = Math.min(1, left * 2) * .84; c.fillStyle = g; c.fillRect(-20, cam - 20, 440, H + 40); c.globalAlpha = 1;
  for (const b of S.items) if (b.kind === 'cat') { const o = origin(b); c.save(); c.translate(o.x, o.y); c.rotate(b.angle); circ(-32, -1, 4, '#ffd23f', 0); circ(-16, -1, 4, '#ffd23f', 0); c.restore(); }
}
function room() {
  // window with evening light, and a crooked picture
  c.save(); c.translate(0, 95);
  rr(272, -420, 104, 130, 6, '#fff4dc'); const g = c.createLinearGradient(0, -412, 0, -298); g.addColorStop(0, '#ffcf8a'); g.addColorStop(1, '#ff9d7a'); rr(281, -411, 86, 112, 2, g, 2);
  circ(338, -340, 15, '#fff2b8', 0); shape([[281, -299], [281, -330], [298, -330], [298, -346], [318, -346], [318, -322], [342, -322], [342, -336], [367, -336], [367, -299]], '#b9604f', 0); curve('M324 -411L324 -299M281 -355L367 -355', INK, 3); rr(266, -294, 116, 9, 3, '#fff4dc'); c.restore();
  c.save(); c.translate(70, -194); c.rotate(-.09); rr(-34, -42, 68, 84, 4, '#b8623c'); rr(-26, -34, 52, 68, 1, '#f3d9b0', 2); c.scale(.5, .5); c.translate(0, 14); ART.cat({}); c.restore();
}
const FIT = { board: .8, laptop: 1.12, bottle: 1.35, cactus: 1.45, vacuum: 1.3 };
function icon(g, kind, x, y, k = 1) {
  const f = (FIT[kind] || 1.4) * k; g.setTransform(f, 0, 0, f, x, y); if (kind === 'laptop') g.translate(-6, 4);
  drawOn(g, () => ART[kind]({}));
}
function sprite(g, kind, x, y, k, state) { g.setTransform(k, 0, 0, k, x, y); drawOn(g, () => ART[kind](state)); }
function drawNext() {
  const g = $('next').getContext('2d');
  $('nextlabel').textContent = S.daily ? S.deck.length ? `${S.deck.length} left` : 'Last one' : 'Next';
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 152, 152); if (!S.deck[0]) return; icon(g, S.deck[0], 76, 76);
}
function drawOn(g, f) { const was = c; c = g; try { f(); } finally { c = was; } }

// ---------- sound (all synthesised) ----------
let ac;
const wake = () => { if (muted) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {} };
function tone(f, f2, d, type = 'sine', v = .2, at = 0) {
  if (!ac || muted || mode === 'demo') return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
function hiss(d, f, v) {
  if (!ac || muted || mode === 'demo') return; const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(ac.destination); s.start();
}
let lastThud = 0;
const snd = {
  thud(v, t) { if (performance.now() - lastThud < 60) return; lastThud = performance.now(); const f = 320 / Math.sqrt(ITEMS[t]?.mass || 3); tone(f, f / 3, .16, 'triangle', Math.min(v * .04, .35)); hiss(.05, 900, .15); },
  tick(i) { tone(700 + i * 120, 600 + i * 120, .05, 'square', .06); },
  pop() { tone(180, 900, .13, 'square', .16); tone(1500, 1300, .5, 'sine', .15, .05); },
  meow() { tone(520, 980, .16, 'sawtooth', .1, .08); tone(980, 380, .42, 'sawtooth', .1, .24); },
  ring() { for (let i = 0; i < 12; i++) tone(i % 2 ? 1900 : 1500, i % 2 ? 1900 : 1500, .07, 'square', .07, i * .075); },
  squeak() { tone(600, 1500, .18, 'triangle', .2); tone(1400, 500, .3, 'triangle', .15, .18); },
  bang() { hiss(.35, 700, .9); tone(140, 40, .4, 'square', .25); tone(900, 200, .9, 'sawtooth', .06, .2); },
  motor() { tone(90, 150, 1.2, 'sawtooth', .1); tone(150, 140, 3, 'sawtooth', .06, 1.1); },
  zap() { hiss(.3, 4000, .6); tone(110, 50, .9, 'sawtooth', .18); },
  paper() { hiss(.16, 3200, .4); }, fizz() { hiss(1.1, 5200, .3); }, bad() { tone(160, 60, .35, 'sawtooth', .16); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone(f, f, i === 3 ? .6 : .16, 'triangle', .2, i * .13)); },
  sad() { [392, 370, 349, 262].forEach((f, i) => tone(f, f * (i === 3 ? .8 : .99), i === 3 ? .7 : .22, 'triangle', .22, i * .24)); }
};
const WEB_BUZZ = { hit: 12, react: [30, 40, 60], bad: 80 };
const buzz = k => { if (mode !== 'play') return; if (native.on) return native.buzz(k); try { navigator.vibrate?.(WEB_BUZZ[k]); } catch {} };

// ---------- input ----------
let ptr = null;
const wx = e => Math.max(24, Math.min(376, (e.clientX - cv.getBoundingClientRect().left) / cv.clientWidth * 400));
cv.addEventListener('pointerdown', e => {
  wake(); if (mode !== 'play' || S.over) return;
  if (ptr) return turn();                                   // second finger turns while aiming
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), drag: false, item: held }; cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (ptr?.id !== e.pointerId) return;
  if (!ptr.drag && Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) > 9) ptr.drag = true;
  if (ptr.drag && held) { ptr.item = held; held.x = wx(e); held.aim = 1; }
});
cv.addEventListener('pointerup', e => {
  if (ptr?.id !== e.pointerId) return; const p = ptr; ptr = null;
  if (!held || p.item !== held) return;
  if (p.drag) release(); else if (performance.now() - p.at < 350) turn();
});
cv.addEventListener('pointercancel', e => { if (ptr?.id === e.pointerId) ptr = null; });
cv.addEventListener('keydown', e => {
  if (mode !== 'play' || !held) return; const d = { ArrowLeft: -8, ArrowRight: 8 }[e.key];
  if (d) { held.aim = 1; held.x = Math.max(24, Math.min(376, held.x + d)); } else if (e.key === 'ArrowUp') turn(); else if (e.key === ' ' || e.key === 'ArrowDown') { if (!e.repeat) release(); } else return;
  e.preventDefault();
});
$('play').onclick = () => { wake(); start(); };
$('daily').onclick = () => { wake(); const day = dayKey(); triesLeft(day) ? start(day) : dailyLabel(); };
$('again').onclick = () => { wake(); start(S.daily && triesLeft(S.daily) ? S.daily : undefined); };
$('copy').onclick = copyResult; $('home').onclick = title;
for (const b of document.querySelectorAll('.album')) b.onclick = () => { opener = b; openAlbum(); };
let opener;
const shut = () => { $('album').hidden = true; opener?.focus(); };
$('close').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('album').hidden) shut(); });
const mute = () => $('mute').textContent = muted ? 'Sound off' : 'Sound on';
$('mute').onclick = () => { muted = !muted; store.set('tidy-mute', muted ? '1' : '0'); wake(); mute(); };

// Leaving the app: let go of whatever is being aimed and silence the sound. Drawing stops by itself.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { ptr = null; ac?.suspend().catch(() => {}); } else { wakeUp = true; dailyLabel(); if (ac) wake(); }
});
let wakeUp = false;

// ---------- loop ----------
function size() { dpr = Math.min(devicePixelRatio || 1, 2.5); cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; H = 400 * cv.clientHeight / Math.max(cv.clientWidth, 1); const p = getComputedStyle($('safe')), u = 400 / Math.max(cv.clientWidth, 1); padT = parseFloat(p.paddingTop) * u || 0; padB = parseFloat(p.paddingBottom) * u || 0; if (S && !S.n) cam = 132 + padB - H; }
let last = 0, acc = 0, paused = false;
function frame(now) {
  requestAnimationFrame(frame); if (paused) return;
  if (wakeUp) { wakeUp = false; last = now; }
  const dt = Math.min((now - last) / 1000, .05); last = now;
  slow = Math.max(0, slow - dt); shake *= Math.exp(-dt * 9);
  if (sayT && (sayT = Math.max(0, sayT - dt)) === 0) $('say').className = '';
  acc += dt * (slow && !calm ? .35 : 1); while (acc > 1 / HZ) { acc -= 1 / HZ; tick(); }
  const want = Math.min(132 + padB - H, (S.top || 0) - 370 - padT); cam += (want - cam) * (1 - Math.exp(-dt * 4));
  if (held && !held.aim) held.x = 200 + Math.sin((S.t - held.t0) * 1.7) * 105;
  render();
}
async function boot() { restore(await native.load(['tidy-best', 'tidy-mute', 'tidy-album', 'tidy-daily'])); demo(); size(); mute(); albumCount(); new ResizeObserver(size).observe(cv); requestAnimationFrame(t => { last = t; frame(t); }); }
return { boot, start, sprite, dailyOrder, daily, resultText, get pads() { return [padT, padB]; }, get sound() { return ac?.state; }, get ptr() { return ptr; }, spawn: make, release, turn, step(n) { while (n--) tick(); }, pause(v) { paused = v; }, deal,
  get S() { return S; }, get held() { return held; }, get mode() { return mode; } };
})();
game.boot();
