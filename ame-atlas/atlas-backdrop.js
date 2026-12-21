// Keep the last real weather illustration on data pages. No extra forecast or GPU loop.
(() => {
  const root = document.documentElement;
  const phone = matchMedia('(max-width:650px)');
  function showWeather() {
    let saved;
    try {saved=JSON.parse(sessionStorage.getItem('ame.weatherBackdrop'));} catch {}
    if(!saved || Date.now()-saved.time>1800000 || !/^(clear|cloudy|rainbow|light|medium|heavy|fog-dense|summer-hot|wind-(clear|cloud|rain)|snow-(light|medium|blizzard|sleet|thaw))$/.test(saved.mode)){
      delete root.dataset.weatherArt;
      return;
    }
    const file='nature-'+saved.mode+(phone.matches?'-mobile':'')+'.webp';
    root.style.setProperty('--weather-image','url("assets/'+file+'")');
    root.dataset.weatherArt=saved.mode;
  }
  showWeather();
  phone.addEventListener('change',showWeather);
  window.addEventListener('pageshow',showWeather);
})();
