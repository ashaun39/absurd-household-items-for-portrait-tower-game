# Daily challenge
**Why:** a reason to come back each day and something to compare with friends.

- The order comes from the phone's local date, so everyone with the same version and date gets the same 15 objects, once each. Changing the object list or the shuffle changes the order, so bump `DAILY_SEED` when that happens.
- Three tries a day; best height counts. A try is used on its first drop. It ends after the last object settles or three on the floor.
- A try started before midnight counts for the day it started.
- Streak: consecutive days with at least one try.
- Result is copied as plain text. No accounts, servers or leaderboard; those wait for Game Center.
- Saved under `tidy-daily`: day, tries, best, seen (reactions in the best try), streak. The best is saved as it is reached, so closing the app keeps it.
