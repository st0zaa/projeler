(() => {
  'use strict';
  const MINUTE = 60000;
  const DAY = 1440 * MINUTE;
  const rad = Math.PI / 180;
  const clamp = n => Math.max(0, Math.min(1, n));
  function smooth(low, high, n) {
    const v = clamp((n - low) / (high - low));
    return v * v * (3 - 2 * v);
  }

  // The clock always belongs to the selected place. Longitude is the last
  // resort when a saved place has no IANA time zone and the API is offline.
  function localDate(at, timezone, lon) {
    if (timezone) {
      try {
        return new Intl.DateTimeFormat('sv-SE', {
          timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit'
        }).format(at);
      } catch {}
    }
    return new Date(at + Math.round(lon / 15) * 3600000).toISOString().slice(0, 10);
  }

  // Estimate missing events for yesterday, older caches and offline previews.
  // Use solar noon closest to the local calendar day, including the date line.
  function solarWindow(at, place, data) {
    const date = localDate(at, data?.timezone, place.lon);
    const record = data?.days?.find(day => day.date === date);
    if (record?.sunrise > 0 && record.sunset > record.sunrise && record.sunset - record.sunrise < DAY) {
      return {start:record.sunrise, end:record.sunset};
    }
    const day = Date.parse(date + 'T00:00:00Z');
    const n = 1 + (day - Date.UTC(+date.slice(0,4), 0, 1)) / DAY;
    const b = 2 * Math.PI * (n - 81) / 364;
    const correction = 9.87 * Math.sin(2*b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
    let noon = day + (720 - 4 * place.lon - correction) * MINUTE;
    if (localDate(noon, data?.timezone, place.lon) !== date) {
      noon += noon < at ? DAY : -DAY;
    }
    const dec = 23.44 * rad * Math.sin(2 * Math.PI * (n - 81) / 365.24);
    const lat = place.lat * rad;
    const cosHour = (Math.sin(-.833 * rad) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
    if (Math.abs(cosHour) >= 1) return {polarDay:cosHour < 0, noon};
    const half = Math.acos(cosHour) / rad * 4 * MINUTE;
    return {start:noon - half, end:noon + half};
  }

  function interval(now, place, data) {
    const today = solarWindow(now, place, data);
    if ('polarDay' in today) {
      const progress = ((now - today.noon) / DAY + 1.5) % 1;
      return {isDay:today.polarDay, progress, distance:720};
    }
    const isDay = now >= today.start && now < today.end;
    let {start, end} = today;
    if (now < start) {
      end = start;
      start = solarWindow(now - DAY, place, data).end ?? today.end - DAY;
    } else if (now >= end) {
      start = end;
      end = solarWindow(now + DAY, place, data).start ?? today.start + DAY;
    }
    return {
      isDay, progress:clamp((now-start) / Math.max(1, end-start)),
      distance:Math.max(0, Math.min(now-start, end-now) / MINUTE)
    };
  }

  const openSky = mode => ['clear','wind-clear','summer-hot'].includes(mode);
  function fairWeather(current) {
    if (!current || ![0,1,2].includes(current.code)) return false;
    return !(current.cloud >= 40 || current.precipitation > 0 || current.rain > 0 ||
      current.snow > 0 || current.wind >= 39 || current.gust >= 62 ||
      (Number.isFinite(current.visibility) && current.visibility < 3500) || Weather.fogLevel(current));
  }

  function state({place, data, mode, fog, preview}, now = Date.now()) {
    const month = +localDate(now, data?.timezone, place.lon).slice(5,7);
    const simulated = Number.isFinite(preview);
    let clock;
    if (simulated) {
      // A labelled summer day in the gallery, independent of live readings.
      const isDay = preview >= 330 && preview < 1230;
      const elapsed = isDay ? preview - 330 : (preview + 210) % 1440;
      const length = isDay ? 900 : 540;
      clock = {isDay, progress:elapsed / length, distance:Math.min(elapsed, length - elapsed)};
    } else {
      clock = interval(now, place, data);
    }
    const {isDay, progress, distance} = clock;
    const show = openSky(mode) && !fog && (simulated ||
      (!Weather.isWinter(month, place.lat) && fairWeather(data?.current)));
    const minutes = isDay ? distance : -distance;
    return {
      isDay, progress, show,
      light: smooth(-48, 38, minutes),
      dusk: 1 - smooth(0, isDay ? 105 : 55, distance),
      opacity: show ? smooth(0, isDay ? 9 : 25, distance) : 0
    };
  }
  window.AmeDaylight = Object.freeze({state, openSky, localDate, solarWindow});
})();
