# absurd-household-items-for-portrait-tower-game

**Tidying Up** is a one-thumb stacking game for portrait phones. Pile household objects on the table and watch them set each other off.

- Drag to aim, let go to drop, tap to turn. Three objects on the floor ends the run.
- 15 objects, 12 chain reactions to collect in the Disaster Album.
- Keyboard: arrow keys move, up turns, space drops.

## Files
- `site/`: the whole game. No build step; serve the folder, for example `python3 -m http.server -d site`.
- `site/matter.min.js`: a copy of the [Matter.js](https://brm.io/matter-js/) 0.20 physics library (MIT licence).
- `docs/`: the design and plan.
- `test.sh`: browser tests. Needs Node and Playwright with Chromium; run `npm test`.
