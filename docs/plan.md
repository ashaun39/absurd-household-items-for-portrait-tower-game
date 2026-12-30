# Plan
Files: `site/index.html` (layout, HUD), `site/game.js` (rules, art, sound), `site/matter.min.js` 0.20, `test.js` (Playwright, real browser).
Test hooks: `game.spawn(type,x,y,turns,flip)`, `game.step(n)` at 120 steps/s, `game.start()`, `game.S`.
1. Items, dropping, floor strikes, height, end + retry. Test: 3 floor hits end the run; retry resets.
2. Four reactions. Test: each fires from its pair; launched cat is not a strike.
3. HUD, art, sound, start demo. Test: touch drag drops, tap turns, no errors, screenshots at phone + pane size.
Review focus: tap must not drop; second finger; sideways toaster is safe; storage blocked; tab hidden.
