// Tidying Up. World: 400 units wide, table top at y=0, up is negative. 120 sim steps a second.
const game = (() => {
const { Engine, Bodies, Body, Composite, Constraint, Events, Vertices } = Matter;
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
  fan: { name: 'Desk fan', parts: [poly([[-17,-40],[17,-40],[29,-24],[29,0],[17,16],[-17,16],[-29,0],[-29,-24]]), box(0, 33, 50, 12)], mass: 2.6, grip: .7, mirror: 1 },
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
  pizza: { name: 'Pizza box', parts: [box(0, 0, 84, 14)], mass: 1.2, grip: .35 },
  speaker: { name: 'Party speaker', parts: [box(0, 0, 50, 66)], mass: 4.5, grip: .9 },
  popcorn: { name: 'Microwave popcorn', parts: [poly([[-30,-6],[-22,-11],[22,-11],[30,-6],[30,6],[22,11],[-22,11],[-30,6]])], mass: 1, grip: .6 },
  printer: { name: 'Office printer', parts: [box(0, 0, 84, 50)], mass: 6.5, grip: .8 },
  stapler: { name: 'Stapler', parts: [poly([[-34,-1],[-28,-11],[30,-4],[34,2],[34,11],[-34,11]])], mass: 1.2, grip: .8 },
  coffee: { name: 'Mug of coffee', parts: [box(0, 0, 34, 38)], mass: 1.6, grip: .7 },
  jack: { name: 'Jack-in-the-box', parts: [box(0, 0, 46, 46)], mass: 2.4, grip: .8 },
  gramophone: { name: 'Gramophone', parts: [box(0, 22, 64, 24), poly([[-16,-36],[30,-30],[8,10],[-8,10]])], mass: 3.4, grip: .8 },
  mirror: { name: 'Old mirror', parts: [box(0, 0, 44, 72)], mass: 3, grip: .8 },
  orange: { name: 'Orange', parts: [], mass: .5, grip: .3 },
  slab: { name: 'Dead laptop', parts: [box(0, 0, 88, 13)], mass: 2.6, grip: .5 }
};
// How stacking feels. tools/players.js measures the effect of changing these.
const TUNE = {
  hang: 215,      // how far above the pile the next object waits
  fall: 6.5,      // fastest a dropped object may fall before it touches anything
  air: .03,       // drag; higher calms wobbles
  near: 8,        // how close to dead centre counts as perfect
  lock: .5,       // stiffness of the joint a perfect drop earns (0 = none)
  grace: 2.5,     // seconds after a disaster when falling objects are forgiven
  calm: .95,      // how much sideways motion and spin survives each step near that cat
  purr: 95,       // reach of a contented cat
  desk: 70,       // how far the office desk rises
  jolt: 1,        // how hard each lurch of the desk ends (speed per step)
  tilt: .04,      // how far it leans between lurches, because one leg is slower
  lift: 45        // how high the attic ghost carries things
};
const DECK = ['toaster', 'cat', 'fan', 'mail', 'oranges', 'bottle', 'board', 'laptop', 'takeaway', 'sponge', 'ball', 'cactus', 'clock', 'bowl', 'vacuum'];   // in every room
const EXTRA = { flat: ['pizza', 'speaker', 'popcorn'], office: ['printer', 'stapler', 'coffee'], attic: ['jack', 'gramophone', 'mirror'] };
const EVERY = [...DECK, ...Object.values(EXTRA).flat()];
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
  swell: ['Big sponge', ['It was thirsty.', 'The fish has moved house.'], ['bowl', 'sponge']],
  fits: ['If it fits', ['It sits.', 'The pizza was collateral.'], ['pizza', 'cat']],
  bass: ['Bass drop', ['The cactus is feeling it.', 'The neighbours have questions.'], ['speaker', 'cactus']],
  pop: ['Movie night', ['Popcorn, everywhere.', 'Best served on the floor.'], ['popcorn', 'toaster']],
  jam: ['Paper jam', ['Tray 2 is on fire. Emotionally.', 'It printed all of it. Twice.'], ['printer', 'mail']],
  staple: ['Filed', ['Stapled. All of it.', 'Permanently on record.'], ['stapler', 'mail']],
  zoom: ['Zoomies', ['The cat has had an espresso.', 'The cat can see sounds.'], ['coffee', 'cat']],
  weasel: ['Pop goes the pile', ['You knew it was coming.', 'And still.'], ['gramophone', 'jack']],
  mirror: ['Seven years', ['Seven years, starting now.', 'The ball feels fine.'], ['ball', 'mirror']],
  desk: ['Standing meeting', ['The cat found the button.', 'Standing desk. Suddenly.'], ['cat', 'desk']],
  ghost: ['Bag full', ['The bag is full of ghost.', 'It is still complaining in there.'], ['vacuum', 'ghost']]
};
const PARTNERS = Object.values(REACT).map(r => r[2]).filter(p => p.every(k => ITEMS[k]));   // object pairs only: this decides the daily order
const album = {};
const ROOMS = {
  flat: { name: 'Student Flat', short: 'Flat', wall: '#2b7a73', stripe: '#2f867e', floor: ['#c98a52', '#8f5a30', '#ad7341'], table: 'table', worried: 'Your landlord is concerned.' },
  office: { name: 'Chaotic Office', short: 'Office', wall: '#4a628c', stripe: '#526c99', floor: ['#7b7f92', '#555a6e', '#6a6e82'], table: 'desk', worried: 'HR is concerned.' },
  attic: { name: 'Haunted Attic', short: 'Attic', wall: '#4b3a5e', stripe: '#534168', floor: ['#6f5146', '#4c352e', '#5c4138'], table: 'table', worried: 'Even the ghost is concerned.' }
};
let room = 'flat';                                         // the one chosen on the title screen; the daily is always in the flat

let engine, S, held, bits = [], cam = 0, slow = 0, shake = 0, sayT = 0, sx = 200, dpr = 1, H = 700, mode = 'demo';
let best = { flat: 0, office: 0, attic: 0 }, muted = false, padT = 0, padB = 0;           // pads: notch and home bar, in world units
// ---------- learning by playing: hints for the first game, and tips the first time something matters ----------
const learned = {};
function learn(k) { if (learned[k]) return; learned[k] = 1; store.set('tidy-learned', JSON.stringify(learned)); }
let tipT = 0;
function tip(k, text) { if (learned[k] || mode !== 'play' || S.over) return; learn(k); $('tip').textContent = text; $('tip').className = 'on'; tipT = 5; }
function hint() {                                          // what to show under the object being aimed
  if (mode !== 'play' || !held) return '';
  if (!learned.drag) return ptr?.drag ? 'Let go to drop' : 'Drag to aim';
  return !learned.turn && S.n >= 3 ? 'Tap to turn' : '';
}
function drawHint() {
  const text = hint(); if (!text) return;
  const tap = text === 'Tap to turn', k = calm ? 0 : S.t * 2.6, y = spawnY() + 88, x = held.x + (tap || ptr?.drag ? 0 : Math.sin(k) * 60);
  if (!ptr?.drag) {
    const p = calm ? .5 : (S.t * 1.1) % 1;                  // a fingertip: sliding for a drag, pulsing for a tap
    c.save(); c.translate(x, y + 12);
    if (tap) { c.globalAlpha = 1 - p; c.beginPath(); c.arc(0, 0, 13 + p * 18, 0, 7); c.strokeStyle = '#fff4dc'; c.lineWidth = 3.5; c.stroke(); c.globalAlpha = 1; }
    circ(0, 0, tap ? 13 - p * 2 : 13, '#fff4dc'); circ(0, 0, 6, '#ffd23f', 0); c.restore();
    if (!tap) for (const s of [-1, 1]) { const ax = held.x + s * 86; curve(`M${ax} ${y + 4}L${ax + s * 9} ${y + 12}L${ax} ${y + 20}`, INK, 9); curve(`M${ax} ${y + 4}L${ax + s * 9} ${y + 12}L${ax} ${y + 20}`, '#fff4dc', 4.5); }
  }
  c.save(); c.font = '24px "Lilita One",Impact,sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = INK; const ty = y + (ptr?.drag ? 0 : 58), tx = Math.max(90, Math.min(310, held.x)); c.strokeText(text, tx, ty); c.fillStyle = '#ffd23f'; c.fillText(text, tx, ty); c.restore();
}
function restore(saved) {                                  // the iPhone app's own storage wins over the browser's
  const get = k => saved[k] ?? store.get(k);
  best.flat = +get('tidy-best') || 0; for (const r of ['office', 'attic']) best[r] = +get('tidy-best-' + r) || 0; if (Object.hasOwn(ROOMS, get('tidy-room') ?? '')) room = get('tidy-room'); muted = get('tidy-mute') === '1'; tuneOff = muted || get('tidy-mute') === 'm';
  try { const a = JSON.parse(get('tidy-album') || '{}'); for (const k in REACT) if (+a?.[k] > 0) album[k] = +a[k]; } catch {}
  try { const l = JSON.parse(get('tidy-learned') || '{}'); for (const k of ['drag', 'turn', 'perfect', 'desk', 'ghost']) if (l?.[k]) learned[k] = 1; } catch {}
  if (Object.values(best).some(b => b > 0) || Object.keys(album).length) learned.drag = learned.turn = 1;   // has played before
  try { const d = JSON.parse(get('tidy-daily') || '{}'); if (/^\d{4}-\d\d-\d\d$/.test(d?.day)) Object.assign(daily, { day: d.day, tries: +d.tries || 0, best: +d.best || 0, streak: +d.streak || 0, seen: Array.isArray(d.seen) ? d.seen.filter(k => REACT[k]) : [] }); } catch {}
}

const built = d => {
  const parts = d.parts.map(p => { const v = p.pts.map(([x, y]) => ({ x, y })); return Body.create({ position: Vertices.centre(v), vertices: v }); });
  return parts.length > 1 ? Body.create({ parts }) : parts[0];
};
const BALANCE = Object.fromEntries(EVERY.map(k => { const { x, y } = built(ITEMS[k]).position; return [k, { x, y }]; }));   // centre of weight, in drawing units
function make(type, x, y, turns = 0, flip = false) {
  const d = ITEMS[type], b = type === 'orange' ? Bodies.circle(0, 0, 9) : built(d);
  b.off = { x: -b.position.x, y: -b.position.y };          // body centre -> drawing origin
  Body.setMass(b, d.mass);
  for (const p of b.parts) { p.friction = d.grip; p.frictionStatic = type === 'mail' ? 1 : 3; p.restitution = d.bounce || (type === 'orange' ? .35 : .03); p.slop = .03; }
  b.frictionAir = TUNE.air;
  Object.assign(b, { kind: type, flip, born: S.t, touch: -9, sheets: 6, size: 1, sq: 0, sv: 0 });
  const a = turns * Math.PI / 2, o = rot(-b.off.x, -b.off.y, a);
  Body.setAngle(b, a); Body.setPosition(b, { x: x + o.x, y: y + o.y }); Body.setVelocity(b, { x: 0, y: 0 });
  S.items.push(b); Composite.add(engine.world, b);
  return b;
}
const rot = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
const origin = b => { const o = rot(b.off.x, b.off.y, b.angle); return { x: b.position.x + o.x, y: b.position.y + o.y }; };
function drop(b) { unlock(b); Composite.remove(engine.world, b); S.items = S.items.filter(i => i !== b); }

function reset(m, where = room) {
  tipT = 0; $('tip').className = '';
  replay = null;
  mode = m;
  engine = Engine.create({ positionIterations: 12, velocityIterations: 10 });
  const st = { isStatic: true, friction: 1, frictionStatic: 3 };
  const table = Bodies.rectangle(200, 9, 196, 18, st), floor = Bodies.rectangle(200, FLOOR + 40, 9000, 80, st);
  floor.isFloor = table.isDesk = true; Composite.add(engine.world, [table, floor]);
  S = { t: 0, room: where, desk: { body: table, lift: 0, tilt: 0, v: 0, moves: [], next: where === 'office' && m === 'play' ? 6 : Infinity, n: 0 }, ghost: { next: where === 'attic' && m === 'play' ? 9 : Infinity, n: 0, a: 0 }, scares: 0, items: [], strikes: 0, height: 0, seen: {}, fresh: [], dark: 0, deck: [], jobs: [], film: [], falls: [], noise: [], scenes: [], locks: [], combo: 0, perfects: 0, saves: 0, wobble: 0, calmAt: 0, hold: 0, over: false, n: 0, hang: -TUNE.hang };
  bits = []; cam = 132 + padB - H; slow = shake = 0; held = null; sx = 200;
  Events.on(engine, 'collisionStart', e => { for (const p of e.pairs) contact(p, true); });
  Events.on(engine, 'collisionActive', e => { for (const p of e.pairs) contact(p, false); });
}
const after = (s, f) => S.jobs.push({ at: S.t + s, f });

