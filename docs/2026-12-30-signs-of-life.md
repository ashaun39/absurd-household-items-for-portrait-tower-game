# Signs of life
**Why:** the jokes should build up before they land, and a collapse should be worth watching.

- **Worry:** toaster, cat and goldfish change expression, and any object shivers and sweats, when the pile is going or when the object being aimed is one it reacts with. This also hints at undiscovered reactions.
- **Squash:** objects squash and spring on landing; soft ones more. Drawing only, the physics is unchanged.
- **Sound:** each object lands with its own sound. All sound is synthesised, no audio files.
- **Music:** gains parts and speed with height, and holds its breath during a wobble. The sound button goes: all on, music off, silent.
- **Replay:** the last 2.8 seconds at half speed, only when at least two settled objects came down. Tap or any key skips it.
- Reduced motion turns off squash, shivering, slow motion and the replay.

**Fixed:** `body.velocity` is per step (120 a second) but `Body.setVelocity` expects per frame (60 a second). Always read with `Body.getVelocity` before setting. The soft-landing limit had never applied, and the purring cat was twice as strong as intended.
