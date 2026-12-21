(() => {
  'use strict';
  const key = 'ame.quality';
  const modes = ['auto', 'low', 'balanced', 'high'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const read = () => { try { return localStorage.getItem(key); } catch { return null; } };
  let mode = modes.includes(read()) ? read() : 'auto';
  let constrained = false;
  const profiles = {
    low: {fps: 15, pixels: 310000, ratio: 1.25, cols: 36, rows: 18},
    balanced: {fps: 25, pixels: 1100000, ratio: 1.4, cols: 72, rows: 36},
    high: {fps: 30, pixels: 1800000, ratio: 1.8, cols: 120, rows: 60}
  };
  function level() {
    if (mode !== 'auto') return mode;
    return constrained || matchMedia('(max-width:650px)').matches || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2) || navigator.connection?.saveData
      ? 'low' : 'balanced';
  }
  function notify() { window.dispatchEvent(new Event('ame-quality')); }
  window.AmePerformance = {
    modes, reduced,
    get mode() { return mode; },
    get profile() { return profiles[level()]; },
    set(value) {
      if (!modes.includes(value)) return;
      mode = value; constrained = false;
      try { localStorage.setItem(key, value); } catch {}
      notify();
    },
    reportSlow() {
      if (mode === 'auto' && !constrained) { constrained = true; notify(); return true; }
      return false;
    }
  };
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      mode = modes.includes(read()) ? read() : 'auto';
      constrained = false; notify();
    }
  });
})();