// ---------- the office desk: rises and sinks by itself, leaning a little because one leg is slower ----------
const speed = b => Math.hypot(b.velocity.x, b.velocity.y - S.desk.v);    // compared with the desk, so riding it counts as still
function moveDesk() {
  const d = S.desk; if (d.next === Infinity) return;
  if (!d.moves.length && !S.over) {
    if (S.t > d.next - 1.2 && !d.warn) { d.warn = d.lift < -TUNE.desk / 2 ? 1 : -1; snd.beep(); tip('desk', 'That beep means the desk is about to move. Wait for it.'); }
    if (S.t > d.next) {                                      // five lurches, each ending with a jolt that throws a loose pile up a little
      const from = d.lift, to = d.warn < 0 ? -TUNE.desk : 0, side = pick([-1, 1]);
      for (let i = 1; i <= 5; i++) d.moves.push({ to: from + (to - from) * i / 5, time: Math.abs(to - from) / 5 * 2 / TUNE.jolt / HZ, lurch: 1, tilt: i === 5 ? 0 : side * (i % 2 ? 1 : -1) * TUNE.tilt }, { wait: 1, time: .4 });
      if (!d.n++) say('The desk has opinions.');
    }
  }
  const m = d.moves[0]; let lift = d.lift, tilt = d.tilt;
  if (m) {
    m.from ??= d.lift; m.t0 ??= S.t; m.was ??= d.tilt;
    const p = Math.min(1, (S.t - m.t0) / m.time);
    lift = m.from + ((m.to ?? m.from) - m.from) * (m.kick || m.lurch ? p * p : p * p * (3 - 2 * p)); tilt = m.was + ((m.tilt ?? m.was) - m.was) * p;
    if (!m.hum) { m.hum = 1; if (m.lurch) snd.lift(m.to < m.from, m.time); }
    if (p === 1 && m.lurch) { snd.clunk(); shake = Math.max(shake, 2.5); }
    if (p === 1) { d.moves.shift(); if (!d.moves.length) { d.warn = 0; d.next = S.t + rnd(5, 8); } }
  }
  const turn = tilt - d.tilt; d.v = lift - d.lift; d.lift = lift; d.tilt = tilt;
  Body.setPosition(d.body, { x: 200, y: 9 + lift }, true); Body.setAngle(d.body, tilt, true);
  // the engine does not turn joints on fixed bodies, so do it here
  if (turn) for (const l of S.locks) for (const k of l.cs) for (const [b, q] of [[k.bodyA, k.pointA], [k.bodyB, k.pointB]]) if (b === d.body) Object.assign(q, rot(q.x, q.y, turn));
}
function press(cat) {                                      // a cat put straight on the desk treads on the button
  if (cat.gone || cat.floor || cat.awake || S.over) return;
  const d = S.desk; cat.excused = 1; d.warn = -1; snd.beep(); react('desk');
  d.moves = [{ to: d.lift - 22, time: .24, kick: 1, tilt: 0 }, { to: Math.max(-TUNE.desk, Math.min(0, d.lift)), time: 1.6 }];
}

// ---------- the attic ghost: floats something out of the pile, then loses interest ----------
const loose = b => b.landed != null && S.t - b.landed > 1 && !b.gone && !b.floor && !b.free && !b.go && !S.locks.some(l => l.a === b || l.b === b);
function haunt() {
  const g = S.ghost; if (g.next === Infinity) return;
  const age = S.t - g.t0, b = g.b;
  if (!g.state) {
    if (S.t < g.next || S.over) return;
    const bag = S.items.find(i => i.kind === 'vacuum' && i.landed != null && !i.floor && !i.full && !i.go), prey = S.items.filter(loose);
    if (!bag && !prey.length) { g.next = S.t + 2; return; }     // everything is locked together: too heavy
    Object.assign(g, { state: 'come', b: bag || pick(prey), bag: !!bag, t0: S.t, side: pick([-1, 1]), a: 0 }); g.x0 = 200 + g.side * 260; g.y0 = g.b.position.y - 130; snd.woo();
    g.long = !g.bag && !learned.ghost; if (!g.n++) say('Something wants to help.');
    if (!g.bag) tip('ghost', 'Drop something on whatever the ghost picks up to scare it off.');
  } else if (g.state === 'come') {
    if (b.gone || b.floor || !g.bag && !loose(b)) return leave();
    const p = Math.min(1, age / 1.9), e = p * p * (3 - 2 * p); g.a = Math.min(1, p * 2);
    g.x = g.x0 + (b.position.x - g.x0) * e; g.y = g.y0 + (b.bounds.min.y - 16 - g.y0) * e + Math.sin(S.t * 5) * 5 * (1 - e);
    if (p === 1) { Object.assign(g, { state: g.bag ? 'bag' : 'hold', t0: S.t, bx: b.position.x, by: b.position.y, ba: b.angle }); if (g.bag) snd.motor(); else snd.woo(); }
  } else if (g.state === 'hold') {
    if (b.gone || b.floor || S.over || Math.hypot(b.position.x - g.bx, b.position.y - g.by) > 110) return leave();
    b.haunted = S.t; const up = Math.min(1, age / 1.2), v = (to, from) => Math.max(-1.6, Math.min(1.6, (to - from) * .2));
    Body.setVelocity(b, { x: v(g.bx + Math.sin(age * 2.4) * 14 * up, b.position.x), y: v(g.by - TUNE.lift * up * (2 - up), b.position.y) });
    Body.setAngularVelocity(b, (g.ba + Math.sin(age * 3) * .08 - b.angle) * .1);
    g.x = b.position.x; g.y = b.bounds.min.y - 16; S.calmAt = Math.max(S.calmAt, S.t + .1);
    if (age > (g.long ? 5 : 2.6)) leave();                 // the first one hangs about while the tip is read
  } else if (g.state === 'bag') {
    if (b.gone) return leave();
    const p = Math.min(1, age / .8); g.x = b.position.x; g.y = b.bounds.min.y - 16 + p * 22; g.size = 1 - p * .9;
    if (p === 1) { b.full = 1; g.state = null; g.a = 0; g.size = 1; g.b = null; g.next = S.t + 16; for (let i = 0; i < 8; i++) bit('puff', b.position.x + rnd(-36, 36), b.position.y, rnd(-2, 2), rnd(-2, 0)); snd.burp(); react('ghost'); }
  } else {                                                 // leaving
    g.y -= .9; g.x += Math.sin(S.t * 4) * .3; g.a = Math.max(0, 1 - age / 1.1); if (!g.a) { g.state = null; g.next = S.t + rnd(5, 8); }
  }
}
function leave() { const g = S.ghost; if (g.b && g.state === 'hold') g.b.haunted = S.t; Object.assign(g, { state: 'go', b: null, t0: S.t }); }
function scare() { S.scares++; floatText('Boo!', S.ghost.b); snd.squeak(); buzz('good'); leave(); }

// ---------- careful play: perfect drops, purring, near misses ----------
function lock(a, b, x, y) {                                // hold two objects together at two points until something pulls hard
  if (!TUNE.lock) return;
  const cs = [-12, 12].map(d => Constraint.create({ bodyA: a, bodyB: b, pointA: { x: x + d - a.position.x, y: y - a.position.y }, pointB: { x: x + d - b.position.x, y: y - b.position.y }, length: 0, stiffness: TUNE.lock, damping: .1 }));
  Composite.add(engine.world, cs); S.locks.push({ a, b, cs });
}
function unlock(b) {
  S.locks = S.locks.filter(l => { if (l.a !== b && l.b !== b) return true; Composite.remove(engine.world, l.cs); return false; });
}
function strained(l) {
  return l.cs.some(k => { const p = Constraint.pointAWorld(k), q = Constraint.pointBWorld(k); return Math.hypot(p.x - q.x, p.y - q.y) > 7; });
}
function setSolid() {                                      // join everything that is touching
  for (const p of engine.pairs.list) if (p.isActive) {
    const m = p.bodyA.parent, n = p.bodyB.parent;
    if ([m, n].some(o => o.isFloor || o.free || o.excused || o.floor || o.kind === 'orange') || S.locks.some(l => l.a === m && l.b === n || l.a === n && l.b === m)) continue;
    lock(m, n, (Math.max(m.bounds.min.x, n.bounds.min.x) + Math.min(m.bounds.max.x, n.bounds.max.x)) / 2, (Math.max(m.bounds.min.y, n.bounds.min.y) + Math.min(m.bounds.max.y, n.bounds.max.y)) / 2);
  }
}
function judge(b) {                                        // called while the latest drop settles
  if (b.gone || b.floor || S.t - b.born > 3) { S.latest = null; S.combo = 0; return; }
  if (b.landed == null || S.t - b.landed < .4 || speed(b) > .4 || Math.abs(b.angularVelocity) > .01) return;
  S.latest = null;
  let under = null, off = 1e9, at = 0;
  for (const p of engine.pairs.list) if (p.isActive) {
    const m = p.bodyA.parent, n = p.bodyB.parent, o = m === b ? n : n === b ? m : null;
    if (!o || o.isFloor || o.position.y < b.position.y) continue;
    const d = Math.abs(o.position.x - b.position.x); if (d < off) { off = d; under = o; at = Math.min(b.bounds.max.y, o.bounds.min.y + 6); }
  }
  if (b.kind === 'cat' && under && off < 20 && Math.abs(Math.sin(b.angle)) < .3 && Math.cos(b.angle) > 0 && !b.awake) { b.purr = 1; snd.purr(); if (off >= TUNE.near) floatText('Purrr', b); }
  if (!under || off >= TUNE.near) { S.combo = 0; return; }
  tip('perfect', 'Perfect drops lock together. Three in a row sets the whole pile.');
  S.combo++; S.perfects++; lock(b, under, b.position.x, at);
  const solid = S.combo % 3 === 0;                          // three in a row sets the whole pile
  if (solid) setSolid();
  floatText(solid ? 'Rock solid!' : S.combo > 1 ? `Perfect x${S.combo}` : 'Perfect', b); snd.perfect(S.combo); buzz('good');
  for (let i = 0; i < 10; i++) bit('star', b.position.x + rnd(-34, 34), at, rnd(-2.5, 2.5), rnd(-3.5, -1));
}
const floatText = (text, b) => { bit('text', Math.max(70, Math.min(330, b.position.x)), b.bounds.min.y - 14, 0, -.6); bits[bits.length - 1].text = text; };
function steady() {
  for (const l of S.locks) if (strained(l)) { unlock(l.a); snd.tick(0); break; }
  for (const cat of S.items) if (cat.purr && !cat.awake && !cat.cool && !cat.floor) {
    for (const b of S.items) if (Math.hypot(b.position.x - cat.position.x, b.position.y - cat.position.y) < TUNE.purr && Math.abs(b.angularVelocity) < .05 && S.t - b.touch < .1) {
      const v = Body.getVelocity(b);                       // b.velocity is per step; the setters want per frame
      Body.setAngularVelocity(b, Body.getAngularVelocity(b) * TUNE.calm); Body.setVelocity(b, { x: v.x * TUNE.calm, y: v.y });
    }
    if (Math.random() < .008) bit('purr', cat.position.x + rnd(-30, 30), cat.bounds.min.y - 4, 0, -.5);
  }
}
function suspense() {                                      // slow down when a settled pile starts to go; cheer if it holds
  if (S.over || mode !== 'play') return;
  let move = 0, n = 0;
  for (const b of S.items) if (!b.free && !b.excused && !b.floor && b.landed != null && S.t - b.landed > .9 && S.t - b.touch < .2) { n++; move = Math.max(move, Math.abs(b.angularVelocity) * 45, speed(b)); }
  if (S.danger) {
    if (S.strikes > S.danger.strikes || n < S.danger.n) { S.danger = null; S.calmAt = S.t + 3; }
    else if (move < .12) { if (S.t - S.danger.t > .7) { S.saves++; S.danger = null; S.calmAt = S.t + 5; say(pick(['Saved it!', 'It held!', 'Nobody breathe.'])); snd.cheer(); buzz('good'); } }
    else if (S.t - S.danger.t > 5) { S.danger = null; S.calmAt = S.t + 3; }
    return;
  }
  S.wobble = move > .55 && n >= 3 && S.t > S.calmAt && S.t - (S.reactAt ?? -9) > 2.5 ? S.wobble + 1 / HZ : 0;
  if (S.wobble > .1) { S.wobble = 0; S.danger = { t: S.t, strikes: S.strikes, n }; slow = .9; snd.creak(); }
}

