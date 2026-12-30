# absurd-household-items-for-portrait-tower-game

**Tidying Up** is a one-thumb stacking game for portrait phones. Pile household objects on the table and watch them set each other off.

Play it: https://ashaun39.github.io/absurd-household-items-for-portrait-tower-game/

- Drag to aim, let go to drop, tap to turn. Three objects on the floor ends the run.
- Three rooms: the Student Flat; the Chaotic Office, where the desk lurches up and down by itself; and the Haunted Attic, where a ghost floats objects out of the pile. Each keeps its own best.
- Make a clip: the funniest moment of a run as a short upright video to share.
- New players are shown how to play in their first game. "Show me how" on the title screen repeats it.
- 24 objects, 22 chain reactions to collect in the Disaster Album.
- Drop dead centre for a Perfect, which locks the two objects together. Three in a row sets the whole pile solid.
- Daily challenge: the same 15 objects in the same order for everyone, three tries, best height counts.
- Keyboard: arrow keys move, up turns, space drops.

## Files
- `site/`: the whole game. No build step; serve the folder, for example `python3 -m http.server -d site`.
- `site/matter.min.js`: a copy of the [Matter.js](https://brm.io/matter-js/) 0.20 physics library (MIT licence).
- `site/native.js`: saving and vibration in the iPhone app; does nothing in a browser.
- `site/capacitor.js`: a copy of the [Capacitor](https://capacitorjs.com/) 9 bridge (MIT licence).
- `site/fonts/`: Lilita One and Nunito (Open Font License).
- `.github/workflows/pages.yml`: puts `site/` online with GitHub Pages after each push to `main` that changes it.
- `ios/`: the Xcode project. See [docs/iphone.md](docs/iphone.md) to run it on a phone.
- `tools/make-art.js`: redraws the app icon and launch screen; run `npm run art`.
- `tools/players.js`: test players that measure difficulty after changing `TUNE` in `site/game.js`.
- `docs/`: the design, plan and guides.
- `test.sh`: browser tests. Needs Node and Playwright with Chromium; run `npm test`.
