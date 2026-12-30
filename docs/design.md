# Household stacking game: design (approved 2026-12-30)
**Intent:** a quick, funny, one-thumb portrait stacking game that opens from a link. The slapstick matters more than the simulation.
**Why (assumption, not confirmed):** something shareable that makes people laugh and proves whether the idea is fun.
**Play:** object sways at top; drag to position, tap to rotate, release to drop. Next item in corner. 3 objects on the floor ends the run; height, best, instant retry.
**Items:** toaster, cat, fan, mail, oranges, soda bottle, ironing board, laptop.
**Reactions:** toaster launches cat; fan strips mail (eviction notice); oranges bowl down ironing board; bottle leaks on laptop. Brief slow motion + deadpan caption.
**Rules:** colour = danger, size = weight. Sound and shake carry feel; vibration is a bonus.
**Non-goals (v1):** 12-15 items, rooms, clip sharing, accounts, app stores.
**Approaches:** (picked) 2D canvas + Matter.js in one HTML file: instant link, no install. Unity/Godot: better for stores, heavy to load. Hand-written physics: tiny, but stacking stability is hard.
**Faked physics:** shifting internal weight for the bottle; orange bag bursts into balls.
