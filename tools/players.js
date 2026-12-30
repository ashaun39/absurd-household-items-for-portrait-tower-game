// Test players that measure how stacking feels. node tools/players.js [games] ['{"air":.02}' ...settings to compare]   ROOM=office or attic for another room
// Each player aims at the middle of the highest object, off by a random amount: sharp, normal or careless.
const { chromium } = require('playwright'), path = require('path');
const games = +process.argv[2] || 40, sets = process.argv.slice(3).map(s => JSON.parse(s)); if (!sets.length) sets.push({});
(async () => {
  const b = await chromium.launch();
  const run = async (set, name, miss) => {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); await p.goto('file://' + path.join(__dirname, '../site/index.html')); await p.waitForFunction(() => game.S);
    const r = await p.evaluate(([set, miss, games, room]) => {
      Object.assign(game.TUNE, set); const out = [], lost = {}, gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random());
      const FLAT = { toaster: 1, bottle: 1, cactus: 1 };
      while (game.S.room !== room) document.getElementById('room').click();
      for (let g = 0; g < games; g++) {
        game.start(); game.pause(true); let n = 0, strikes = 0;
        while (!game.S.over && n < 80) {
          const h = game.held;
          if (h) {
            for (let i = 0; i < (FLAT[h.kind] || 0); i++) game.turn();
            const on = game.S.items.filter(i => i.landed != null && !i.floor && !i.free); const top = on.sort((a, b) => a.bounds.min.y - b.bounds.min.y)[0];
            h.x = Math.max(24, Math.min(376, (top ? top.position.x : 200) + gauss() * miss)); game.release(); n++;
          }
          for (let i = 0; i < 24; i++) { game.step(10); game.follow(1 / 12); if (game.S.strikes > strikes) { strikes = game.S.strikes; for (const i of game.S.items) if (i.floor && !i.free && !i.excused && !i.logged) { i.logged = 1; lost[i.kind] = (lost[i.kind] || 0) + 1; } } }
        }
        out.push([n, game.S.height, Object.keys(game.S.seen).length, game.S.perfects || 0, game.S.saves || 0]);
      }
      return { out, lost };
    }, [set, miss, games, process.env.ROOM || 'flat']);
    await p.close(); const col = i => r.out.map(o => o[i]).sort((a, b) => a - b), at = (a, q) => a[Math.min(a.length - 1, a.length * q | 0)], avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1), h = col(1);
    return `${JSON.stringify(set).padEnd(34)} ${name.padEnd(9)} drops ${avg(col(0)).padStart(4)}  height median ${at(h, .5).toFixed(2)} top10% ${at(h, .9).toFixed(2)} best ${h.at(-1).toFixed(2)}  disasters ${avg(col(2))} perfect ${avg(col(3))} saves ${avg(col(4))}  lost: ${Object.entries(r.lost).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e.join(' ')).join(', ')}`;
  };
  for (const s of sets) console.log((await Promise.all([[4, 'sharp'], [12, 'normal'], [28, 'careless']].map(([m, n]) => run(s, n, m)))).join('\n'));
  await b.close();
})();