// ---------- signs of life ----------
// Worried: the pile is going, trouble has started, or the object being aimed is one it reacts with.
function wary(b) {
  if ('worry' in b) return b.worry;                        // a frame of the replay
  if (b.landed == null || b.floor || b.awake || b.cool) return false;
  return !!(S.danger || b.kind === 'toaster' && b.fuse && !b.spent && mode === 'play' || held && PARTNERS.some(p => p.includes(b.kind) && p.includes(held.kind) && b.kind !== held.kind));
}
const SOFT = { sponge: 2, ball: 2.2, cat: 1.6, oranges: 1.8, orange: 2, mail: 1.3, takeaway: 1.3, toaster: .7, vacuum: .7, bowl: .8 };
function squash(b, v) { if (b.kind && !calm) b.sv += Math.min(v, 5) * 1.3 * (SOFT[b.kind] || 1); }
const KEEP = ['song', 'open', 'bass', 'popped', 'jam', 'cracked', 'kind', 'flip', 'angle', 'off', 'floor', 'sheets', 'size', 'fuse', 'spent', 'awake', 'cool', 'fish', 'on', 'wet', 'ring', 'go', 'empty', 'sq'];
function live() {
  for (const b of S.items) {
    b.sv += (-1400 * b.sq - 15 * b.sv) / HZ; b.sq = Math.max(-.3, Math.min(.3, b.sq + b.sv / HZ));
    if (mode === 'play' && Math.random() < .02 && wary(b)) bit('sweat', b.position.x + rnd(-24, 24), b.bounds.min.y + 4, rnd(-1, 1), -1.6);
  }
  if (mode !== 'play' || (S.frame = (S.frame || 0) + 1) % 3) return;
  S.film.push({ t: S.t, cam, dark: S.dark, broke: S.broke, warn: S.desk.warn, height: S.height, lift: S.desk.lift, tilt: S.desk.tilt, ghost: { ...S.ghost, b: null }, bits: bits.map(b => ({ ...b })), items: S.items.map(b => { const f = { position: { ...b.position }, bottom: b.bounds.max.y, worry: wary(b) }; for (const k of KEEP) f[k] = b[k]; return f; }) });
  if (S.film.length > 190) S.film.shift();
}
// The final collapse again, slowly. Only when a standing pile really came down, never for simple misses.
let replay = null;
// The best few seconds of the run, kept for a clip: the funniest disaster, or the final collapse.
const FUNNY = { cat: 5, alarm: 5, zoom: 5, weasel: 5, bang: 5, bass: 5, bowl: 4, ride: 4, pop: 4, desk: 4, mirror: 4 };
function keepScene(score, line, wait = 2.1, at = S.t) {
  const run = S; if (mode !== 'play') return;
  after(wait, () => {
    const film = run.film.filter(f => f.t > at - 1.1); if (film.length < 40) return;
    // frame the pile and whatever is flying off it, not the empty room
    const seen = film.filter(f => f.t > at - .3 && f.t < at + 1.3).flatMap(f => f.items).filter(b => !b.floor && b.position.x > 0 && b.position.x < 400).map(b => b.position);
    const xs = seen.map(p => p.x), ys = seen.map(p => p.y), l = Math.min(...xs, 170), r = Math.max(...xs, 230), t = Math.min(...ys, -90), d = Math.max(...ys, 20);
    run.scenes.push({ score, line, at, film, noise: run.noise.filter(n => n.t > film[0].t && n.t <= film.at(-1).t), zoom: { k: Math.max(1, Math.min(1.7, 400 / (r - l + 130), 560 / (d - t + 130))), x: (l + r) / 2, y: (t + d) / 2 } });
    run.scenes.sort((a, b) => b.score - a.score || b.at - a.at); run.scenes.length = Math.min(4, run.scenes.length); $('clipit').hidden = !canClip;
  });
}
let zoom = null;
function drawFilm(f, w) {                                  // draw one kept moment as if it were now
  const was = [S, held, cam, H, padT, shake], s = S;
  try {
    if (w) { cam = f.cam + H - padB - w; H = w; padT = 0; } else cam = f.cam;
    held = null; shake = 0; S = { ...s, t: f.t, dark: f.dark, broke: f.broke, items: f.items, ghost: f.ghost, desk: { ...s.desk, lift: f.lift, tilt: f.tilt, warn: f.warn, moves: [] } }; render(f);
  } finally { [S, held, cam, H, padT, shake] = was; }
}
function finale(done) {
  const film = S.film.filter(f => f.t > S.overAt - 1.9 && f.t < S.overAt + .9);
  if (paused || calm || film.length < 30 || S.falls.filter(t => t > S.overAt - 3).length < 2) return done();
  $('say').className = ''; sayT = 0; replay = { film, at: film[0].t, done }; snd.rewind();
}
function endReplay() { const r = replay; replay = null; if (r) r.done(); }

// ---------- contacts and chain reactions ----------
function contact(p, first) {
  const a = p.bodyA.parent, b = p.bodyB.parent;
  if (first) {
    const v = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
    const g = S.ghost; if (g.state === 'hold' && S.latest && v > 1 && (a === S.latest || b === S.latest)) { const o = a === S.latest ? b : a; if (o.kind && o.position.y <= g.b.position.y + 1) scare(); }   // hit it, or anything riding on it
    if (v > 2.5) { squash(a, v); squash(b, v * .6); snd.thud(v, (S.latest === b ? b : a).kind || b.kind); shake = Math.max(shake, Math.min(v * .5, 6)); buzz('hit'); }
  }
  for (const [x, y] of [[a, b], [b, a]]) {
    if (!x.kind) continue;
    if (y.isFloor) { hitFloor(x); continue; }
    x.touch = S.t; x.landed ??= S.t;
    if (y.kind) pair(x, y);
    else if (S.room === 'office' && mode === 'play' && x.kind === 'cat' && !x.pressed) { x.pressed = 1; after(.7, () => press(x)); }
  }
}
function pair(x, y) {
  if (x.gone || y.gone || x.floor || y.floor) return;       // what is on the floor is out of play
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
  const above = y.position.y < x.position.y - 8;
  if (x.kind === 'pizza' && y.kind === 'cat' && above && !x.sat && !y.awake) { x.sat = 1; after(.6, () => settle(y, x)); }
  if (x.kind === 'speaker' && y.kind === 'cactus' && !x.bass) { x.bass = S.t + 3; after(.4, () => party(x, y)); }
  if (x.kind === 'popcorn' && y.kind === 'toaster' && !x.popped) { x.popped = 1; after(.6, () => popcorn(x)); }
  if (x.kind === 'printer' && y.kind === 'mail' && !x.jam) { x.jam = S.t + 3; after(.6, () => jam(x)); }
  if (x.kind === 'stapler' && y.kind === 'mail' && !x.used) { x.used = 1; after(.5, () => staple(x)); }
  if (x.kind === 'coffee' && y.kind === 'cat' && !x.empty && !y.awake) { x.empty = 1; snd.fizz(); after(.8, () => bolt(y, x, 'zoom')); }
  if (x.kind === 'gramophone' && y.kind === 'jack' && !x.song && !y.open) { x.song = S.t + 2.6; snd.weasel(); after(2.6, () => boing(y)); }
  if (x.kind === 'ball' && y.kind === 'mirror' && !y.cracked) { y.cracked = 1; after(.3, () => shatter(y)); }
  if (x.kind === 'bowl' && y.kind === 'sponge' && !x.empty && !y.fed) { y.fed = 1; after(.4, () => swell(x, y)); }
}
// Anything a reaction throws off the table is excused from the three-on-the-floor count.
function settle(cat, box) {                                // a cat in a box is a very stable thing
  if (cat.gone || box.gone || cat.awake || cat.floor || box.floor) return;
  if (!S.locks.some(l => l.a === cat && l.b === box || l.a === box && l.b === cat)) lock(cat, box, cat.position.x, cat.bounds.max.y - 3);
  cat.purr = box.open = 1; snd.purr(); react('fits');
}
const resting = b => !b.floor && !b.free && b.landed != null && S.t - b.touch < .15;
function party(s, cactus) {
  if (s.gone || cactus.gone || s.floor) return;
  cactus.excused = 1; s.bass = S.t + 2; cactus.dance = S.t + 2.4; react('bass');
  for (let i = 0; i < 4; i++) after(i * .5, () => {
    if (s.gone || s.floor) return; snd.bass(); shake = Math.max(shake, 3); s.sv += 2; S.reactAt = S.t;
    for (const b of S.items) if (b !== s && resting(b) && b.position.y < s.position.y + 60) Body.setVelocity(b, { x: Body.getVelocity(b).x + rnd(-.25, .25), y: -2.4 });
  });
}
function popcorn(b) {
  if (b.gone) return; react('pop');
  for (let i = 0; i < 26; i++) after(i * .07, () => { if (b.gone) return; snd.corn(); bit('corn', b.position.x + rnd(-20, 20), b.position.y - 8, rnd(-5, 5), rnd(-8, -3)); });
  for (let i = 0; i < 18; i++) after(i * .09, () => { if (b.gone) return; Body.scale(b, 1.02, 1.02); Body.setMass(b, 1); b.size *= 1.02; });
}
function jam(p) {
  if (p.gone) return; p.jam = S.t + 2.2; react('jam');
  for (let i = 0; i < 22; i++) after(i * .1, () => { if (p.gone) return; if (i % 3 === 0) snd.tick(1); bit('letter', p.position.x + rnd(-30, 30), p.bounds.min.y + 6, rnd(-5, 5), rnd(-7, -3)); });
}
function staple(s) {
  if (s.gone || s.floor) return; setSolid(); react('staple');
  for (let i = 0; i < 4; i++) after(i * .14, () => { snd.clunk(); bit('spark', s.position.x + rnd(-30, 30), s.position.y, rnd(-2, 2), -3); });
}
function boing(j) {
  if (j.gone || j.floor) return; j.open = S.t; snd.boing(); react('weasel');
  for (const b of S.items) if (b !== j && !b.floor && Math.abs(b.position.x - j.position.x) < 55 && b.position.y < j.position.y - 12) {
    unlock(b); b.excused = 1; Body.setVelocity(b, { x: rnd(-2.5, 2.5), y: -11 / Math.sqrt(ITEMS[b.kind].mass / 2) }); Body.setAngularVelocity(b, rnd(-.06, .06));
  }
}
function shatter(m) {
  if (m.gone) return; const { x, y } = m.position; remove(m); snd.smash(); shake = 6;
  for (let i = 0; i < 26; i++) bit('shard', x + rnd(-20, 20), y + rnd(-34, 34), rnd(-4, 4), rnd(-5, 0));
  react('mirror');
}
function puck(b) {
  if (b.gone) return;
  for (const p of b.parts) { p.friction = .005; p.frictionStatic = 0; }
  unlock(b); b.excused = 1; Body.setVelocity(b, { x: pick([-1, 1]) * 4, y: -.6 }); snd.squeak(); react('puck');
}
function bang(b) {
  if (b.gone) return;
  const { x, y } = b.position; remove(b); snd.bang(); shake = 9;
  bit('rubber', x, y, pick([-5, 5]), -8); for (let i = 0; i < 8; i++) bit('puff', x + rnd(-26, 26), y + rnd(-26, 26), rnd(-2, 2), rnd(-2, 1));
  for (const o of S.items) { const dx = o.position.x - x, dy = o.position.y - y, d = Math.hypot(dx, dy); if (d < 105) { unlock(o); o.excused = 1; Body.setVelocity(o, { x: dx / d * 1.6, y: -4.5 / Math.sqrt(ITEMS[o.kind].mass / 2) }); } }
  react('bang');
}
function juice(b) {
  if (b.gone) return;
  const { x, y } = b.position; remove(b); snd.squeak();
  for (let i = 0; i < 34; i++) bit('juice', x + rnd(-18, 18), y + rnd(-10, 10), rnd(-4, 4), rnd(-7, 0));
  react('juice');
}
function bolt(b, from, key = 'alarm') {
  if (b.gone || b.awake) return;
  unlock(b);  b.awake = b.free = from.excused = 1; snd.meow(); react(key);
  Body.setVelocity(b, { x: (Math.sign(b.position.x - from.position.x) || 1) * 4.5, y: -9.5 }); Body.setAngularVelocity(b, rnd(-.05, .05));
}
function ride(v, b) {
  if (v.gone || b.gone || b.awake) { v.go = 0; return; }
  unlock(v); unlock(b); b.cool = b.excused = v.excused = 1; v.until = S.t + 5; v.rider = b; snd.motor(); react('ride');
}
function lightsOut(b, t) {
  if (b.gone || t.gone) return;
  t.spent = 1; S.dark = S.t + 4.5; snd.zap(); shake = 6;
  for (let i = 0; i < 18; i++) bit('spark', t.position.x + rnd(-20, 20), t.position.y - 20, rnd(-5, 5), rnd(-7, 0));
  react('dark');
}
function swell(b, p) {
  if (b.gone || p.gone) return;
  unlock(p); b.empty = p.fish = 1; snd.fizz(); react('swell');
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
  unlock(top); Body.setVelocity(top, { x: (cat ? pick([-3.2, 3.2]) : rnd(-.7, .7)), y: cat ? -12.5 : -7 });
  Body.setAngularVelocity(top, cat ? pick([-.09, .09]) : rnd(-.02, .02));
}
function strip(m) {
  if (m.strip) return; m.strip = 1; unlock(m); react('mail');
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
  S.seen[k] = 1; S.reactAt = S.t; S.danger = null; const line = pick(REACT[k][1]); say(line); keepScene(FUNNY[k] || 3, line); slow = 1.1; buzz('react'); }
