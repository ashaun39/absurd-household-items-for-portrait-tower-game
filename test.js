const { chromium, devices } = require('playwright'), assert = require('assert'), http = require('http'), fs = require('fs');
(async () => {
  const srv = http.createServer((q, r) => { const f = 'site' + (q.url === '/' ? '/index.html' : q.url); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', f.endsWith('js') ? 'text/javascript' : 'text/html'); r.end(fs.readFileSync(f)); }).listen(0);
  const PART = process.argv[2]; const br = await chromium.launch(), ctx = await br.newContext({ ...devices['iPhone 13'] , defaultBrowserType: undefined }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(5000);
  p.on('pageerror', e => errs.push(e.message)); let bad = 0;
  const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) bad++; };
  await p.goto('http://localhost:' + srv.address().port + '/'); if (PART === 'look') { await p.waitForTimeout(1500); await p.screenshot({ path: 'test-output/1-intro.png' }); }
  let r;
  const run = (f, a) => p.evaluate(f, a);
  const scene = (list, n) => run(([list, n]) => { game.start(); game.pause(true); for (const [t, x, y, r, w] of list) { game.spawn(t, x, y, r); game.step(w || 60); } game.step(n); return { seen: Object.keys(game.S.seen), strikes: game.S.strikes, h: game.S.height, types: game.S.items.map(b => b.kind), xs: game.S.items.map(b => [b.kind, +b.angle.toFixed(2), b.position.x | 0, b.position.y | 0]) }; }, [list, n]);
  if (PART === 'rules') {
  for (const t of ['toaster', 'cat', 'fan', 'mail', 'oranges', 'bottle', 'board', 'laptop', 'takeaway', 'sponge', 'cactus', 'clock', 'bowl', 'vacuum']) { const r = await scene([[t, 200, -70]], 960); ok(t + ' rests on table alone', r.strikes === 0 && r.types.length === 1, JSON.stringify(r.xs)); }
  r = await scene([['toaster', 200, -30], ['cat', 200, -90]], 1200); ok('toaster launches cat, no strike', r.seen.includes('cat') && !r.strikes, JSON.stringify(r));
  r = await scene([['toaster', 200, -45, 1], ['cat', 200, -110]], 600); ok('sideways toaster is safe', !r.seen.length && r.types.length === 2, JSON.stringify(r));
  r = await scene([['mail', 200, -15], ['fan', 200, -75]], 600); ok('fan strips mail', r.seen.includes('mail') && !r.types.includes('mail'), JSON.stringify(r));
  r = await scene([['board', 200, -10], ['oranges', 200, -45]], 200); ok('oranges bowl', r.seen.includes('bowl'), JSON.stringify(r.types));
  r = await scene([['laptop', 200, -30], ['bottle', 180, -50]], 400); ok('bottle kills laptop', r.seen.includes('leak') && r.types.includes('slab'), JSON.stringify(r));
  r = await scene([['board', 200, -12], ['cat', 200, -50], ['laptop', 200, -100]], 700); ok('three item tower stands', !r.strikes && r.h > .2, JSON.stringify(r));
  const R = async (n, key, list, steps, more = () => true) => { r = await scene(list, steps); ok(n, r.seen.includes(key) && !r.strikes && more(r), JSON.stringify(r)); };
  await R('sponge drips on laptop', 'drip', [['laptop', 200, -30], ['sponge', 185, -30]], 300, r => r.types.includes('slab'));
  await R('greasy bottle slides', 'puck', [['takeaway', 200, -25], ['bottle', 200, -95]], 900);
  await R('cactus bursts ball', 'bang', [['cactus', 200, -40], ['ball', 200, -110]], 500, r => !r.types.includes('ball'));
  await R('cactus juices oranges', 'juice', [['oranges', 200, -22], ['cactus', 200, -85]], 300, r => !r.types.includes('oranges'));
  await R('alarm wakes cat', 'alarm', [['clock', 160, -30], ['cat', 215, -25]], 900, r => !r.types.includes('cat'));
  await R('cat rides vacuum off the table', 'ride', [['vacuum', 200, -12], ['cat', 200, -45]], 1100, r => !r.types.length);
  await R('bowl trips the lights', 'dark', [['toaster', 200, -28], ['bowl', 200, -80]], 100);
  r = await scene([['toaster', 200, -28], ['bowl', 200, -80]], 900); ok('blown toaster never pops', r.types.length === 2 && !r.strikes, JSON.stringify(r));
  await R('sponge swells', 'swell', [['sponge', 200, -14], ['bowl', 200, -55]], 500);
  }
  if (PART === 'play') {
  await p.click('#intro .album'); ok('album opens empty', await p.evaluate(() => document.querySelectorAll('#cards li').length === 12 && !document.querySelector('#cards .on'))); await p.click('#close');
  ok('score panel hidden on title', !(await p.isVisible('#hud')));
  r = await scene([['cat', 20, 0], ['mail', 380, 0], ['board', 600, 0]], 600); ok('three on floor ends run', r.strikes === 3); ok('end card shown', await p.isVisible('#end'));
  await run(() => game.pause(false)); await p.screenshot({ path: 'test-output/2-end.png' });
  await p.click('#again'); ok('retry resets', await run(() => game.S.strikes === 0 && game.S.height === 0 && !!game.held));
  await p.touchscreen.tap(200, 400); ok('tap turns, does not drop', await run(() => game.held && (game.held.turns === 1) && !game.S.items.length));
  await p.mouse.move(100, 400); await p.mouse.down(); await p.mouse.move(195, 420, { steps: 5 }); ok('drag aims', await run(() => Math.abs(game.held.x - 200) < 3)); await p.mouse.up(); ok('release drops', await run(() => !game.held && game.S.items.length === 1));
  await p.waitForTimeout(1800); ok('next item dealt', await run(() => !!game.held));
  await scene([['toaster', 200, -30], ['cat', 200, -90]], 600); await p.reload(); await p.click('#intro .album');
  ok('album remembers after reload', await p.evaluate(() => document.querySelectorAll('#cards .on').length === 1));
  await p.evaluate(() => localStorage.setItem('tidy-album', '{broken')); await p.reload(); ok('damaged save still loads', await p.isVisible('#play') && !errs.length);
  }
  if (PART === 'bot') {
  // crude player: drops at table centre, avoiding upright toasters
  const hs = await run(() => { const out = []; for (let g = 0; g < 12; g++) { game.start(); game.pause(true); let n = 0; while (!game.S.over && n < 60) { if (game.held) { if (game.held.kind === 'toaster') game.turn(); game.held.x = 200 + (Math.random() - .5) * 24; game.release(); n++; } game.step(160); } out.push([n, +game.S.height.toFixed(2), Object.keys(game.S.seen).length]); } return out; });
  console.log('bot [drops,height,reactions]', JSON.stringify(hs));
  }
  if (PART === 'look') {
  await run(() => { game.start(); game.pause(true); for (const [t, x, y, r] of [['board', 200, -12], ['cat', 200, -50], ['laptop', 195, -100], ['toaster', 190, -110, 0], ['fan', 190, -180]]) { game.spawn(t, x, y, r); game.step(100); } game.pause(false); }); await p.waitForTimeout(500); await p.screenshot({ path: 'test-output/3-play.png' });
  await p.waitForTimeout(1200); await p.screenshot({ path: 'test-output/4-later.png' });
  for (const [n, list, steps] of [['a', [['vacuum', 200, -12], ['cat', 200, -45], ['cactus', 215, -100]], 60], ['b', [['toaster', 200, -28], ['bowl', 200, -80]], 40], ['c', [['clock', 135, -30], ['ball', 200, -35], ['takeaway', 265, -25]], 30], ['d', [['sponge', 200, -14], ['bowl', 200, -55]], 160]]) {
    await scene(list, steps); await run(() => { game.deal(); game.pause(false); }); await p.waitForTimeout(120); await run(() => game.pause(true)); await p.waitForTimeout(400); await p.screenshot({ path: 'test-output/6-' + n + '.png' }); await run(() => game.pause(false)); }
  await scene([['cat', 20, 0], ['mail', 380, 0], ['board', 600, 0], ['toaster', 200, -30]], 600); await p.waitForTimeout(100); await p.screenshot({ path: 'test-output/7-end.png' });
  await p.click('#end .album'); await p.waitForTimeout(200); await p.screenshot({ path: 'test-output/8-album.png' }); await p.click('#close');
  await p.setViewportSize({ width: 720, height: 800 }); await p.waitForTimeout(500); await p.screenshot({ path: 'test-output/5-pane.png' });
  }
  ok('no page errors', !errs.length, errs.join('|')); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
