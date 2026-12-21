(() => {
  'use strict';
  const backdrop = document.getElementById('backdrop');
  const sky = new AmeSky(backdrop);
  function setScene(mode, place, data) {
    const fog = Weather.fogLevel(data?.current)?.opacity ?? 0;
    backdrop.dataset.scene = mode;
    backdrop.style.backgroundImage = 'url("assets/' + mode + '.webp")';
    document.getElementById('fog').style.opacity = fog;
    sky.set({place, data, mode, fog, character:true, paused:false});
  }
  async function refresh() {
    let place = Weather.initialPlace;
    const options = new URLSearchParams(location.search);
    const latitude = Number(options.get('lat'));
    const longitude = Number(options.get('lon'));
    try {
      const saved = JSON.parse(localStorage.getItem('ame.atlas.place') || 'null');
      if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lon)) place = saved;
    } catch {}
    if (options.has('lat') && options.has('lon') &&
      Number.isFinite(latitude) && Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
      place = {
        name: (options.get('city') || 'Konumum').slice(0, 60),
        lat: latitude,
        lon: longitude
      };
    }
    try {
      const forecast = await Weather.forecast(place);
      const current = forecast.current;
      document.getElementById('place').textContent = place.name;
      document.getElementById('temp').textContent = Math.round(current.temp) + '°C';
      document.getElementById('condition').textContent = Weather.condition(current.code);
      setScene(Weather.sceneMode(current),place,forecast);
    } catch {
      document.getElementById('condition').textContent = 'Hava verisi bekleniyor';
      setScene('light',place,null);
    }
  }
  refresh();
  setInterval(refresh, 15 * 60 * 1000);
})();
