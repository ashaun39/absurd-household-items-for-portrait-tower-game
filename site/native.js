// Bridge to the iPhone app. In a browser everything here does nothing and the game uses localStorage.
const native = (() => {
  const { Capacitor, registerPlugin } = capacitorExports, on = Capacitor.isNativePlatform();
  const quiet = p => p.catch(() => {});
  if (!on) return { on, load: async () => ({}), save() {}, buzz() {} };
  const Prefs = registerPlugin('Preferences'), Haptics = registerPlugin('Haptics');
  let last = 0;
  return {
    on,
    // Saved values as { key: string }. Never blocks the game for more than a second and a half.
    load(keys) {
      const all = Promise.all(keys.map(k => Prefs.get({ key: k }).then(r => [k, r?.value], () => [k, null])));
      return Promise.race([all, new Promise(r => setTimeout(r, 1500, []))]).then(a => Object.fromEntries(a.filter(e => e[1] != null)));
    },
    save(key, value) { quiet(Prefs.set({ key, value: String(value) })); },
    buzz(kind) {
      const now = performance.now(); if (kind === 'hit' && now - last < 80) return; last = now;
      quiet(kind === 'hit' ? Haptics.impact({ style: 'LIGHT' }) : kind === 'good' ? Haptics.impact({ style: 'MEDIUM' }) : kind === 'bad' ? Haptics.notification({ type: 'ERROR' }) : Haptics.impact({ style: 'HEAVY' }));
    }
  };
})();
