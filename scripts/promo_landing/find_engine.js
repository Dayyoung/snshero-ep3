() => {
  if (window.__promoEngine) return true;
  const el = document.querySelector('[data-testid="quest-canvas"]') || document.querySelector('canvas');
  if (!el) return false;
  const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
  let f = el[key];
  while (f) {
    let h = f.memoizedState;
    while (h && typeof h === 'object' && 'next' in h) {
      const v = h.memoizedState;
      if (v && typeof v === 'object' && 'current' in v && v.current && typeof v.current.startGame === 'function') {
        window.__promoEngine = v.current;
        return true;
      }
      h = h.next;
    }
    f = f.return;
  }
  return false;
}