function remove(b) { if (!b.gone) { b.gone = 1; drop(b); } }
function hitFloor(b) {
  if (b.floor) return; b.floor = 1;
  if (b.landed != null && S.t - b.landed > .9) S.falls.push(S.t);
  if (b.kind === 'cat' && (b.awake || b.cool)) after(.5, () => { bit('walk', b.position.x, FLOOR, b.position.x < 200 ? -1.4 : 1.4, 0); remove(b); });
  else after(b.free ? .8 : 1.3, () => { for (let i = 0; i < 6; i++) bit('puff', b.position.x + rnd(-20, 20), b.position.y, rnd(-1, 1), rnd(-1, 0)); remove(b); });
  if (S.t - (S.reactAt ?? -99) < TUNE.grace || S.t - (b.haunted ?? -99) < 2) b.excused = 1;   // whatever the ghost dropped is the ghost's fault
  if (b.free || b.excused || mode !== 'play' || S.over) return;
  S.strikes++; snd.bad(); buzz('bad'); hud();
  if (S.strikes >= 3) finish();
  else if (!sayT) say(pick([`${ITEMS[b.kind].name}: on the floor.`, 'That lives there now.', `The ${ITEMS[b.kind].name.toLowerCase()} has left the pile.`]));
}

// ---------- turns ----------
function shuffled(rand, first, pool) {
  const d = pool.map(k => [rand(), k]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
  if (first) { const f = d.findIndex(t => t === 'board' || t === 'laptop'); d.unshift(d.splice(f, 1)[0]); }
  for (let i = 0; i < d.length - 1; i++) {                 // often deal something that will react next
    const j = d.findIndex((k, n) => n > i + 1 && PARTNERS.some(p => p.includes(k) && p.includes(d[i])));
    if (j > 0 && rand() < .55) d.splice(i + 1, 0, d.splice(j, 1)[0]);
  }
  return d;
}
function deal() {
  if (!S.daily) while (S.deck.length < 2) S.deck.push(...shuffled(Math.random, !S.n && !S.deck.length, [...DECK, ...EXTRA[S.room]]));
  if (!S.n && !S.daily && !learned.drag) for (const k of ['board', 'cat', 'toaster']) S.deck.unshift(...S.deck.splice(S.deck.indexOf(k), 1));   // first game: an early laugh
  if (!S.deck.length) { S.done = true; return after(2.5, () => { if (!S.over) finish(); }); }   // daily: let the last one settle
  held = { kind: S.deck.shift(), turns: 0, flip: false, x: 200, t0: S.t }; S.n++;
  drawNext();
}

// ---------- daily challenge: the date decides the order, so everyone gets the same one ----------
const DAILY_SEED = 'v2', TRIES = 3;
const daily = { day: '', tries: 0, best: 0, seen: [], streak: 0 };
const dayKey = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const dayBefore = k => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };
const dayName = (k, month) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month }); };
function seeded(text) {
  let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const dailyOrder = day => shuffled(seeded(DAILY_SEED + day), true, EVERY).slice(0, 15);   // 15 of everything, from all rooms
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
// First game: no turning until something has been dropped, so the toaster stays the right way up.
function turn() { if (!held || !learned.drag && !S.daily) return; if (learned.drag) learn('turn'); ITEMS[held.kind].mirror ? held.flip = !held.flip : held.turns = (held.turns + 1) % 4; snd.tick(1); }
function release() {
  if (!held || S.over) return;
  if (hint() === 'Tap to turn' && (S.ignored = (S.ignored || 0) + 1) > 1) learn('turn');   // shown twice is enough
  learn('drag');
  if (S.daily && !S.used) { S.used = true; useTry(S.daily); }
  const o = rot(BALANCE[held.kind].x, BALANCE[held.kind].y, held.turns * Math.PI / 2);
  S.latest = make(held.kind, held.x - o.x, spawnY(), held.turns, held.flip); held = null;
  after(1.1, () => { if (!S.over && mode === 'play') deal(); });
}
const spawnY = () => Math.max(cam + 178 + padT, S.hang);    // just above the pile, never under the score
function start(day) {
  reset('play', day ? 'flat' : room); if (day) { S.daily = day; S.deck = dailyOrder(day); }
  $('say').className = ''; sayT = 0; $('intro').hidden = $('end').hidden = true; $('hud').hidden = false; hud(); deal(); cv.focus({ preventScroll: true }); }
function finish() {
  const all = S.done && S.strikes < 3; S.over = true;
  const fell = S.falls.filter(t => t > S.t - 2.5); if (fell.length > 1) keepScene(fell.length > 5 ? 6 : fell.length > 3 ? 5 : 2, 'And that is why we tidy.', .5, fell[0] - .5);   // a small slump loses to any disaster
  tipT = 0; $('tip').className = ''; S.overAt = S.t; held = null; all ? snd.win() : snd.sad();
  const rec = S.height > best[S.room]; if (rec) { best[S.room] = S.height; store.set(S.room === 'flat' ? 'tidy-best' : 'tidy-best-' + S.room, S.height); }
  after(all ? .8 : 1.6, () => finale(() => {
    const m = S.height, left = S.daily ? triesLeft(S.daily) : 0;
    $('verdict').textContent = all ? `Everything is on the ${ROOMS[S.room].table}.` : m < .4 ? 'It looks worse now.' : m < .9 ? 'Tidy-ish.' : m < 1.6 ? ROOMS[S.room].worried : 'Structurally unforgivable.';
    $('final').textContent = m.toFixed(2) + ' m';
    $('record').textContent = S.daily ? `Today's best is ${daily.best.toFixed(2)} m. ${left ? count(left, 'try') + ' left.' : 'New challenge tomorrow.'}${daily.streak > 1 ? ` ${daily.streak} days in a row.` : ''}`
      : rec ? `A new ${ROOMS[S.room].short.toLowerCase()} best.` : `Your ${ROOMS[S.room].short.toLowerCase()} best is ${best[S.room].toFixed(2)} m.`;
    const ks = Object.keys(S.seen);
    $('seen').innerHTML = ks.map(k => `<li>${REACT[k][0]}${S.fresh.includes(k) ? '<b>New</b>' : ''}</li>`).join('') || '<li>No disasters. Suspicious.</li>';
    $('again').textContent = S.daily ? left ? 'Try again' : 'Tidy for fun' : 'Tidy again';
    $('clipit').hidden = !canClip || !S.scenes.length; $('copy').hidden = !S.daily; $('copy').textContent = 'Copy result';
    const good = [S.perfects && count(S.perfects, 'perfect drop'), S.saves && count(S.saves, 'close call') + ' survived', S.scares && (S.scares > 1 ? S.scares + ' ghosts' : '1 ghost') + ' scared'].filter(Boolean);
    $('careful').textContent = good.length ? good.join(', ') + '.' : ''; $('careful').hidden = !good.length;
    albumCount(); $('end').hidden = false; $('end').scrollTop = 0; $('hud').hidden = true;
  }));
}
const found = () => Object.keys(REACT).filter(k => album[k]).length;
function albumCount() { for (const e of document.querySelectorAll('.count')) e.textContent = `${found()}/${Object.keys(REACT).length}`; }
function openAlbum() {
  albumCount();
  $('cards').innerHTML = Object.entries(REACT).map(([k, r]) => `<li class="${album[k] ? 'on' : ''}"><canvas width="260" height="130" aria-hidden="true"></canvas><h3>${album[k] ? r[0] : 'Not yet'}</h3><p>${album[k] ? r[1][0] : { desk: 'Cat, somewhere in the office', ghost: 'Robot vacuum, somewhere in the attic' }[k] ?? ITEMS[r[2][0]].name + ' and something else'}</p></li>`).join('');
  [...$('cards').querySelectorAll('canvas')].forEach((n, i) => {
    const g = n.getContext('2d'), [k, r] = Object.entries(REACT)[i];
    icon(g, r[2][0], 68, 65, .92);
    if (album[k]) icon(g, r[2][1], 192, 65, .92);
    else { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#12302e'; g.font = '80px "Lilita One",Impact,sans-serif'; g.textAlign = 'center'; g.fillText('?', 192, 92); }
  });
  $('album').hidden = false; $('album').scrollTop = 0; $('close').focus({ preventScroll: true });
}
function title() { $('end').hidden = $('hud').hidden = true; $('intro').hidden = false; $('say').className = ''; demo(); }
const target = () => S.daily ? (daily.day === S.daily ? daily.best : 0) : best[S.room];
function hud() {
  $('height').textContent = S.height.toFixed(2) + ' m';
  const goal = target(); $('best').textContent = goal ? `${S.daily ? "Today's best" : 'Best'} ${goal.toFixed(2)} m` : '';
  [...$('drops').children].forEach((e, i) => e.className = i < S.strikes ? 'on' : '');
}
function say(t) { if (mode !== 'play') return; $('say').textContent = t; $('say').className = 'on'; sayT = 2.2; }

function demo() {
  reset('demo'); dailyLabel(); $('room').textContent = 'Room: ' + ROOMS[room].short;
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
  const f = S.latest;
  if (f) { const v = Body.getVelocity(f); if (f.landed == null && v.y > TUNE.fall) Body.setVelocity(f, { x: v.x, y: TUNE.fall }); judge(f); }
  moveDesk(); haunt(); steady(); suspense();
  let top = S.desk.lift;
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
    if (S.t < b.dance) b.torque += b.mass * .02 * Math.sin(S.t * 12);
    if (b.kind === 'printer' && S.t < b.jam && resting(b)) b.torque += b.mass * .03 * Math.sin(S.t * 50);
    if (b.kind === 'vacuum' && S.t < b.until && !b.floor && S.t - b.touch < .1) {
      Body.setVelocity(b, { x: b.go * 1.15, y: Body.getVelocity(b).y });
      const w = b.rider; if (!w.gone && !w.floor && Math.abs(w.position.x - b.position.x) < 50 && w.position.y < b.position.y) Body.setVelocity(w, { x: b.go * 1.15, y: Body.getVelocity(w).y });
    }
    if (!b.floor && !b.free && S.t - b.touch < .1 && speed(b) < .5) top = Math.min(top, b.bounds.min.y);
    if (b.position.y > 900 || Math.abs(b.position.x) > 3000) remove(b);
  }
  S.top = top; S.hang += (top - TUNE.hang - S.hang) * .02;
  if (!S.broke && !S.over && mode === 'play' && S.hang < CEILING + 45) smash();
  const h = (S.desk.lift - top) * CM / 100;              // measured from the desk, so a rising one gives nothing away
  if (mode === 'play' && !S.over && S.ghost.state !== 'hold' && h > S.height + .004) { if ((S.hold += 1 / HZ) > .5) { S.height = h; S.hold = 0; if (S.daily && h > daily.best && daily.day === S.daily) { daily.best = h; daily.seen = Object.keys(S.seen); saveDaily(); } hud(); } } else S.hold = 0;
  for (const b of bits) {
    b.life -= 1 / HZ; b.x += b.vx * .5; b.y += b.vy * .5;
    if (b.k === 'letter' || b.k === 'notice') { b.vy = Math.min(b.vy + .03, .9); b.vx += Math.sin(b.life * 5) * .06; b.a = Math.sin(b.life * 4) * .7; }
    else if (!['walk', 'puff', 'text', 'purr'].includes(b.k)) { b.vy += .14; b.a += b.vx * .02; }
  }
  bits = bits.filter(b => b.life > 0);
  Engine.update(engine, 1000 / HZ);
  live();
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
const LIFE = { letter: 5, notice: 6, walk: 5, toast: 2.5, wind: .35, puff: .5, spark: .8, drop: .7, water: .8, juice: 1.2, rubber: 2.5, text: 1.1, purr: 1.4, star: .8, plaster: 1.6, corn: 1.6, shard: 1.2, sweat: .7 };
function bit(k, x, y, vx, vy) { bits.push({ k, x, y, vx, vy, a: 0, life: LIFE[k] }); }

// ---------- drawing ----------
function shape(pts, fill, line = 3) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); paint(fill, line); }
function paint(fill, line = 3) { if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = INK; c.lineWidth = line; c.lineJoin = c.lineCap = 'round'; c.stroke(); } }
function rr(x, y, w, h, r, fill, line) { c.beginPath(); c.roundRect(x, y, w, h, r); paint(fill, line); }
function circ(x, y, r, fill, line) { c.beginPath(); c.arc(x, y, r, 0, 7); paint(fill, line); }
function curve(d, col = INK, w = 3) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(new Path2D(d)); }
function fillp(d, fill, line = 3) { const p = new Path2D(d); c.fillStyle = fill; c.fill(p); if (line) { c.strokeStyle = INK; c.lineWidth = line; c.lineJoin = 'round'; c.stroke(p); } }

