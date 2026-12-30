# More objects
15 objects are dealt in every room, plus 3 that live in one room. The daily draws 15 from all 24.

| Room | Objects | New disasters |
|---|---|---|
| Flat | pizza box, party speaker, microwave popcorn | cat + pizza box: *If it fits* (steadies the pile). Speaker + cactus: *Bass drop*. Popcorn + toaster: *Movie night* |
| Office | printer, stapler, mug of coffee | Printer + mail: *Paper jam*. Stapler + mail: *Filed* (joins everything touching). Coffee + cat: *Zoomies* |
| Attic | jack-in-the-box, gramophone, old mirror | Gramophone + jack: *Pop goes the pile*, after the tune. Ball + mirror: *Seven years* |

To add one: `ITEMS` (shape, weight, grip), `DECK` or `EXTRA`, `ART`, `FIT` (icon size), `LAND` (sound); for a disaster, `REACT`, a line in `pair`, and its function. Any change to `DECK`, `EXTRA` or `REACT` changes the daily order: bump `DAILY_SEED` once the game is released.
