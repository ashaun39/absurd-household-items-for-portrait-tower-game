const { chromium, devices } = require('playwright'), assert = require('assert'), http = require('http'), fs = require('fs');
(async () => {
  const srv = http.createServer((q, r) => { const f = 'site' + (q.url === '/' ? '/index.html' : q.url); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', { js: 'text/javascript', html: 'text/html', woff2: 'font/woff2' }[f.split('.').pop()]); r.end(fs.readFileSync(f)); }).listen(0);
  const PART = process.argv[2]; const br = await chromium.launch(), ctx = await br.newContext({ ...devices['iPhone 13'] , defaultBrowserType: undefined }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(5000);
  p.on('pageerror', e => errs.push(e.message)); let bad = 0;
  const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) bad++; };
  await p.goto('http://localhost:' + srv.address().port + '/'); if (PART === 'look') { await p.waitForTimeout(1500); await p.screenshot({ path: 'test-output/1-intro.png' }); }
  let r;
  const run = (f, a) => p.evaluate(f, a);
  const scene = (list, n) => run(([list, n]) => { game.start(); game.pause(true); for (const [t, x, y, r, w] of list) { game.spawn(t, x, y, r); game.step(w || 60); } game.step(n); return { seen: Object.keys(game.S.seen), strikes: game.S.strikes, h: game.S.height, types: game.S.items.map(b => b.kind), xs: game.S.items.map(b => [b.kind, +b.angle.toFixed(2), b.position.x | 0, b.position.y | 0]) }; }, [list, n]);
  if (PART === 'rules') {
  for (const t of ['toaster', 'cat', 'fan', 'mail', 'oranges', 'bottle', 'board', 'laptop', 'takeaway', 'sponge', 'cactus', 'clock', 'bowl', 'vacuum']) { const r = await scene([[t, 200, -70]], 960); ok(t + ' rests on table alone', r.strikes === 0 && r.types.length === 1, JSON.stringify(r.xs)); }
  
  r = await scene([['toaster', 200, -45, 1], ['cat', 200, -110]], 600); ok('sideways toaster is safe', !r.seen.length && r.types.length === 2, JSON.stringify(r));
  r = await scene([['mail', 200, -15], ['fan', 200, -75]], 600); ok('fan strips mail', r.seen.includes('mail') && !r.types.includes('mail'), JSON.stringify(r));
  r = await scene([['board', 200, -10], ['oranges', 200, -45]], 200); ok('oranges bowl', r.seen.includes('bowl'), JSON.stringify(r.types));
  r = await scene([['laptop', 200, -30], ['bottle', 180, -50]], 400); ok('bottle kills laptop', r.seen.includes('leak') && r.types.includes('slab'), JSON.stringify(r));
  r = await scene([['board', 200, -12], ['cat', 200, -50], ['laptop', 200, -100]], 700); ok('three item tower stands', !r.strikes && r.h > .2, JSON.stringify(r));
  const R = async (n, key, list, steps, more = () => true) => { let good = 0; for (let i = 0; i < 12; i++) { const q = await scene(list, steps); if (q.seen.includes(key) && !q.strikes && more(q)) good++; else r = q; } ok(n + ' ' + good + '/12', good === 12, good < 12 ? JSON.stringify(r) : ''); };
  await R('toaster launches cat', 'cat', [['toaster', 200, -30], ['cat', 200, -90]], 1200);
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
  await p.click('#intro .album'); ok('album opens empty', await p.evaluate(() => document.querySelectorAll('#cards li').length === 22 && !document.querySelector('#cards .on'))); await p.click('#close');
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
  if (PART === 'app') {   // stand-in for the iPhone: same bridge calls, fake phone behind them
    const phone = await br.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), a = await phone.newPage(), out = [];
    a.on('pageerror', e => errs.push(e.message)); a.on('request', q => { if (!/^(http:.*localhost|data:|blob:)/.test(q.url())) out.push(q.url()); });
    await a.addInitScript(() => {
      window.calls = []; const db = { 'tidy-best': '1.25', 'tidy-album': '{"cat":2}' }, m = n => ({ name: n, rtype: 'promise' });
      window.webkit = { messageHandlers: { bridge: {} } };
      window.Capacitor = { PluginHeaders: [{ name: 'Preferences', methods: ['get', 'set'].map(m) }, { name: 'Haptics', methods: ['impact', 'notification'].map(m) }],
        nativePromise: async (p, f, o) => { calls.push([p, f, o]); if (window.dead) return new Promise(() => {}); if (f === 'get') return { value: db[o.key] ?? null }; } };
    });
    const cdp = await phone.newCDPSession(a); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
    await a.goto('http://localhost:' + srv.address().port + '/'); await a.waitForFunction(() => game.S); await a.waitForTimeout(300);
    ok('notch and home bar measured', await a.evaluate(() => game.pads[0] > 55 && game.pads[1] > 30), JSON.stringify(await a.evaluate(() => game.pads)));
    await a.screenshot({ path: 'test-output/9-app-intro.png' });
    ok('album restored from phone', (await a.textContent('#intro .count')) === '1/22');
    await a.click('#play'); ok('best restored from phone', (await a.textContent('#best')) === 'Best 1.25 m');
    ok('score clears the notch', (await a.locator('#height').boundingBox()).y >= 59);
    await a.evaluate(() => { game.pause(true); game.spawn('toaster', 200, -230); game.step(160); game.spawn('cat', 200, -90); game.step(700); game.spawn('mail', 600, 0); game.step(200); game.pause(false); });
    const calls = await a.evaluate(() => calls.filter(c => c[1] !== 'get').map(c => c[1] + ':' + (c[2].style || c[2].type || c[2].key)));
    ok('phone vibrates for thud, reaction and strike', ['impact:LIGHT', 'impact:HEAVY', 'notification:ERROR'].every(k => calls.includes(k)), JSON.stringify(calls)); ok('album saved to phone', calls.includes('set:tidy-album'));
    await a.waitForTimeout(100); await a.screenshot({ path: 'test-output/9-app-play.png' });
    ok('sound running', await a.evaluate(() => game.sound === 'running'));
    const hide = v => a.evaluate(v => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await a.mouse.move(100, 400); await a.mouse.down(); await hide(true); await a.waitForTimeout(150); ok('leaving the app silences it and lets go', await a.evaluate(() => game.sound === 'suspended' && !game.ptr));
    await hide(false); await a.waitForTimeout(150); ok('coming back resumes sound', await a.evaluate(() => game.sound === 'running'));
    ok('nothing loaded from the internet', !out.length, out.join());
    await a.addInitScript(() => { window.dead = true; }); await a.reload(); await a.waitForFunction(() => game.S, null, { timeout: 4000 }); ok('starts even if phone storage never answers', true);
    await a.setViewportSize({ width: 375, height: 667 }); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0 } }); await a.click('#play');
    await a.evaluate(() => { game.pause(true); for (const k of ['cat','mail','bowl','leak','drip','puck','bang','juice']) game.S.seen[k] = 1; for (const x of [600, 700, 800]) { game.spawn('mail', x, 0); game.step(80); } game.step(400); });
    await a.locator('#again').scrollIntoViewIfNeeded(); await a.waitForTimeout(200); await a.screenshot({ path: 'test-output/9-app-small.png' }); await a.click('#again'); ok('retry reachable on a small phone after eight disasters', await a.isHidden('#end'));
  }
  if (PART === 'daily') {
    const url = 'http://localhost:' + srv.address().port + '/', DAY = async (g, d) => { await g.clock.setFixedTime(new Date(d)); };
    const fresh = async (d, zone) => { const g = await (await br.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, timezoneId: zone || 'Europe/London', permissions: ['clipboard-read', 'clipboard-write'] })).newPage(); g.setDefaultTimeout(5000); g.on('pageerror', e => errs.push(e.message)); await DAY(g, d); await g.goto(url); await g.waitForFunction(() => game.S); return g; };
    const order = g => g.evaluate(() => [game.held.kind, ...game.S.deck]);
    const play = (g, n, x) => g.evaluate(([n, x]) => { game.pause(true); for (let i = 0; i < n && !game.S.over; i++) { if (!game.held) game.step(150); if (!game.held) break; if (game.held.kind === 'toaster') game.turn(); game.held.x = x; game.release(); game.step(150); } game.step(500); return { strikes: game.S.strikes, h: game.S.height, n: game.S.n, over: game.S.over }; }, [n, x]);
    const g = await fresh('2027-01-04T10:00:00Z'); ok('title offers three tries', (await g.textContent('#dailynote')) === '4 Jan, 3 tries left', await g.textContent('#dailynote'));
    await g.click('#daily'); const one = await order(g); ok('all 15 objects once each', one.length === 15 && new Set(one).size === 15, one.join());
    const far = await fresh('2027-01-04T20:00:00Z', 'America/New_York'); await far.click('#daily'); ok('same order on another phone', String(await order(far)) === String(one));
    ok('orders differ across a year', await g.evaluate(() => new Set(Array.from({ length: 365 }, (_, i) => String(game.dailyOrder('d' + i)))).size === 365));
    await g.evaluate(() => 0); ok('looking does not use a try', await g.evaluate(() => game.daily.tries === 0));
    r = await play(g, 3, 376); ok('dropping off the edge ends a try', r.over && r.strikes === 3, JSON.stringify(r)); await g.waitForSelector('#end:not([hidden])'); ok('end card counts tries', /2 tries left/.test(await g.textContent('#record')), await g.textContent('#record'));
    await g.click('#again'); ok('second try has the same order', String(await order(g)) === String(one)); await play(g, 4, 200); const b = await g.evaluate(() => game.daily.best); ok('best saved during the try', b > .1, b);
    await g.reload(); await g.waitForFunction(() => game.S); ok('closing mid-try keeps best and uses the try', await g.evaluate(b => game.daily.best >= b, b) && /1 try left/.test(await g.textContent('#dailynote')), await g.textContent('#dailynote'));
    await g.click('#daily'); await play(g, 1, 200); await DAY(g, '2027-01-05T00:01:00Z'); await play(g, 6, 376); await g.waitForSelector('#end:not([hidden])'); ok('try over midnight stays on its day', await g.evaluate(() => game.daily.day === '2027-01-04' && game.daily.tries === 3));
    await DAY(g, '2027-01-04T23:00:00Z'); ok('out of tries offers free play', (await g.textContent('#again')) === 'Tidy for fun'); await g.click('#copy'); await g.waitForFunction(() => document.getElementById('copy').textContent !== 'Copy result');
    const text = await g.evaluate(() => navigator.clipboard.readText()); ok('result copied', /^Tidying Up, 4 January\n\d\.\d\d m, best of 3 tries\n/.test(text), JSON.stringify(text));
    await g.evaluate(() => game.pause(false)); await g.screenshot({ path: 'test-output/10-daily-end.png' });
    await g.click('#home'); ok('title locks until tomorrow', await g.isDisabled('#daily'), await g.textContent('#dailynote')); await g.waitForTimeout(200); await g.screenshot({ path: 'test-output/10-daily-locked.png' });
    await DAY(g, '2027-01-05T09:00:00Z'); await g.reload(); await g.waitForFunction(() => game.S); await g.click('#daily'); ok('new day, new order', String(await order(g)) !== String(one)); await play(g, 1, 200); ok('streak grows', await g.evaluate(() => game.daily.streak === 2 && game.daily.tries === 1));
    await DAY(g, '2027-01-08T09:00:00Z'); await g.reload(); await g.waitForFunction(() => game.S); await g.click('#daily'); await play(g, 1, 200); ok('missed days reset the streak', await g.evaluate(() => game.daily.streak === 1));
    // using every object ends the run by itself; excuse the floor so luck does not matter
    r = await g.evaluate(() => { game.start('2027-01-09'); game.pause(true); let n = 0; while (!game.S.over && n < 40) { if (game.held) { game.held.x = 200; game.release(); game.S.items.at(-1).excused = 1; } game.step(150); n++; } game.step(200); return { n: game.S.n, strikes: game.S.strikes, over: game.S.over }; }); await g.waitForSelector('#end:not([hidden])');
    ok('last object ends the run', r.over && r.n === 15 && r.strikes < 3 && (await g.textContent('#verdict')) === 'Everything is on the table.', JSON.stringify(r));
    await g.evaluate(() => localStorage.setItem('tidy-daily', '{"day":5,"seen":"x"')); await g.reload(); ok('damaged daily save still loads', await g.isEnabled('#daily'));
    for (const [w, h] of [[320, 568], [375, 667], [390, 844]]) { await g.setViewportSize({ width: w, height: h }); await g.waitForTimeout(150); await g.screenshot({ path: `test-output/10-title-${w}.png` }); }
    await g.click('#daily'); await g.evaluate(() => game.pause(false)); await g.waitForTimeout(200); await g.screenshot({ path: 'test-output/10-daily-play.png' });
  }
  if (PART === 'skill') {
    const drop = (list, after = 200) => run(([list, after]) => { game.start(); game.pause(true); const out = []; for (const [k, x, t] of list) { if (!game.held) game.deal(); Object.assign(game.held, { kind: k, x, turns: t || 0, flip: false }); game.release(); game.step(after); out.push(game.S.perfects); } const S = game.S; return { out, combo: S.combo, locks: S.locks.length, strikes: S.strikes, purr: S.items.some(b => b.purr), kinds: S.items.map(b => b.kind), seen: Object.keys(S.seen), broke: !!S.broke }; }, [list, after]);
    r = await drop([['board', 200], ['laptop', 200], ['vacuum', 203]]); ok('centred drops are perfect and set solid', r.out.join() === '1,2,3' && r.combo === 3 && r.locks >= 2, JSON.stringify(r));
    r = await drop([['board', 200], ['sponge', 225], ['mail', 225]]); ok('off-centre is not perfect, next centred one is', r.out.join() === '1,1,2' && r.combo === 1, JSON.stringify(r));
    r = await drop([['vacuum', 200, 1], ['laptop', 200, 2]]); ok('no crash on odd angles', r.kinds.length >= 1);
    r = await drop([['board', 200], ['cat', 212]]); ok('gently placed cat purrs', r.purr, JSON.stringify(r)); r = await drop([['board', 200], ['cat', 200, 2]]); ok('upside-down cat does not', !r.purr);
    r = await drop([['board', 200], ['toaster', 200], ['cat', 200]], 520); ok('a locked cat still launches', r.seen.includes('cat') && !r.strikes, JSON.stringify(r));
    // same shove with and without a lock
    const shove = lock => run(lock => { game.TUNE.lock = lock; game.start(); game.pause(true); for (const k of ['board', 'sponge']) { if (!game.held) game.deal(); Object.assign(game.held, { kind: k, x: 200, turns: 0 }); game.release(); game.step(200); } const s = game.S.items[1], x = s.position.x - game.S.items[0].position.x; Matter.Body.setVelocity(s, { x: 2.4, y: 0 }); game.step(200); game.TUNE.lock = .5; return Math.abs(s.position.x - game.S.items[0].position.x - x); }, lock);
    const [held, loose] = [await shove(.5), await shove(0)]; ok('a perfect drop resists a shove', held < loose / 2, held.toFixed(1) + ' vs ' + loose.toFixed(1));
    r = await run(() => { game.start(); game.pause(true); game.spawn('laptop', 200, -30); game.step(100); game.S.reactAt = game.S.t; game.spawn('mail', 600, 80); game.step(60); const a = game.S.strikes; game.step(400); game.spawn('mail', 600, 80); game.step(60); return [a, game.S.strikes]; }); ok('falls just after a disaster are forgiven', r.join() === '0,1', r.join());
    r = await scene([['board', 600, 80], ['oranges', 600, 40], ['mail', 900, 80]], 200); ok('floor objects cannot react or earn forgiveness', !r.seen.length && r.strikes === 3, JSON.stringify(r));
    r = await run(() => { game.start(); game.pause(true); for (const y of [-20, -60, -100, -140]) { game.spawn('sponge', 200, y); game.step(120); } Matter.Body.setAngularVelocity(game.S.items[3], .06); let d = 0; for (let i = 0; i < 700; i++) { game.step(1); if (game.danger) d = 1; } return { d, saves: game.S.saves }; }); ok('a wobble that holds is a close call', r.d && r.saves === 1, JSON.stringify(r));
    await run(() => { game.start(); game.pause(true); for (let i = 0; i < 9; i++) { const t = game.spawn('toaster', 200, -28 - i * 52, 0); t.fuse = 1; } game.step(500); }); r = await run(() => ({ broke: game.S.broke, h: game.S.height, s: game.S.strikes })); ok('tall pile smashes the ceiling', r.broke, JSON.stringify(r));
    r = await run(() => { const h = game.S.height; game.start(); return [h, !!game.S.broke]; }); ok('ceiling is mended for the next run', !r[1]);
    await p.setViewportSize({ width: 390, height: 844 });
    await run(() => { game.start(); game.pause(true); for (const [k, x] of [['board', 200], ['laptop', 200], ['vacuum', 200]]) { if (!game.held) game.deal(); Object.assign(game.held, { kind: k, x, turns: 0 }); game.release(); game.step(k === 'vacuum' ? 118 : 200); } if (!game.held) game.deal(); game.pause(false); }); await p.waitForTimeout(200); await p.screenshot({ path: 'test-output/11-perfect.png' });
    await run(() => { game.pause(true); game.start(); for (let i = 0; i < 7; i++) { const t = game.spawn('toaster', 200, -28 - i * 52, 0); t.fuse = 1; } let n = 0; while (!game.S.broke && n++ < 900) game.step(1); game.step(25); for (let i = 0; i < 40; i++) game.follow(.05); game.pause(false); }); await p.waitForTimeout(150); await p.screenshot({ path: 'test-output/11-ceiling.png' });
  }
  if (PART === 'alive') {
    r = await run(() => { game.start(); game.pause(true); const b = game.spawn('sponge', 200, -150); let max = 0; for (let i = 0; i < 90; i++) { game.step(1); max = Math.max(max, Math.abs(b.sq)); } game.step(240); return [max, Math.abs(b.sq)]; }); ok('objects squash on landing, then settle', r[0] > .04 && r[0] <= .3 && r[1] < .004, r.join());
    r = await run(() => { game.start(); game.pause(true); const b = game.spawn('cat', 200, -30); game.step(100); game.held.kind = 'mail'; const a = game.wary(b); game.held.kind = 'clock'; return [a, game.wary(b)]; }); ok('cat worries about the alarm clock, not the mail', r.join() === 'false,true', r.join());
    await run(() => game.pause(false)); await p.waitForTimeout(150); await p.screenshot({ path: 'test-output/12-wary.png' });
    const collapse = () => run(() => { game.start(); game.pause(true); for (let i = 0; i < 6; i++) { game.spawn('board', 200, -20 - i * 50); game.spawn('vacuum', 200, -40 - i * 50); } game.step(260); game.pause(false); for (const b of game.S.items) Matter.Body.setVelocity(b, { x: -b.position.y / 45 + 3, y: 0 }); });
    await collapse(); await p.waitForFunction(() => game.S.over); await p.waitForFunction(() => game.replay, null, { timeout: 5000 }); ok('a real collapse is replayed', true); await p.waitForTimeout(700); await p.screenshot({ path: 'test-output/12-replay.png' }); ok('card waits for the replay', await p.isHidden('#end'));
    const t0 = Date.now(); await p.waitForSelector('#end:not([hidden])', { timeout: 9000 }); ok('replay ends by itself', !(await run(() => game.replay)), ((Date.now() - t0) / 1000 + .7).toFixed(1) + ' s');
    await collapse(); await p.waitForFunction(() => game.replay, null, { timeout: 7000 }); await p.touchscreen.tap(200, 500); ok('tap skips the replay', await p.isVisible('#end') && !(await run(() => game.replay)));
    await run(() => { game.start(); for (const x of [600, 700, 800]) game.spawn('mail', x, 60); }); await p.waitForSelector('#end:not([hidden])'); ok('simple misses are not replayed', !(await run(() => game.replay)));
    await p.click('#again'); await p.waitForTimeout(700); const n1 = await run(() => game.played); ok('music plays', n1 > 2, n1);
    await p.click('#mute'); ok('first press stops only the music', (await p.textContent('#mute')) === 'Music off'); await p.waitForTimeout(300); const n2 = await run(() => game.played); await p.waitForTimeout(500); ok('music stays off', (await run(() => game.played)) === n2);
    await p.click('#mute'); ok('second press is silent', (await p.textContent('#mute')) === 'Sound off'); await p.reload(); await p.click('#play'); ok('choice remembered', (await p.textContent('#mute')) === 'Sound off'); await p.click('#mute'); ok('third press is all on', (await p.textContent('#mute')) === 'Sound on');
    const quiet = await (await br.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 700 } })).newPage(); quiet.on('pageerror', e => errs.push(e.message)); await quiet.goto('http://localhost:' + srv.address().port + '/'); await quiet.waitForFunction(() => game.S);
    ok('reduced motion: no squash', await quiet.evaluate(() => { game.start(); game.pause(true); const b = game.spawn('sponge', 200, -150); let m = 0; for (let i = 0; i < 90; i++) { game.step(1); m = Math.max(m, Math.abs(b.sq)); } return m === 0; }));