const ART = {
  pizza(b) {
    if (b.open) { shape([[-42, -7], [42, -7], [36, -20], [-36, -20]], '#d9b483'); rr(-42, -7, 84, 14, 2, '#e9c99a'); }
    else rr(-42, -7, 84, 14, 2, '#e9c99a');
    c.fillStyle = '#d5331d'; c.fillRect(-40, -1, 80, 3); c.font = '9px "Lilita One",Impact,sans-serif'; c.textAlign = 'center'; rr(-20, -5, 40, 10, 2, '#fff4dc', 1.4); c.fillStyle = '#d5331d'; c.fillText('PIZZA', 0, 3.5);
  },
  speaker(b) {
    const k = b.bass > (S?.t || 0) && !calm ? 1 + Math.abs(Math.sin(S.t * 6.28)) * .14 : 1;
    rr(-25, -33, 50, 66, 6, '#3b4152'); circ(0, 12, 17 * k, '#1c2130', 2.5); circ(0, 12, 9 * k, '#ff7a5c', 2); circ(0, -17, 9 * k, '#1c2130', 2.5); circ(0, -17, 3.5, '#ff7a5c', 1.5); circ(18, -27, 2, '#7dff9b', 0);
  },
  popcorn(b) {
    c.save(); c.scale(b.size || 1, b.size || 1); fillp('M-30 -6L-22 -11L22 -11L30 -6L30 6L22 11L-22 11L-30 6Z', '#fff4dc');
    c.fillStyle = '#e8523a'; for (const x of [-20, -8, 4, 16]) c.fillRect(x, -9.5, 6, 19); curve('M-24 -10L-24 10M24 -10L24 10', INK, 1.6);
    if (b.popped) { circ(-6, -12, 5, '#fff4dc', 1.6); circ(4, -14, 6, '#ffe9a8', 1.6); circ(12, -11, 4.5, '#fff4dc', 1.6); } c.restore();
  },
  printer(b) {
    const on = b.jam > (S?.t || 0); if (on && !calm) c.translate(Math.sin(S.t * 60) * 1.2, 0);
    rr(-42, -25, 84, 50, 6, '#d9dee8'); c.fillStyle = '#b9c1d1'; c.fillRect(-40, 8, 80, 15); rr(-28, 2, 56, 9, 2, INK, 0); rr(-22, 6, 44, 13, 1, '#fff', 1.8); rr(12, -18, 22, 12, 2, on ? '#ff4b33' : '#7cc4b8', 2);
    circ(-32, -12, 3, on ? '#ff4b33' : '#7dff9b', 1.4); curve(on ? 'M-20 -8Q-12 -15 -4 -8' : 'M-20 -12Q-12 -7 -4 -12', INK, 2.4);
  },
  stapler() { rr(-34, 5, 68, 6, 2, '#3b4152', 2.4); fillp('M-34 4L-34 -1Q-33 -11 -26 -11L30 -4Q34 -3 34 2L30 4Z', '#e8523a'); curve('M-22 -6L18 -2', '#ffb0a0', 2.5); },
  coffee(b) {
    curve('M16 -8Q31 -9 29 3Q27 12 16 10', INK, 9); curve('M16 -8Q31 -9 29 3Q27 12 16 10', '#7cc4b8', 4); rr(-17, -19, 34, 38, 5, '#7cc4b8'); rr(-13, -17, 26, 6, 3, b.empty ? '#fff4dc' : '#5a2f1c', 1.8);
    c.fillStyle = INK; c.font = '6.5px "Lilita One",Impact,sans-serif'; c.textAlign = 'center'; c.fillText('WORLD\u2019S', 0, 2); c.fillText('OKEST', 0, 11);
    if (!b.empty && !calm) { const s = Math.sin((S?.t || 0) * 3) * 3; curve(`M-5 -23Q${-9 + s} -29 -5 -35M5 -23Q${9 + s} -29 5 -35`, '#ffffff90', 2.5); }
  },
  jack(b) {
    const k = b.open ? Math.min(1, ((S?.t || 0) - b.open) * 8) * (1 + (calm ? 0 : .12 * Math.sin((S?.t || 0) * 16) * Math.exp(-((S?.t || 0) - b.open) * 1.5))) : 0;
    if (k) { const y = -23 - 38 * k; for (let i = 0; i < 5; i++) { const q = -23 + (y + 23) * i / 5; curve(`M-8 ${q}L8 ${q + (y + 23) / 10}L-8 ${q + (y + 23) / 5}`, '#aeb6c6', 3); } fillp(`M-14 ${y - 8}L-20 ${y - 26}L-5 ${y - 16}L0 ${y - 32}L5 ${y - 16}L20 ${y - 26}L14 ${y - 8}Z`, '#8a5cc7'); circ(0, y - 2, 13, '#fff4dc'); circ(-5, y - 5, 2, INK, 0); circ(5, y - 5, 2, INK, 0); circ(0, y, 3, '#ff4b33', 1.4); curve(`M-6 ${y + 4}Q0 ${y + 10} 6 ${y + 4}`, INK, 2); }
    rr(-23, -23, 46, 46, 4, '#ffb800'); shape([[0, -15], [15, 0], [0, 15], [-15, 0]], '#8a5cc7', 2.4); circ(0, 0, 5, '#ff4b33', 1.8); curve('M23 4L31 4L31 -5', INK, 3.5); circ(31, -7, 3, '#ff4b33', 1.6);
  },
  gramophone(b) {
    const on = b.song > (S?.t || 0), s = on && !calm ? Math.sin(S.t * 14) * 1.5 : 0;
    fillp(`M-7 11L${-18 - s} -36Q8 -46 ${32 + s} -29L8 11Z`, '#e0a63a'); c.beginPath(); c.ellipse(7, -33, 25 + s, 7, .13, 0, 7); paint('#a86f1c', 2.6); curve('M-3 6L-6 -24M4 6L14 -24', '#a86f1c', 2);
    rr(-32, 10, 64, 24, 4, '#8c4a2f'); c.fillStyle = '#b8623c'; c.fillRect(-28, 14, 56, 4); rr(-24, 6, 34, 6, 2, INK, 0); circ(20, 25, 3, '#ffd23f', 1.4);
    if (on) for (const [x, k] of [[-26, 0], [38, 2]]) { const y = -46 - (S.t * 22 + k * 8) % 22; circ(x, y, 4, '#fff4dc', 1.6); curve(`M${x + 4} ${y}L${x + 4} ${y - 13}L${x + 10} ${y - 10}`, '#fff4dc', 2.4); }
  },
  mirror(b) {
    rr(-22, -36, 44, 72, 14, '#c79a4b'); rr(-16, -30, 32, 60, 10, '#bfe3ef', 2.4); curve('M-9 8L6 -16M-2 14L10 -4', '#ffffffb0', 4); circ(0, -36, 5, '#e0b866', 2);
    if (b.cracked) curve('M0 0L-14 -16M0 0L13 -20M0 0L15 8M0 0L-6 26M0 0L-15 6M-7 -8L6 -10', INK, 1.8);
  },
  ghost(b) {
    fillp('M-24 26L-24 -4Q-24 -30 0 -30Q24 -30 24 -4L24 26Q18 18 12 25Q6 32 0 25Q-6 18 -12 25Q-18 32 -24 26Z', '#f3eefc');
    if (b.shy) { curve('M-12 -8L-6 -5L-12 -2M12 -8L6 -5L12 -2', INK, 2.5); circ(0, 7, 4, INK, 0); }
    else { circ(-8, -6, 3.6, INK, 0); circ(8, -6, 3.6, INK, 0); curve(b.busy ? 'M-6 5Q0 1 6 5' : 'M-7 3Q0 10 7 3', INK, 2.5); circ(-14, 2, 3, '#f5b8c8', 0); circ(14, 2, 3, '#f5b8c8', 0); }
    if (b.busy) { fillp('M-24 6Q-36 12 -30 22Q-22 20 -20 12Z', '#f3eefc'); fillp('M24 6Q36 12 30 22Q22 20 20 12Z', '#f3eefc'); }
  },
  desk() { rr(-34, -20, 68, 40, 8, '#e6c79a'); c.save(); c.scale(1.35, 1.35); panel(-1); c.restore(); },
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
    if (b.fish) { c.save(); c.translate(0, -3); c.scale(.8, .8); fishy(wary(b)); c.restore(); } c.restore();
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
    if (!b.empty) { const s = Math.sin((S?.t || 0) * 6) * 2; shape([[-36, -9 + s], [36, -9 - s], [36, 30], [-36, 30]], '#5cc3e0', 0); c.fillStyle = '#e8c46f'; c.fillRect(-36, 17, 72, 8); c.save(); const w = wary(b); c.translate(Math.sin((S?.t || 0) * (w ? 9 : 1.5)) * (w ? 10 : 7), 4 - (w ? 3 : 0)); if (w && Math.cos(S.t * 9) > 0) c.scale(-1, 1); fishy(w); c.restore(); }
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
    circ(-10, 0, 3, INK, 0); circ(12, 0, 3, INK, 0); curve(wary(b) ? 'M-7 8L-3 5L1 8L5 5L9 8' : hot ? 'M-4 9Q1 2 6 9' : 'M-5 6Q1 11 7 6', INK, 2.5); if (wary(b)) curve('M-15 -8L-7 -10M17 -8L9 -10', INK, 2);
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
    else if (wary(b)) { circ(-16, -1, 5, '#ffd23f', 2); circ(-15, -1, 1.8, INK, 0); curve('M-36 0Q-32 4 -29 0', INK, 2.5); curve('M-27 9L-21 9', INK, 2); }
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
function fishy(panic) { fillp('M8 0L18 -7L18 7Z', '#ff8a1f', 1.8); c.beginPath(); c.ellipse(0, 0, 11, 7.5, 0, 0, 7); paint('#ff8a1f', 1.8); if (panic) { circ(-5, -2, 3.6, '#fff', 1.4); circ(-10, 3, 2, INK, 0); } circ(-5, -2, 1.7, INK, 0); }
const BIT = {
  text(b) { c.globalAlpha = Math.min(1, b.life * 3); c.font = '24px "Lilita One",Impact,sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(b.text, 0, 0); c.fillStyle = '#ffd23f'; c.fillText(b.text, 0, 0); },
  purr(b) { c.globalAlpha = Math.min(1, b.life); curve('M-7 0Q-3.5 -5 0 0Q3.5 5 7 0', '#fff4dc', 2.5); },
  plaster(b) { c.rotate(b.life * 5); shape([[-7, -4], [5, -6], [8, 3], [-3, 6]], '#fff4dc', 1.6); },
  corn() { circ(-3, 1, 4, '#fff4dc', 1.4); circ(3, 1, 4, '#ffe9a8', 1.4); circ(0, -3, 4, '#fff4dc', 1.4); }, shard() { fillp('M-6 4L0 -8L6 5Z', '#cfeaf5', 1.6); },
  sweat() { fillp('M0 -5Q5 1 0 4Q-5 1 0 -5Z', '#a9e6f5', 1.4); },
  star() { fillp('M0 -5L1.5 -1.5L5 0L1.5 1.5L0 5L-1.5 1.5L-5 0L-1.5 -1.5Z', '#ffd23f', 1); },
  water() { circ(0, 0, 3, '#5cc3e0', 1); }, juice() { circ(0, 0, 3.4, '#ffb03b', 1); },
  rubber(b) { c.rotate(b.life * 14); fillp('M-16 -8Q-4 -14 2 -5Q16 -12 15 2Q8 12 0 6Q-14 12 -16 -8Z', '#ff5fa2', 2.4); },
  letter() { rr(-13, -8, 26, 16, 1, '#fff8e6', 2); curve('M-13 -8L0 2L13 -8', INK, 1.6); },
  notice() { rr(-19, -14, 38, 28, 2, '#ffd23f', 2.4); c.fillStyle = '#d5331d'; c.font = '9px "Lilita One",Impact,sans-serif'; c.textAlign = 'center'; c.fillText('EVICTION', 0, -2); c.fillText('NOTICE', 0, 8); },
  toast() { fillp('M-9 10L-9 -3Q-14 -11 0 -11Q14 -11 9 -3L9 10Z', '#e0a25a', 2.4); },
  drop() { circ(0, 0, 3, '#7a2b12', 1); }, spark() { circ(0, 0, 2.6, '#ffd23f', 1); },
  wind(b) { curve(`M0 0L${-b.vx * 5} ${-b.vy * 5}`, '#ffffffb0', 2.5); }, puff(b) { c.globalAlpha = b.life * 1.6; circ(0, 0, 9, '#fff4dc', 0); },
  walk(b) { const s = Math.sin(b.life * 14) * 5; c.translate(0, -30); if (b.vx > 0) c.scale(-1, 1); for (const [x, d] of [[-24, s], [-12, -s], [16, s], [28, -s]]) { curve(`M${x} 14L${x + d} 28`, INK, 10); curve(`M${x} 14L${x + d} 28`, '#8d8794', 5); } c.scale(1, .9); ART.cat({ awake: 0 }); }
};
const MARKS = [[.5, 'Knee-high mess'], [1, 'Toddler'], [1.5, 'Fridge'], [2, 'Basketball player'], [2.6, 'Upstairs carpet'], [3.5, 'Upstairs neighbour'], [5, 'Giraffe'], [8, 'Two giraffes']];

const ATTIC_MARKS = { 2.6: 'Loose roof tile', 3.5: 'Confused owl' };
const CEILING = -240 / CM, ROOF = -500 / CM;
const jagged = (y, fill) => { for (let x = -20; x < 420; x += 40) shape([[x, y], [x + 40, y], [x + 34, y - 16], [x + 20, y - 5], [x + 8, y - 20]], fill); };
function smash() {                                         // the next object no longer fits under the ceiling
  S.broke = true; S.reactAt = S.t; shake = 10; slow = 1.2; snd.bang(); buzz('react'); say(S.room === 'attic' ? pick(['Skylight.', 'That was the roof.']) : pick(['Hello, upstairs!', 'Open plan living.', 'That was the ceiling.'])); keepScene(6, S.room === 'attic' ? 'Skylight.' : 'Hello, upstairs!');
  for (let i = 0; i < 40; i++) bit('plaster', rnd(10, 390), CEILING + rnd(-10, 10), rnd(-2.5, 2.5), rnd(-4, 1));
}
function drawItem(b) {
  c.save(); const o = origin(b), y = b.bottom ?? b.bounds.max.y, s = (b.sq || 0) + (b.kind === 'cat' && !b.awake && !calm ? Math.sin(S.t * 2.4) * .018 : 0);
  if (s) { c.translate(o.x, y); c.scale(1 + s * .8, 1 - s); c.translate(-o.x, -y); }
  c.translate(o.x, o.y); c.rotate(b.angle + (!calm && wary(b) ? Math.sin(S.t * 45) * .018 : 0)); ART[b.kind](b); c.restore();
}
function render(shown) {
  const look = ROOMS[S.room], lift = shown?.lift ?? S.desk.lift, tilt = shown?.tilt ?? S.desk.tilt;
  const k = c.canvas.width / 400; c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = look.wall; c.fillRect(0, 0, 400, H);
  c.save(); if (shake > .3 && !calm) c.translate(rnd(-shake, shake), rnd(-shake, shake));
  if (zoom) { const z = zoom.k, w = 400 / z, h = H / z; c.scale(z, z); c.translate(-Math.max(0, Math.min(400 - w, zoom.x - w / 2)), -Math.max(cam, Math.min(cam + H - h, zoom.y - h * .6))); } else c.translate(0, -cam);
  // wallpaper, then sky above the ceiling
  c.fillStyle = look.stripe; for (let x = 0; x < 420; x += 50) c.fillRect(x - 5, cam - 10, 25, H + 20);
  if (cam < CEILING) {
    if (S.broke && S.room === 'attic') {                    // nothing above an attic but the night
      const g = c.createLinearGradient(0, CEILING - 900, 0, CEILING); g.addColorStop(0, '#0d1733'); g.addColorStop(1, '#3a3f73'); c.fillStyle = g; c.fillRect(-10, cam - 10, 420, CEILING - cam + 10);
      for (let i = 0; i < 40; i++) circ(i * 97 % 400, CEILING - 40 - i * 61 % 900, 1 + i % 3 * .5, '#fff4dc', 0); jagged(CEILING, '#b8623c');
    } else if (S.broke) {                                  // upstairs, then the sky
      c.fillStyle = '#6d4263'; c.fillRect(-10, ROOF, 420, CEILING - ROOF); c.fillStyle = '#764a6c'; for (let x = 0; x < 420; x += 50) c.fillRect(x - 5, ROOF, 25, CEILING - ROOF);
      if (cam < ROOF) { const g = c.createLinearGradient(0, ROOF - 900, 0, ROOF); g.addColorStop(0, '#1f4f86'); g.addColorStop(1, '#c9705a'); c.fillStyle = g; c.fillRect(-10, cam - 10, 420, ROOF - cam + 10); jagged(ROOF, '#b8623c'); }
      jagged(CEILING, '#e9dcbf');
    } else {
      c.fillStyle = '#3b2a26'; c.fillRect(-10, cam - 10, 420, CEILING - cam + 10); c.fillStyle = '#54392f'; for (let x = 10; x < 420; x += 76) c.fillRect(x, cam - 10, 16, CEILING - cam);
      c.fillStyle = '#fff4dc'; c.fillRect(-10, CEILING - 14, 420, 14); c.fillStyle = '#d8c79f'; c.fillRect(-10, CEILING, 420, 6); c.fillStyle = INK; c.fillRect(-10, CEILING + 6, 420, 3);
    }
  }
  ({ flat, office, attic })[S.room]();
  c.textAlign = 'left'; c.font = '13px "Lilita One",Impact,sans-serif';
  for (const [m, name] of MARKS) { const t = S.room === 'attic' && ATTIC_MARKS[m] || name; const y = lift - m * 100 / CM; if (mode === 'demo' || zoom || y < cam + 105 + padT || y > cam + H) continue; c.fillStyle = '#fff4dccc'; c.fillRect(0, y, 26, 3); c.fillText(`${m} m  ${t}`, 8, y - 6); }
  if (target() && mode === 'play' && !clip) { const y = lift - target() * 100 / CM; c.setLineDash([8, 8]); curve(`M0 ${y}L400 ${y}`, '#ffd23f', 2); c.setLineDash([]); }
  // floor and table
  c.fillStyle = look.floor[0]; c.fillRect(-10, FLOOR, 420, 200); c.fillStyle = look.floor[1]; c.fillRect(-10, FLOOR, 420, 5);
  for (const [x, y] of [[40, 20], [230, 20], [130, 34], [330, 34]]) { c.fillStyle = look.floor[2]; c.fillRect(x, FLOOR + y, 70, 2.5); }
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(200, FLOOR + 9, 112, 8, 0, 0, 7); c.fill();
  if (S.room === 'office') drawDesk(lift, tilt); else if (S.room === 'attic') drawSheet();
  else {
  for (const s of [-1, 1]) shape([[200 + s * 84, 14], [200 + s * 70, 14], [200 + s * 80, FLOOR + 8], [200 + s * 88, FLOOR + 8]], '#8c4a2f');
  rr(102, 0, 196, 18, 5, '#b8623c'); c.fillStyle = '#d98058'; c.fillRect(108, 3, 184, 4);
  }
  for (const b of shown ? shown.items : S.items) drawItem(b);
  for (const b of shown ? shown.bits : bits) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); BIT[b.k](b); c.restore(); }
  const g = shown?.ghost ?? S.ghost; if (g.a > 0 && g.state) { c.save(); c.globalAlpha = g.a * .88; c.translate(g.x, g.y); const k = g.size ?? 1; c.scale(k, k); ART.ghost({ busy: g.state === 'hold', shy: g.state === 'go' }); c.restore(); }
  night();
  if (held) {
    const y = spawnY(); c.setLineDash([3, 9]); curve(`M${held.x} ${y + 50}L${held.x} ${Math.min(FLOOR, cam + H)}`, '#fff4dc77', 3); c.setLineDash([]);
    const o = rot(BALANCE[held.kind].x, BALANCE[held.kind].y, held.turns * Math.PI / 2);        // the dotted line marks the balance point
    c.save(); c.translate(held.x - o.x, y); c.rotate(held.turns * Math.PI / 2); ART[held.kind](held); c.restore();
  }
  if (!shown) drawHint();
  c.restore();
}
// Power cut: a torch follows the held object, and cats' eyes stay visible.
function night() {
  const left = S.dark - S.t; if (left <= 0) return;
  const y = held ? spawnY() + 40 : cam + H * .62, x = held ? held.x : 200, g = c.createRadialGradient(x, y, 45, x, y, 170);
  g.addColorStop(0, '#06121400'); g.addColorStop(1, '#061214'); c.globalAlpha = Math.min(1, left * 2) * .84; c.fillStyle = g; c.fillRect(-20, cam - 20, 440, H + 40); c.globalAlpha = 1;
  for (const b of S.items) if (b.kind === 'cat') { const o = origin(b); c.save(); c.translate(o.x, o.y); c.rotate(b.angle); circ(-32, -1, 4, '#ffd23f', 0); circ(-16, -1, 4, '#ffd23f', 0); c.restore(); }
}
// ---------- clips: the best moment as a short upright video, played once on screen while it is recorded ----------
const CLIP = { w: 720, h: 1280, end: 1.5, strip: 44 }, KINDS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const canClip = !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && KINDS.some(k => MediaRecorder.isTypeSupported(k)));
let clip = null, tape = null;
let hum = null;
function makeClip(i = 0, silent = false) {
  if (!S.scenes[i] || clip) return; wake();
  const n = $('clipview'), g = n.getContext('2d'), s = S.scenes[i], stream = n.captureStream(30), data = [], me = clip = { i, silent, real: 0, g, s, t: 0, heard: 0, first: s.film[0].t, long: s.film.at(-1).t - s.film[0].t };
  if (ac && !muted && !silent) {
    tape = ac.createMediaStreamDestination();
    // Safari's recorder stops its clock when nothing is sounding, so keep a hum far too quiet to hear
    const q = ac.createGain(); q.gain.value = .0004; hum = ac.createOscillator(); hum.frequency.value = 50; hum.connect(q).connect(tape); hum.start();
    for (const t of tape.stream.getAudioTracks()) stream.addTrack(t); }
  $('clipnote').textContent = silent ? 'Recording again, without sound...' : 'Recording your clip...'; $('clipnext').hidden = $('clipshare').hidden = $('clipsave').hidden = true; $('clip').hidden = false; $('clipclose').focus({ preventScroll: true }); $('clip').scrollTop = 0;
  drawClip(0);
  try { me.rec = new MediaRecorder(stream, { mimeType: KINDS.find(k => MediaRecorder.isTypeSupported(k)), videoBitsPerSecond: 4e6 }); } catch { $('clipnote').textContent = 'This phone could not record the clip.'; me.done = true; hush(); return; }
  me.rec.ondataavailable = e => e.data.size && data.push(e.data);
  me.rec.onstop = () => { for (const t of stream.getTracks()) t.stop(); if (clip === me) clipReady(data); };
  me.rec.start(); me.from = performance.now();
}
function hush() { tape = null; if (hum) { hum.stop(); hum = null; } }
// Read the picture length out of an MP4 and repair broken frame times. Safari can write a last frame lasting 83 days.
function mendMp4(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), scale = {}, video = {}, INSIDE = ['moov', 'trak', 'mdia', 'moof', 'traf']; let id = 0, total = 0, spare = 0, mended = 0;
  const walk = (o, end) => {
    while (o + 8 <= end) {
      let size = v.getUint32(o), head = 8; const kind = String.fromCharCode(...u8.subarray(o + 4, o + 8));
      if (size === 1) { size = Number(v.getBigUint64(o + 8)); head = 16; } else if (!size) size = end - o; if (size < head || o + size > end) return;
      const p = o + head, wide = u8[p] === 1;
      if (INSIDE.includes(kind)) walk(p, o + size);
      else if (kind === 'tkhd') id = v.getUint32(p + (wide ? 20 : 12));
      else if (kind === 'mdhd') scale[id] = v.getUint32(p + (wide ? 20 : 12));
      else if (kind === 'hdlr') video[id] = String.fromCharCode(...u8.subarray(p + 8, p + 12)) === 'vide';
      else if (kind === 'tfhd') { const f = v.getUint32(p); id = v.getUint32(p + 4); spare = f & 8 ? v.getUint32(p + 8 + (f & 1 ? 8 : 0) + (f & 2 ? 4 : 0)) : 0; }
      else if (kind === 'trun') {
        const f = v.getUint32(p), n = v.getUint32(p + 4), step = [0x100, 0x200, 0x400, 0x800].filter(b => f & b).length * 4; let q = p + 8 + (f & 1 ? 4 : 0) + (f & 4 ? 4 : 0);
        for (let i = 0; i < n; i++, q += step) { let d = f & 0x100 ? v.getUint32(q) : spare; if (f & 0x100 && d > scale[id] * 60) { d = Math.round(scale[id] / 30); v.setUint32(q, d); mended++; } if (video[id]) total += d / scale[id]; }
      }
      o += size;
    }
  };
  try { walk(0, u8.length); } catch { return { seconds: 0, mended }; }
  return { seconds: total, mended };
}
async function clipReady(data) {
  const me = clip, type = me.rec.mimeType.split(';')[0];
  if (type.endsWith('mp4')) {
    const u8 = new Uint8Array(await new Blob(data).arrayBuffer()); if (clip !== me) return; const m = mendMp4(u8); data = [u8]; me.seconds = m.seconds;
    if (m.seconds && m.seconds < me.real * .75 && !me.silent) { closeClip(); return makeClip(me.i, true); }   // the sound track upset the timing: a good silent clip beats a broken one
  }
  const file = new File(data, `tidying-up-${S.height.toFixed(2)}m.${type.endsWith('mp4') ? 'mp4' : 'webm'}`, { type }); me.file = file;
  const share = !!navigator.canShare?.({ files: [file] }); let save = null;
  if (!native.on && window.claude?.use) { const d = await window.claude.use('downloads').catch(() => null); if (d) save = () => d.save({ filename: file.name, data: file }); }
  else if (!native.on && self === top) save = () => { const u = URL.createObjectURL(file); Object.assign(document.createElement('a'), { href: u, download: file.name }).click(); setTimeout(URL.revokeObjectURL, 60000, u); };
  if (clip !== me) return;                                 // closed while waiting
  me.save = save; $('clipshare').hidden = !share; $('clipsave').hidden = !save;
  $('clipnext').hidden = S.scenes.length < 2;
  $('clipnote').textContent = share || save ? 'Your clip is ready.' : 'This browser cannot save clips.';
}
async function shareClip() { try { await navigator.share({ files: [clip.file] }); } catch (e) { if (e.name !== 'AbortError' && clip) $('clipnote').textContent = 'Sharing did not work. Try again.'; } }
async function saveClip() { const me = clip; try { await me.save(); if (clip === me) $('clipnote').textContent = 'Saved.'; } catch { if (clip === me) $('clipnote').textContent = 'Not saved.'; } }
function closeClip() { const me = clip; clip = null; hush(); if (me?.rec?.state === 'recording') me.rec.stop(); $('clip').hidden = true; $('clipit').focus({ preventScroll: true }); }
function lines(text, width) { const out = ['']; for (const w of text.split(' ')) { const t = (out.at(-1) + ' ' + w).trim(); if (c.measureText(t).width > width) out.push(w); else out[out.length - 1] = t; } return out; }
function drawClip(dt) {
  const me = clip, s = me.s; if (me.done) return; me.t += dt;
  const from = Math.max(me.first, s.at - .3), slowT = (Math.min(s.at + 1.4, me.first + me.long) - from) / .5, again = me.t - me.long, end = again - slowT;
  const at = again < 0 ? me.first + me.t : end < 0 ? from + again * .5 : me.first + me.long, f = s.film.find(f => f.t >= at) || s.film.at(-1);
  if (tape) {
    while (again < 0 && s.noise[me.heard]?.t <= at) { const n = s.noise[me.heard++]; snd[n.k](...n.a); }
    if (again >= 0 && !me.again) { me.again = 1; snd.rewind(); me.slow = s.noise.filter(n => n.t > from); }
    while (again >= 0 && end < -.05 && me.slow[0]?.t <= at) { const n = me.slow.shift(); me.slowed = (me.slowed || 0) + 1; drag = -end; try { snd[n.k](...n.a); } finally { drag = 0; } }
    if (end >= 0 && !me.end) { me.end = 1; snd.perfect(3); }
  }
  const h = 400 * CLIP.h / CLIP.w, floor = h - CLIP.strip;   // the name has its own strip under the picture
  drawOn(me.g, () => {
    zoom = { ...s.zoom, k: again < 0 ? Math.max(1, s.zoom.k * .82) : s.zoom.k }; try { drawFilm(f, floor); } finally { zoom = null; } const k = CLIP.w / 400; c.setTransform(k, 0, 0, k, 0, 0); c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = INK;
    const put = (t, x, y, size, col = '#fff4dc') => { c.font = `${size}px "Lilita One",Impact,sans-serif`; c.lineWidth = size / 4; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
    c.fillStyle = INK; c.fillRect(0, floor, 400, CLIP.strip);
    if (end >= 0) { c.fillStyle = '#12302ed0'; c.fillRect(0, 0, 400, h); put('Tidying Up', 200, h * .4, 64); put(S.height.toFixed(2) + ' m', 200, h * .5, 50, '#ffd23f'); put('Can you stack higher?', 200, h * .58, 26); return; }
    put('Tidying Up', 200, h - 13, 26, '#ffd23f');
    if (again >= 0) put('Again, slowly', 200, 62, 28, '#ffd23f');
    if (at >= s.at) { c.font = '34px "Lilita One",Impact,sans-serif'; lines(s.line, 340).forEach((t, i) => put(t, 200, 116 + i * 38, 34)); }
  });
  if (end >= CLIP.end) { me.done = true; me.real = (performance.now() - me.from) / 1000; if (me.rec) me.rec.stop(); hush(); }
}
function replayBadge() {
  const y = 190 + padT; c.fillStyle = '#12302ecc'; c.beginPath(); c.roundRect(118, y - 27, 164, 54, 16); c.fill();
  c.textAlign = 'center'; c.fillStyle = '#ffd23f'; c.font = '22px "Lilita One",Impact,sans-serif'; c.fillText('Replay', 200, y - 2); c.fillStyle = '#fff4dc'; c.font = '700 13px Nunito,sans-serif'; c.fillText('Tap to skip', 200, y + 16);
}
function drawDesk(lift, tilt) {
  for (const s of [-1, 1]) {                               // telescopic legs
    const top = 9 + lift + s * 76 * tilt; rr(200 + s * 76 - 6, top, 12, FLOOR + 6 - top, 2, '#aeb6c6'); rr(200 + s * 76 - 10, 48, 20, FLOOR - 42, 3, '#6d7690'); rr(200 + s * 76 - 22, FLOOR, 44, 9, 4, '#6d7690');
  }
  c.save(); c.translate(200, 9 + lift); c.rotate(tilt); if (S.desk.warn && !S.desk.moves.length && !calm) c.translate(Math.sin(S.t * 60) * .8, 0);
  rr(-98, -9, 196, 18, 5, '#e6c79a'); c.fillStyle = '#f4dfbd'; c.fillRect(-92, -6, 184, 4);
  c.translate(52, 17); panel(S.desk.warn); c.restore();
}
function panel(on) {                                       // the button box: the arrow lights up before the desk moves
  rr(-21, -9, 42, 19, 5, INK, 0);
  fillp('M-15 5L-9 -5L-3 5Z', on < 0 ? '#ffd23f' : '#5b6b84', 0); fillp('M3 -5L15 -5L9 5Z', on > 0 ? '#ffd23f' : '#5b6b84', 0);
}
function office() {
  // a whiteboard with bad news, a motivational poster, a water cooler
  rr(258, -322, 126, 92, 4, '#c9d1de'); rr(265, -315, 112, 78, 2, '#fbfaf4', 2);
  c.textAlign = 'left'; c.fillStyle = '#4a628c'; c.font = '13px "Lilita One",Impact,sans-serif'; c.fillText('Q4: calm', 272, -297);
  curve('M274 -288L274 -247L368 -247', INK, 2.5); curve('M278 -282L296 -276L312 -280L330 -262L344 -266L364 -251', '#d5331d', 3.5); rr(292, -234, 52, 6, 3, '#8b94a8', 2);
  c.save(); c.translate(324, -160); c.rotate(.05); rr(-36, -46, 72, 92, 3, INK); rr(-29, -39, 58, 58, 1, '#ffb45c', 2); c.save(); c.scale(.55, .55); c.translate(0, -8); ART.cat({ awake: 1 }); c.restore();
  c.textAlign = 'center'; c.fillStyle = '#fff4dc'; c.font = '12px "Lilita One",Impact,sans-serif'; c.fillText('HANG ON', 0, 37); c.restore();
  rr(338, 18, 40, 76, 4, '#e8edf5'); rr(342, -34, 32, 54, 10, '#9fd8ee'); c.fillStyle = '#d3f0fa'; c.fillRect(347, -24, 6, 34); rr(346, 30, 24, 16, 3, '#aeb6c6', 2); circ(353, 28, 2.5, '#d5331d', 0); circ(363, 28, 2.5, '#2f7fd0', 0);
}
function drawSheet() {                                     // the table, under a dust sheet
  for (const s of [-1, 1]) shape([[200 + s * 84, 14], [200 + s * 72, 14], [200 + s * 76, FLOOR + 8], [200 + s * 86, FLOOR + 8]], '#4c352e');
  fillp('M102 4Q102 0 107 0L293 0Q298 0 298 4L302 34Q290 44 278 35Q264 26 250 37Q234 47 218 36Q202 27 186 37Q170 47 154 36Q140 26 126 36Q112 45 98 34Z', '#e9e2f2');
  curve('M128 8L124 28M176 8L178 30M228 8L226 28M274 8L279 27', '#bdb0cf', 2.5);
}
function attic() {
  // rafters, a round window with the moon, an old portrait whose eyes follow the aim, a trunk and cobwebs
  c.fillStyle = '#3a2c49'; for (const x of [16, 376]) c.fillRect(x - 7, CEILING, 14, FLOOR - CEILING);
  circ(322, -276, 50, '#8a6a55'); circ(322, -276, 40, '#27335f', 2.5); circ(334, -286, 17, '#fff2b8', 0); circ(327, -290, 14, '#27335f', 0); curve('M322 -316L322 -236M282 -276L362 -276', '#8a6a55', 6);
  c.save(); c.translate(322, -150); c.rotate(-.06); rr(-32, -42, 64, 84, 4, '#c79a4b'); rr(-24, -34, 48, 68, 1, '#5d4a63', 2);
  fillp('M-18 34Q-18 10 0 10Q18 10 18 34Z', '#2c2438', 2); circ(0, -5, 15, '#e8c9a8', 2); fillp('M-16 -8Q-14 -24 0 -22Q14 -24 16 -8Q0 -16 -16 -8Z', '#cfc8d8', 2);
  const look = held ? Math.max(-2, Math.min(2, (held.x - 322) / 90)) : 0; for (const x of [-6, 6]) { circ(x, -4, 3.6, '#fff', 1); circ(x + look, -4, 1.7, INK, 0); } curve('M-5 5Q0 2 5 5', INK, 2); c.restore();
  curve('M23 -520L90 -520M23 -520L78 -470M23 -520L23 -440M58 -520Q52 -494 44 -501Q40 -480 23 -486M78 -520Q70 -484 56 -490Q50 -466 23 -462', '#cfc4dd66', 1.8);
  rr(328, 46, 60, 46, 5, '#7d5a3c'); c.fillStyle = '#4c352e'; c.fillRect(330, 62, 56, 4); rr(352, 58, 12, 13, 2, '#c79a4b', 2);
}
function flat() {
  // window with evening light, and a crooked picture
  c.save(); c.translate(0, 95);
  rr(272, -420, 104, 130, 6, '#fff4dc'); const g = c.createLinearGradient(0, -412, 0, -298); g.addColorStop(0, '#ffcf8a'); g.addColorStop(1, '#ff9d7a'); rr(281, -411, 86, 112, 2, g, 2);
  circ(338, -340, 15, '#fff2b8', 0); shape([[281, -299], [281, -330], [298, -330], [298, -346], [318, -346], [318, -322], [342, -322], [342, -336], [367, -336], [367, -299]], '#b9604f', 0); curve('M324 -411L324 -299M281 -355L367 -355', INK, 3); rr(266, -294, 116, 9, 3, '#fff4dc'); c.restore();
  c.save(); c.translate(70, -194); c.rotate(-.09); rr(-34, -42, 68, 84, 4, '#b8623c'); rr(-26, -34, 52, 68, 1, '#f3d9b0', 2); c.scale(.5, .5); c.translate(0, 14); ART.cat({}); c.restore();
}
const FIT = { pizza: 1.2, speaker: 1.4, popcorn: 1.5, printer: 1.15, stapler: 1.4, coffee: 1.9, jack: 1.45, gramophone: 1.3, mirror: 1.35, board: .8, laptop: 1.12, bottle: 1.35, cactus: 1.45, vacuum: 1.3 };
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
let drag = 0;                                              // seconds of slow motion left: sounds play at half speed and an octave down
function tone(f, f2, d, type = 'sine', v = .2, at = 0) {
  if (drag) { f /= 2; f2 /= 2; at *= 2; if (at >= drag) return; d = Math.min(d * 2, drag - at + .1); }
  if (!ac || muted || mode === 'demo') return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); if (tape) g.connect(tape); o.start(t); o.stop(t + d);
}
function hiss(d, f, v) {
  if (drag) { f /= 2; d = Math.min(d * 2, drag + .1); }
  if (!ac || muted || mode === 'demo') return; const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(ac.destination); if (tape) g.connect(tape); s.start();
}
let lastThud = 0;
// What each object is made of, on top of the common thud.
const LAND = {
  pizza(k) { hiss(.1, 900, .35 * k); }, speaker(k) { tone(110, 60, .25, 'sine', .3 * k); }, popcorn(k) { hiss(.14, 3400, .3 * k); },
  printer(k) { tone(300, 260, .12, 'square', .05 * k); hiss(.1, 1600, .3 * k); }, stapler(k) { tone(1500, 1100, .05, 'square', .06 * k); hiss(.03, 3500, .3 * k); }, coffee(k) { tone(980, 960, .2, 'sine', .11 * k); hiss(.1, 1200, .15 * k); },
  jack(k) { tone(300, 230, .1, 'triangle', .16 * k); tone(1400, 1380, .2, 'sine', .04 * k, .05); }, gramophone(k) { tone(230, 200, .15, 'triangle', .16 * k); tone(700, 680, .4, 'triangle', .05 * k); }, mirror(k) { tone(2600, 2560, .3, 'sine', .06 * k); tone(400, 340, .08, 'triangle', .12 * k); },
  toaster(k) { tone(1240, 1180, .3, 'square', .035 * k); tone(1870, 1800, .22, 'sine', .07 * k); },
  board(k) { tone(740, 700, .35, 'triangle', .09 * k); hiss(.08, 3000, .15 * k); },
  cat(k) { tone(420, 560, .13, 'sawtooth', .05 * k, .04); }, mail(k) { hiss(.12, 2600, .3 * k); }, takeaway(k) { hiss(.09, 700, .4 * k); },
  sponge(k) { tone(260, 520, .1, 'sine', .15 * k); hiss(.14, 500, .3 * k); }, oranges(k) { hiss(.12, 400, .5 * k); tone(170, 120, .1, 'sine', .2 * k, .06); },
  ball(k) { tone(150, 420, .16, 'sine', .28 * k); }, bottle(k) { tone(520, 490, .16, 'sine', .16 * k); hiss(.25, 5200, .1 * k); },
  bowl(k) { tone(2093, 2080, .5, 'sine', .08 * k); tone(3140, 3120, .3, 'sine', .04 * k); }, clock(k) { tone(1660, 1650, .4, 'sine', .08 * k); tone(1760, 1750, .3, 'sine', .06 * k, .06); },
  laptop(k) { hiss(.04, 2400, .4 * k); }, slab(k) { hiss(.05, 1500, .3 * k); }, vacuum(k) { tone(330, 300, .1, 'square', .05 * k); }, fan(k) { tone(880, 840, .12, 'square', .03 * k); hiss(.1, 1800, .15 * k); }, cactus(k) { tone(600, 380, .08, 'triangle', .14 * k); }, orange(k) { tone(240, 160, .07, 'sine', .15 * k); }
};
// Music: sneaky plucked notes that speed up and gain parts as the pile grows, and hold their breath when it wobbles.
const ROOTS = [110, 110, 87.31, 98], TUNE_NOTES = [0, 3, 7, 10, 7, 3, 5, 2, 0, 7, 12, 10, 7, 5, 3, 2];
let beat = 0, step8 = 0, tuneOff = false, played = 0;
function music() {
  if (!ac || ac.state !== 'running' || muted || tuneOff || mode !== 'play' || S.over) { beat = 0; return; }
  if (beat < ac.currentTime) { if (!beat) step8 = 0; beat = ac.currentTime + .05; }
  while (beat < ac.currentTime + .2) {
    const at = beat - ac.currentTime, h = -(S.top || 0) * CM / 100, i = step8 % 8, root = ROOTS[(step8 >> 3) % 4];
    const pluck = (f, d, v, type = 'triangle') => { tone(f, f * .995, d, type, v, at); played++; };
    if (S.danger) { pluck(root * 4 * (i % 2 ? 1.06 : 1), .09, .045); }
    else {
      if ([0, 3, 4, 7].includes(i)) pluck(root * (i === 3 || i === 7 ? 1.5 : 1), .2, .13);
      if (i === 2 || i === 6) { pluck(root * 2, .1, .05); pluck(root * 2 * (root === 110 ? 1.189 : 1.26), .1, .05); }
      if (h > .35 && (i % 2 || step8 % 16 === 10)) pluck(440 * 2 ** (TUNE_NOTES[step8 % 16] / 12), .13, .035, 'sine');
      if (h > .7 && i % 2) pluck(6200, .025, .02, 'square');
      if (h > 1.1 && i % 4 === 0) pluck(root / 2, .3, .16, 'sine');
    }
    step8++; beat += 60 / (92 + Math.min(h, 2.4) * 24) / 2;
  }
}
const snd = {
  thud(v, t) {
    if (performance.now() - lastThud < 60) return; lastThud = performance.now();
    const f = 320 / Math.sqrt(ITEMS[t]?.mass || 3) * rnd(.94, 1.06), k = Math.min(v / 3.5, 1);
    tone(f, f / 3, .16, 'triangle', .28 * k); LAND[t]?.(k);
  },
  beep() { tone(1320, 1320, .09, 'square', .05); tone(1320, 1320, .09, 'square', .05, .16); },
  lift(up, d) { tone(up ? 88 : 116, up ? 124 : 84, d + .05, 'sawtooth', .06); }, clunk() { tone(140, 60, .09, 'square', .07); hiss(.04, 700, .2); },
  bass() { tone(95, 38, .3, 'sine', .4); hiss(.05, 300, .3); }, corn() { tone(rnd(500, 900), 250, .05, 'square', .05); }, smash() { hiss(.4, 5200, .5); for (const f of [2100, 2900, 3700]) tone(f, f * .97, .35, 'sine', .06, rnd(0, .1)); },
  boing() { for (let i = 0; i < 6; i++) tone(i % 2 ? 420 : 180, i % 2 ? 180 : 420, .1, 'triangle', .2 - i * .025, i * .1); },
  weasel() { [523, 523, 587, 587, 659, 784, 659, 523].forEach((f, i) => tone(f, f * .99, .22, 'triangle', .11, i * .3)); },
  woo() { tone(420, 640, .45, 'sine', .07); tone(640, 380, .7, 'sine', .07, .42); }, burp() { tone(170, 70, .35, 'sawtooth', .1); },
  rewind() { tone(300, 1300, .35, 'sawtooth', .06); hiss(.35, 2600, .2); },
  tick(i) { tone(700 + i * 120, 600 + i * 120, .05, 'square', .06); },
  pop() { tone(180, 900, .13, 'square', .16); tone(1500, 1300, .5, 'sine', .15, .05); },
  meow() { tone(520, 980, .16, 'sawtooth', .1, .08); tone(980, 380, .42, 'sawtooth', .1, .24); },
  ring() { for (let i = 0; i < 12; i++) tone(i % 2 ? 1900 : 1500, i % 2 ? 1900 : 1500, .07, 'square', .07, i * .075); },
  squeak() { tone(600, 1500, .18, 'triangle', .2); tone(1400, 500, .3, 'triangle', .15, .18); },
  bang() { hiss(.35, 700, .9); tone(140, 40, .4, 'square', .25); tone(900, 200, .9, 'sawtooth', .06, .2); },
  motor() { tone(90, 150, 1.2, 'sawtooth', .1); tone(150, 140, 3, 'sawtooth', .06, 1.1); },
  zap() { hiss(.3, 4000, .6); tone(110, 50, .9, 'sawtooth', .18); },
  paper() { hiss(.16, 3200, .4); }, fizz() { hiss(1.1, 5200, .3); }, bad() { tone(160, 60, .35, 'sawtooth', .16); },
  perfect(n) { const f = 523 * 2 ** (Math.min(n - 1, 7) * 2 / 12); tone(f, f, .18, 'triangle', .2); tone(f * 1.5, f * 1.5, .32, 'sine', .16, .08); },
  purr() { for (let i = 0; i < 14; i++) tone(58, 48, .06, 'sawtooth', .1, i * .075); },
  creak() { tone(210, 150, .5, 'sawtooth', .05); tone(160, 230, .5, 'sawtooth', .05, .45); },
  cheer() { [523, 659, 784].forEach((f, i) => tone(f, f * 1.02, .22, 'triangle', .16, i * .07)); hiss(.7, 2200, .12); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone(f, f, i === 3 ? .6 : .16, 'triangle', .2, i * .13)); },
  sad() { [392, 370, 349, 262].forEach((f, i) => tone(f, f * (i === 3 ? .8 : .99), i === 3 ? .7 : .22, 'triangle', .22, i * .24)); }
};
// Remember what was heard, so a clip can have its sound.
for (const k in snd) { const f = snd[k]; snd[k] = (...a) => { if (mode === 'play' && S && !clip) { S.noise.push({ t: S.t, k, a }); if (S.noise.length > 300) S.noise.shift(); } f(...a); }; }

