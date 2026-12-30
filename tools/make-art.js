// Redraws the app icon and launch screen from the game's own art. Needs Playwright and ImageMagick.
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), path = require('path');
const A = path.join(__dirname, '../ios/App/App/Assets.xcassets/');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, '../site/index.html')); await p.waitForFunction(() => game.S); await p.evaluate(() => document.fonts.load('60px "Lilita One"'));
  const draw = async (size, k, title, files) => {
    await p.setViewportSize({ width: size, height: size });
    await p.evaluate(([n, k, title]) => {
      const c = Object.assign(document.createElement('canvas'), { width: n, height: n, id: 'art' }); document.body.replaceChildren(c);
      document.body.style.display = 'block'; c.style.cssText = 'display:block;width:100%;height:100%'; const g = c.getContext('2d');
      g.fillStyle = '#2b7a73'; g.fillRect(0, 0, n, n); g.fillStyle = '#33918a'; const w = title ? 170 : n / 7; for (let x = w / 2; x < n; x += w * 2) g.fillRect(x, 0, w, n);
      const y = title ? n * .53 : n * .5;
      game.sprite(g, 'toaster', n / 2, y + 24 * k, k, { fuse: 1 }); game.sprite(g, 'cat', n / 2, y - 24.5 * k, k, {});
      if (title) { g.setTransform(1, 0, 0, 1, 0, 0); g.font = '190px "Lilita One"'; g.textAlign = 'center'; g.fillStyle = '#12302e'; g.fillText('Tidying Up', n / 2, n * .36 + 14); g.fillStyle = '#fff4dc'; g.fillText('Tidying Up', n / 2, n * .36); }
    }, [size, k, title]);
    for (const f of files) { await p.locator('#art').screenshot({ path: A + f }); execFileSync('convert', [A + f, '-alpha', 'off', '-strip', 'PNG24:' + A + f]); }
    await p.reload(); await p.waitForFunction(() => game.S); await p.evaluate(() => document.fonts.load('60px "Lilita One"'));
  };
  await draw(1024, 8.6, false, ['AppIcon.appiconset/AppIcon-512@2x.png']);
  await draw(2732, 7, true, ['', '-1', '-2'].map(s => `Splash.imageset/splash-2732x2732${s}.png`));
  await b.close();
})();
