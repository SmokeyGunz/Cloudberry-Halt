// Keeps the home-screen version up to date: looks for a new version when the game opens or comes back into view,
// then switches to it before the first tap, or once the player leaves the game. Does nothing inside the Android app.
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.claude) (async () => {
  let reg, touched = false, had = !!navigator.serviceWorker.controller;
  const apply = () => { if (reg.waiting && (!touched || document.hidden)) reg.waiting.postMessage('switch'); };
  addEventListener('pointerdown', () => { touched = true; }, true); addEventListener('keydown', () => { touched = true; }, true);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; });
  try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); } catch { return; }
  const follow = w => w?.addEventListener('statechange', apply);
  reg.addEventListener('updatefound', () => follow(reg.installing)); follow(reg.installing); apply();
  document.addEventListener('visibilitychange', () => { if (document.hidden) apply(); else { touched = false; apply(); reg.update().catch(() => {}); } });
})();
