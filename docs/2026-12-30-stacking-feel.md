# Stacking feel
**Problem, measured with test players:** aiming well barely helped. Median height was 0.47 m for a sharp player and 0.37 m for a careless one, and nobody came near the 3 m ceiling.

**Changes**
- Objects wait 215 units above the pile instead of at the top of the screen, and land more softly.
- The dotted line marks the balance point, not the middle of the drawing.
- **Perfect:** within 8 units of the centre of what it lands on. Locks the two together. Three in a row locks the whole pile. Reactions and hard pulls break locks.
- **Purring cat:** set down upright near the centre, it steadies objects close by until something wakes it.
- **Close call:** a settled pile that starts to go slows time; if it holds, a cheer.
- Objects that fall within 2.5 s of a disaster do not count as strikes. Objects on the floor cannot react.
- Fan has a flat top. Ceiling is solid at 2.4 m and smashes when the pile passes about 1.4 m.

**Limits:** test players only aim at the top object. They do not counterbalance or plan, so people should do better. Check with real play.

Re-measure: `node tools/players.js 120 '{}' '{"air":0.02}'`