const WEB_BUZZ = { hit: 12, good: 20, react: [30, 40, 60], bad: 80 };
const buzz = k => { if (mode !== 'play') return; if (native.on) return native.buzz(k); try { navigator.vibrate?.(WEB_BUZZ[k]); } catch {} };

// ---------- input ----------
let ptr = null;
const wx = e => Math.max(24, Math.min(376, (e.clientX - cv.getBoundingClientRect().left) / cv.clientWidth * 400));
cv.addEventListener('pointerdown', e => {
  if (replay) return endReplay();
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
  if (replay && !e.repeat) { e.preventDefault(); return endReplay(); }
  if (mode !== 'play' || !held) return; const d = { ArrowLeft: -8, ArrowRight: 8 }[e.key];
  if (d) { held.aim = 1; held.x = Math.max(24, Math.min(376, held.x + d)); } else if (e.key === 'ArrowUp') turn(); else if (e.key === ' ' || e.key === 'ArrowDown') { if (!e.repeat) release(); } else return;
  e.preventDefault();
});
$('play').onclick = () => { wake(); start(); };
$('daily').onclick = () => { wake(); const day = dayKey(); triesLeft(day) ? start(day) : dailyLabel(); };
$('again').onclick = () => { wake(); start(S.daily && triesLeft(S.daily) ? S.daily : undefined); };
$('room').onclick = () => { const all = Object.keys(ROOMS); room = all[(all.indexOf(room) + 1) % all.length]; store.set('tidy-room', room); wake(); demo(); };
$('teach').onclick = () => { for (const k in learned) delete learned[k]; store.set('tidy-learned', '{}'); wake(); start(); };
$('clipit').onclick = () => makeClip(); $('clipnext').onclick = () => { const i = (clip.i + 1) % S.scenes.length; closeClip(); makeClip(i); }; $('clipshare').onclick = shareClip; $('clipsave').onclick = saveClip; $('clipclose').onclick = closeClip;
addEventListener('keydown', e => { if (e.key === 'Escape' && clip) closeClip(); });
$('copy').onclick = copyResult; $('home').onclick = title;
for (const b of document.querySelectorAll('.album')) b.onclick = () => { opener = b; openAlbum(); };
let opener;
const shut = () => { $('album').hidden = true; opener?.focus(); };
$('close').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('album').hidden) shut(); });
const mute = () => $('mute').textContent = muted ? 'Sound off' : tuneOff ? 'Music off' : 'Sound on';
$('mute').onclick = () => {                                // on, then without music, then silent
  if (muted) muted = tuneOff = false; else if (tuneOff) muted = true; else tuneOff = true;
  store.set('tidy-mute', muted ? '1' : tuneOff ? 'm' : '0'); wake(); mute();
};