r = await run(() => { game.start(); game.pause(true); for (let i = 0; i < 24; i++) game.spawn(['board', 'vacuum'][i % 2], 200, -20 - i * 26); game.step(300); const n0 = game.S.items.length, t = performance.now(); game.step(480); return [(performance.now() - t) / 240, Math.min(n0, game.S.items.length)]; }); ok('a 20-object pile leaves time to spare at 60 frames a second', r[0] < 6 && r[1] >= 20, r[0].toFixed(2) + ' ms a frame with ' + r[1]);
  }
  if (PART === 'office') {
    const ORDER = 'laptop,oranges,sponge,bowl,clock,pizza,bottle,stapler,mail,popcorn,cat,vacuum,board,fan,ball|laptop,sponge,mirror,pizza,cat,coffee,board,oranges,takeaway,bottle,ball,cactus,speaker,mail,fan'; ok('daily order has not changed', await run(() => game.dailyOrder('2026-12-30').join() + '|' + game.dailyOrder('2027-01-04').join()) === ORDER, await run(() => game.dailyOrder('2026-12-30').join() + '|' + game.dailyOrder('2027-01-04').join()));
    await p.waitForTimeout(1300); await p.click('#room'); ok('room button switches', (await p.textContent('#room')) === 'Room: Office' && await run(() => game.S.room === 'office')); await p.waitForTimeout(1900); await p.screenshot({ path: 'test-output/13-title.png' });
    await p.reload(); ok('room remembered', (await p.textContent('#room')) === 'Room: Office');
    r = await run(() => { game.start(); game.pause(true); game.step(300); game.spawn('board', 200, -12); game.step(120); game.spawn('vacuum', 200, -40); const h = [], lift = [], tilt = []; let warned = 0, early = 0; for (let i = 0; i < 2600; i++) { game.step(1); const d = game.S.desk; if (d.warn && !d.moves.length) warned++; if (d.moves.length && !warned) early = 1; h.push(game.S.height); lift.push(d.lift); tilt.push(Math.abs(d.tilt)); } return { up: Math.min(...lift), end: Math.max(...lift.slice(-1300)), tilt: Math.max(...tilt), warned, early, h: Math.max(...h), strikes: game.S.strikes, n: game.S.items.filter(b => !b.floor).length, danger: game.S.saves }; });
    ok('desk rises, leans and comes back, with a warning', r.up === -70 && r.end === 0 && r.tilt > .03 && r.warned > 100 && !r.early, JSON.stringify(r)); ok('a tidy pile rides it, with no free height', r.n === 2 && !r.strikes && r.h > .1 && r.h < .16, r.h);
    r = await run(() => { game.start(); game.pause(true); for (const k of ['board', 'vacuum']) { if (!game.held) game.deal(); Object.assign(game.held, { kind: k, x: 200, turns: 0 }); game.release(); game.step(180); } const locks = game.S.locks.length; let far = 0; for (let i = 0; i < 1400; i++) { game.step(1); for (const b of game.S.items) far = Math.max(far, Math.abs(b.position.x - 200)); } return { locks, after: game.S.locks.length, far }; }); ok('perfect drops stay locked to a leaning desk', r.locks === 2 && r.after === 2 && r.far < 8, JSON.stringify(r));
    const jolted = lock => run(lock => { game.TUNE.lock = lock; let slip = 0; for (let g = 0; g < 8; g++) { game.start(); game.pause(true); game.S.desk.next = 1e9; for (const k of ['board', 'vacuum', 'sponge', 'mail', 'vacuum']) { if (!game.held) game.deal(); Object.assign(game.held, { kind: k, x: 200, turns: 0 }); game.release(); game.step(200); } game.S.desk.next = game.S.t + 1.3; game.step(2000); for (const b of game.S.items) slip += b.floor ? 100 : Math.abs(b.position.x - 200); slip += (5 - game.S.items.length) * 100; } game.TUNE.lock = .5; return slip / 40; }, lock);
    const [tight, loose] = [await jolted(.5), await jolted(0)]; ok('a perfect pile rides the jolts better than a loose one', tight < loose / 2, tight.toFixed(1) + ' vs ' + loose.toFixed(1) + ' units of slip per object');
    let good = 0; for (let i = 0; i < 12; i++) { r = await run(() => { game.start(); game.pause(true); game.spawn('cat', 200, -30); game.step(100); let y = 0; for (let i = 0; i < 400; i++) { game.step(1); y = Math.min(y, game.S.desk.lift); } return { seen: Object.keys(game.S.seen), y, strikes: game.S.strikes, rest: game.S.desk.lift }; }); if (r.seen.join() === 'desk' && r.y <= -21 && !r.strikes && r.rest === 0) good++; } ok('cat on the desk presses the button ' + good + '/12', good === 12, JSON.stringify(r));
    r = await scene([['board', 200, -12], ['cat', 200, -45]], 300); ok('cat on something else does not', !r.seen.includes('desk'));
    await run(() => { game.start(); game.pause(true); for (const [k, y] of [['board', -12], ['vacuum', -34], ['toaster', -80], ['sponge', -130]]) { const b = game.spawn(k, 200, y); b.fuse = 1; game.step(70); } while (!(game.S.desk.moves.length && game.S.desk.tilt && Math.abs(game.S.desk.tilt) > .035)) game.step(1); for (let i = 0; i < 30; i++) game.follow(.1); game.pause(false); }); await p.waitForTimeout(120); await p.screenshot({ path: 'test-output/13-office.png' });
    r = await run(() => { game.start('2026-12-30'); return game.S.room; }); ok('daily is always in the flat', r === 'flat');
    r = await run(() => { game.start(); game.pause(true); game.spawn('vacuum', 200, -12); game.step(200); for (const x of [600, 700, 800]) game.spawn('mail', x, 60); game.step(500); return [localStorage['tidy-best'], localStorage['tidy-best-office']]; }); ok('office keeps its own best', !r[0] && +r[1] > .05, r.join()); ok('end card names the room', /office best/.test(await p.textContent('#record')));
    await run(() => game.pause(false)); await p.click('#home'); await p.click('#room'); await p.click('#room'); ok('and back to the flat', await run(() => game.S.room === 'flat')); await p.evaluate(() => localStorage.setItem('tidy-room', 'toString')); await p.reload(); ok('damaged room save falls back', (await p.textContent('#room')) === 'Room: Flat');
    await run(() => { game.start(); game.pause(true); game.spawn('cat', 200, -30); game.step(2400); }); ok('flat table never moves', await run(() => game.S.desk.lift === 0 && !game.S.seen.desk));
   
  }
  if (PART === 'attic') {
    await p.click('#room'); await p.click('#room'); ok('room button reaches the attic', (await p.textContent('#room')) === 'Room: Attic' && await run(() => game.S.room === 'attic')); await p.waitForTimeout(2600); await p.screenshot({ path: 'test-output/14-title.png' });
    const visit = (list, drop) => run(([list, drop]) => { game.start(); game.pause(true); const G = game.S.ghost; G.next = 1e9; for (const [k, y] of list) { game.spawn(k, 200, y); game.step(140); } const h0 = game.S.height; G.next = game.S.t; let up = 0, came = 0, held = 0, b, y0; for (let i = 0; i < 1100; i++) { game.step(1); if (G.state === 'come') came++; if (G.state === 'hold') { if (!held++) { b = G.b; y0 = b.position.y; } up = Math.max(up, y0 - b.position.y); if (drop && held === 200) { game.held || game.deal(); Object.assign(game.held, { kind: 'mail', x: b.position.x, turns: 0 }); game.release(); } } else if (held && G.next < game.S.t + 9) G.next = 1e9; } return { kind: b?.kind, up, came, held, h0, h: game.S.height, strikes: game.S.strikes, n: game.S.items.filter(b => !b.floor).length, seen: Object.keys(game.S.seen).join(), scares: game.S.scares }; }, [list, drop]);
    let good = 0; for (let i = 0; i < 12; i++) { r = await visit([['board', -12], ['sponge', -40]]); if (r.up > 35 && r.up < 60 && r.came > 200 && r.held > 250 && !r.strikes && r.h < r.h0 + .02) good++; } ok('ghost warns, lifts and drops, no free height ' + good + '/12', good === 12, JSON.stringify(r));
    good = 0; for (let i = 0; i < 12; i++) { r = await visit([['board', -12], ['sponge', -40]], true); if (r.scares === 1 && r.held < 312) good++; } ok('dropping something on it scares it off ' + good + '/12', good >= 10, JSON.stringify(r));
    good = 0; for (let i = 0; i < 12; i++) { r = await visit([['vacuum', -12], ['sponge', -40]]); if (r.seen === 'ghost' && !r.held && !r.strikes && r.n === 2) good++; } ok('vacuum swallows the ghost ' + good + '/12', good === 12, JSON.stringify(r));
    r = await run(() => { game.start(); game.pause(true); const G = game.S.ghost; G.next = 1e9; for (const k of ['board', 'sponge', 'mail']) { if (!game.held) game.deal(); Object.assign(game.held, { kind: k, x: 200, turns: 0 }); game.release(); game.step(200); } const locks = game.S.locks.length; G.next = 0; let held = 0; for (let i = 0; i < 1200; i++) { game.held = null; game.step(1); if (G.state === 'hold') held++; } return { locks, held }; }); ok('locked objects are too heavy for it', r.locks >= 2 && !r.held, JSON.stringify(r));
    r = await run(() => { game.start(); game.pause(true); const G = game.S.ghost; G.next = 1e9; game.spawn('board', 200, -12); const b = game.spawn('sponge', 200, -60); game.step(200); G.next = 0; let i = 0; while (G.state !== 'hold' && i++ < 900) game.step(1); Matter.Body.setPosition(G.b, { x: 600, y: 60 }); game.step(60); return [game.S.strikes, G.state]; }); ok('what the ghost loses is not your strike', r[0] === 0 && r[1] !== 'hold', r.join());
    await run(() => { game.start(); game.pause(true); const G = game.S.ghost; G.next = 1e9; for (const [k, y] of [['board', -12], ['toaster', -45], ['mail', -90], ['takeaway', -125]]) { const b = game.spawn(k, 200, y); b.fuse = 1; game.step(100); } if (!game.held) game.deal(); G.next = 0; while (G.state !== 'hold') game.step(1); game.step(170); for (let i = 0; i < 30; i++) game.follow(.1); game.pause(false); }); await p.waitForTimeout(100); await p.screenshot({ path: 'test-output/14-attic.png' });
    await run(() => { game.pause(true); game.start(); for (let i = 0; i < 7; i++) { const t = game.spawn('toaster', 200, -28 - i * 52, 0); t.fuse = 1; } let n = 0; while (!game.S.broke && n++ < 900) game.step(1); game.step(60); for (let i = 0; i < 40; i++) game.follow(.05); game.pause(false); }); await p.waitForTimeout(100); await p.screenshot({ path: 'test-output/14-roof.png' });
    await run(() => { game.pause(true); game.start(); game.spawn('board', 200, -12); game.step(200); for (const x of [600, 700, 800]) game.spawn('mail', x, 60); game.step(500); }); ok('attic keeps its own best', await run(() => +localStorage['tidy-best-attic'] > .03 && !localStorage['tidy-best'])); ok('end card names the attic', /attic best/.test(await p.textContent('#record')));
    ok('no ghosts in the flat or the daily', await run(() => { game.start('2026-12-30'); return game.S.room === 'flat' && game.S.ghost.next === Infinity; }));
  }
  if (PART === 'items') {
    const R = async (n, key, list, more = () => true, steps = 700) => { let good = 0, bad; for (let i = 0; i < 12; i++) { const q = await run(([list, steps]) => { game.start(); game.pause(true); for (const [k, x, y, t] of list) { game.spawn(k, x, y, t || 0); game.step(110); } game.step(steps); const S = game.S; return { seen: Object.keys(S.seen), strikes: S.strikes, kinds: S.items.filter(b => !b.floor).map(b => b.kind), locks: S.locks.length }; }, [list, steps]); if (q.seen.includes(key) && !q.strikes && more(q)) good++; else bad = q; } ok(n + ' ' + good + '/12', good === 12, bad ? JSON.stringify(bad) : ''); };
    await R('cat settles in the pizza box', 'fits', [['pizza', 200, -10], ['cat', 200, -45]], q => q.locks && q.kinds.includes('cat'));
    await R('speaker makes the cactus dance', 'bass', [['speaker', 200, -36], ['cactus', 200, -110]]);
    await R('toaster pops the popcorn', 'pop', [['toaster', 200, -28], ['popcorn', 200, -70]]);
    await R('printer jams', 'jam', [['printer', 200, -28], ['mail', 200, -70]]);
    await R('stapler joins the pile', 'staple', [['board', 200, -10], ['mail', 200, -32], ['stapler', 200, -60]], q => q.locks >= 3 && q.kinds.length === 3);
    await R('coffee launches the cat', 'zoom', [['coffee', 200, -22], ['cat', 200, -70]], q => !q.kinds.includes('cat'));
    await R('gramophone sets off the jack', 'weasel', [['jack', 200, -26], ['gramophone', 200, -90]], () => true, 900);
    await R('ball breaks the mirror', 'mirror', [['mirror', 200, -24, 1], ['ball', 200, -85]], q => !q.kinds.includes('mirror'));
    ok('each room deals its own objects', await run(() => { const seen = {}; for (const r of ['Flat', 'Office', 'Attic']) { while (document.getElementById('room').textContent !== 'Room: ' + r) document.getElementById('room').click(); game.start(); const d = [game.held.kind, ...game.S.deck]; seen[r] = d; } const all = Object.values(seen).flat(); return Object.values(seen).every(d => new Set(d).size === 18 && d.length === 18) && new Set(all).size === 24 && seen.Office.includes('printer') && !seen.Flat.includes('printer') && seen.Attic.includes('jack'); }));
    ok('the daily draws on everything', await run(() => { const s = new Set(); for (let i = 0; i < 60; i++) { const d = game.dailyOrder('x' + i); if (d.length !== 15 || new Set(d).size !== 15 || !['board', 'laptop'].includes(d[0])) return false; d.forEach(k => s.add(k)); } return s.size === 24; }));
    await p.setViewportSize({ width: 390, height: 844 });
    await run(() => { const n = document.createElement('canvas'); n.id = 'sheet'; n.width = 1170; n.height = 1000; n.style.cssText = 'position:fixed;inset:0;width:390px;height:333px;z-index:9;background:#2b7a73'; document.body.append(n); const g = n.getContext('2d'); ['pizza', 'speaker', 'popcorn', 'printer', 'stapler', 'coffee', 'jack', 'gramophone', 'mirror'].forEach((k, i) => game.sprite(g, k, 110 + i % 5 * 235, 170 + (i / 5 | 0) * 260, 2.2, {})); [['pizza', { open: 1 }], ['popcorn', { popped: 1, size: 1.4 }], ['printer', { jam: 1e9 }], ['jack', { open: .001 }], ['mirror', { cracked: 1 }]].forEach(([k, s], i) => game.sprite(g, k, 110 + i * 235, 860, 2.2, s)); }); await p.waitForTimeout(100); await p.locator('#sheet').screenshot({ path: 'test-output/15-items.png' }); await run(() => document.getElementById('sheet').remove());
    // every object, dropped every way up, must come to rest on the table and not on air
    r = await run(() => { const out = []; for (const k of ['pizza', 'speaker', 'popcorn', 'printer', 'stapler', 'coffee', 'jack', 'gramophone', 'mirror']) for (let t = 0; t < 4; t++) { game.start(); game.pause(true); const b = game.spawn(k, 200, -90, t); game.step(500); if (b.floor || b.gone || Math.abs(b.bounds.max.y) > 1.5) out.push(k + t); } return out; }); ok('new objects rest on the table whichever way they land', !r.length, r.join());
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
