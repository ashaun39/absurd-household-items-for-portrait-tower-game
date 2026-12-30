# Put Tidying Up on your iPhone

You need a Mac, your iPhone and its cable, and a normal Apple Account. No paid membership.

## Once only
1. Install **Xcode 27 or later** from the Mac App Store. Open it once and let it install iOS support.
2. Install **Node.js 24 (LTS)** from nodejs.org.
3. Open **Terminal** and paste these one line at a time:
   ```
   git clone https://github.com/ashaun39/absurd-household-items-for-portrait-tower-game.git
   cd absurd-household-items-for-portrait-tower-game
   npm install
   npm run ios
   ```
   Xcode opens with the project. The first time, it downloads a few parts; wait for that to finish.
4. In Xcode, choose **Settings > Accounts** and add your Apple Account.
5. Click the blue **App** at the top of the left column, then the **App** target, then **Signing & Capabilities**. Under **Team**, pick your name (Personal Team).
   - If Xcode says the bundle identifier is taken, change `com.ashaun39.tidyingup` to something else, and tell Claude so the project matches.

## Run it
1. Plug in the iPhone, unlock it, and tap **Trust**.
2. Pick your iPhone in the bar at the top of Xcode and press the **Run** triangle.
3. If the phone asks for **Developer Mode**: Settings > Privacy & Security > Developer Mode, turn it on, restart, and press Run again.
4. If the phone says **Untrusted Developer**: Settings > General > VPN & Device Management, tap your Apple Account, then **Trust**.

With a free account the app stops opening after 7 days. Press Run again to renew it; your best score and album stay as long as you don't delete the app.

## Get a newer version
```
cd absurd-household-items-for-portrait-tower-game
git pull
npm install
npm run ios
```
Then press Run.

## What to check on the phone
- The score and buttons clear the notch or Dynamic Island.
- Make a clip on the end card: it records with sound, plays smoothly, and both Share and Save Video work.
- It vibrates for thuds, disasters and strikes.
- Sounds play with the silent switch off, and are a sensible volume.
- Switch to another app mid-drag and come back: the game carries on.
- Aeroplane mode: everything still works, including the lettering.
- Close the app fully and reopen it: best score and album are still there.

If Xcode shows a red error, click it, copy the text and send it to Claude.