// Leaving the app: let go of whatever is being aimed and silence the sound. Drawing stops by itself.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (clip && !clip.done) closeClip(); ptr = null; ac?.suspend().catch(() => {}); } else { wakeUp = true; dailyLabel(); if (ac) wake(); }
});
let wakeUp = false;

// ---------- loop ----------
function size() { dpr = Math.min(devicePixelRatio || 1, 2.5); cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; H = 400 * cv.clientHeight / Math.max(cv.clientWidth, 1); const p = getComputedStyle($('safe')), u = 400 / Math.max(cv.clientWidth, 1); padT = parseFloat(p.paddingTop) * u || 0; padB = parseFloat(p.paddingBottom) * u || 0; if (S && !S.n) cam = 132 + padB - H; }
let last = 0, acc = 0, paused = false;
function follow(dt) { cam += (Math.min(132 + padB - H, (S.top || 0) - 370 - padT) - cam) * (1 - Math.exp(-dt * 4)); }
function frame(now) {
  requestAnimationFrame(frame); if (paused) return;
  if (wakeUp) { wakeUp = false; last = now; }
  const dt = Math.min((now - last) / 1000, .05); last = now;
  slow = Math.max(0, slow - dt); shake *= Math.exp(-dt * 9);
  if (tipT && (tipT = Math.max(0, tipT - dt)) === 0) $('tip').className = '';
  if (sayT && (sayT = Math.max(0, sayT - dt)) === 0) $('say').className = '';
  music();
  acc += replay || clip ? 0 : dt * (slow && !calm ? .35 : 1); while (acc > 1 / HZ) { acc -= 1 / HZ; tick(); }
  if (clip) return drawClip(dt);
  if (replay) {
    replay.at += dt * .5; const f = replay.film.find(f => f.t >= replay.at);
    if (f) { drawFilm(f); replayBadge(); return; }
    endReplay();
  }
  follow(dt);
  if (held && !held.aim) held.x = !learned.drag ? 200 : 200 + Math.sin((S.t - held.t0) * 1.7) * 105;
  render();
}
async function boot() { restore(await native.load(['tidy-best', 'tidy-mute', 'tidy-album', 'tidy-daily', 'tidy-room', 'tidy-best-office', 'tidy-best-attic', 'tidy-learned'])); demo(); size(); mute(); albumCount(); new ResizeObserver(size).observe(cv); requestAnimationFrame(t => { last = t; frame(t); }); }
return { boot, start, sprite, wary, get clip() { return clip; }, mendMp4, hint, learned, get replay() { return !!replay; }, get played() { return played; }, TUNE, follow, dailyOrder, daily, resultText, get pads() { return [padT, padB]; }, get sound() { return ac?.state; }, get ptr() { return ptr; }, spawn: make, release, turn, step(n) { while (n--) tick(); }, pause(v) { paused = v; }, deal,
  get S() { return S; }, get danger() { return S.danger; }, get held() { return held; }, get mode() { return mode; } };
})();
game.boot();
