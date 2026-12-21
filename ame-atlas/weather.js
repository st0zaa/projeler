(() => {
  'use strict';

  const initialPlace = {name: 'Ayancık', region: 'Sinop', country: 'Türkiye', lat: 41.9461, lon: 34.5883, kind: 'place'};
  const forecastUrl = 'https://api.open-meteo.com/v1/forecast';
  const cityUrl = 'https://geocoding-api.open-meteo.com/v1/search';
  const boundaryUrl = 'https://photon.komoot.io/api/';
  const assetRoot = new URL('./assets/', document.currentScript.src);
  const countries = new Intl.DisplayNames([window.AmeLocale || 'tr-TR'], {type: 'region'});
  const searchCache = new Map();
  let gazetteer;

  const conditions = {
    0: 'Açık', 1: 'Çoğunlukla açık', 2: 'Parçalı bulutlu', 3: 'Kapalı',
    45: 'Sisli', 48: 'Kırağılı sis', 51: 'Hafif çisenti', 53: 'Çisenti', 55: 'Yoğun çisenti',
    56: 'Hafif donan çisenti', 57: 'Yoğun donan çisenti', 61: 'Hafif yağmur', 63: 'Orta yağmur',
    65: 'Şiddetli yağmur', 66: 'Hafif donan yağmur', 67: 'Şiddetli donan yağmur', 71: 'Hafif kar',
    73: 'Kar yağışlı', 75: 'Yoğun kar', 77: 'Kar taneleri', 80: 'Hafif sağanak', 81: 'Sağanak',
    82: 'Şiddetli sağanak', 85: 'Hafif kar sağanağı', 86: 'Yoğun kar sağanağı',
    95: 'Gök gürültülü sağanak', 96: 'Dolu ve sağanak', 99: 'Şiddetli dolu ve sağanak'
  };
  const condition = code => conditions[code] ?? 'Veri yok';
  const snowCodes = [71, 73, 75, 77, 85, 86];

  function snowMode({code, snow, rain, wind, gust}) {
    const snowReported = snow > 0 || (snow == null && snowCodes.includes(code));
    if (!snowReported) return null;
    if (rain > 0) return 'snow-sleet';
    if (wind >= 62 || gust >= 75) return 'snow-blizzard';
    if ([73, 75, 86].includes(code) || snow >= 1) return 'snow-medium';
    return 'snow-light';
  }

  function rainMode({code, rain}) {
    if (Number.isFinite(rain)) return rain >= 7.6 ? 'heavy' : rain >= 2.5 ? 'medium' : rain > 0 ? 'light' : 'dry';
    if ([65, 67, 82, 95, 96, 99].includes(code)) return 'heavy';
    if ([63, 81].includes(code)) return 'medium';
    if ([51, 53, 55, 56, 57, 61, 66, 80].includes(code)) return 'light';
    return 'dry';
  }

  function fogLevel(current) {
    if (!current) return null;
    const {code, visibility, humidity, precipitation} = current;
    const reported = code === 45 || code === 48;
    if (!Number.isFinite(visibility) || visibility < 0) {
      return reported ? {label: condition(code), opacity: 0.43, dense: false} : null;
    }
    // Low visibility during rain or snow alone is not enough to infer fog.
    const dryAndHumid = humidity >= 92 && rainMode(current) === 'dry' &&
      !snowMode(current) && (precipitation ?? 0) < 0.2;
    if (!reported && (!dryAndHumid || visibility > 3500)) return null;
    if (visibility <= 200) return {label: 'Çok yoğun sis', opacity: 1, dense: true};
    const opacity = 0.13 + 0.68 * (1 - Math.min(1, (visibility - 200) / 3300));
    return {label: visibility >= 1000 && !reported ? 'Pus' : 'Sis', opacity, dense: false};
  }

  const isWinter = (month, latitude) => (latitude < 0 ? [6, 7, 8] : [12, 1, 2]).includes(month);

  // Scene thresholds are artistic choices. Precipitation rates are hourly equivalents.
  function sceneMode(current) {
    if (!current) return null;
    if (fogLevel(current)?.dense) return 'fog-dense';
    const winter = snowMode(current);
    if (winter) return winter;
    const rain = rainMode(current);
    const heavyRain = rain === 'heavy';
    const overcast = Number.isFinite(current.cloud) && current.cloud >= 90;
    const stormWind = Number.isFinite(current.wind) && current.wind >= 62;
    if (heavyRain && overcast && stormWind) return 'wind-rain';
    const sunny = current.isDay === 1 && Number.isFinite(current.cloud) && current.cloud <= 35;
    if (rain === 'light' && sunny && current.wind < 20) return 'rainbow';
    if (rain !== 'dry') return rain;
    if (sunny && current.snowDepth >= 0.02 && current.temp >= 0 && current.temp <= 8 && current.wind < 20) return 'snow-thaw';
    if (sunny && current.temp >= 27 && current.wind < 20) return 'summer-hot';
    const cloudy = Number.isFinite(current.cloud) ? current.cloud >= 40 : [2,3].includes(current.code);
    if (Number.isFinite(current.wind) && current.wind >= 20) {
      return cloudy ? 'wind-cloud' : 'wind-clear';
    }
    return cloudy ? 'cloudy' : 'clear';
  }

  function windLabel(value) {
    if (!Number.isFinite(value)) return 'Veri yok';
    if (value < 1) return 'Sakin';
    if (value < 12) return 'Az · hafif esinti';
    if (value < 20) return 'Orta · belirgin esinti';
    if (value < 39) return 'Çok · rüzgârlı';
    if (value < 62) return 'Çok · kuvvetli rüzgâr';
    return 'Çok kuvvetli rüzgâr';
  }

  function cloudLabel(value) {
    if (!Number.isFinite(value)) return 'Veri yok';
    if (value < 10) return 'Çok az · gökyüzü açık';
    if (value < 40) return 'Az · az bulutlu';
    if (value < 70) return 'Orta · parçalı bulutlu';
    if (value < 90) return 'Çok · çok bulutlu';
    return 'Çok · gökyüzü kapalı';
  }

  function precipitationLabel(value) {
    if (!Number.isFinite(value)) return 'Veri yok';
    if (value === 0) return 'Yağış yok';
    if (value < 2.5) return 'Az · hafif yağış';
    if (value < 7.6) return 'Orta · belirgin yağış';
    return 'Çok · yoğun yağış';
  }

  function windDirection(value) {
    if (!Number.isFinite(value)) return '';
    return ['Kuzey','Kuzeydoğu','Doğu','Güneydoğu','Güney','Güneybatı','Batı','Kuzeybatı'][Math.round(value / 45) % 8];
  }

  function validCoordinates(lat, lon) {
    return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lon) && Math.abs(lon) <= 180;
  }

  async function json(url, timeout, signal) {
    signal?.throwIfAborted();
    const controller = new AbortController();
    const cancel = () => controller.abort(signal.reason);
    signal?.addEventListener('abort', cancel, {once: true});
    const timer = setTimeout(() => controller.abort(new DOMException('İstek zaman aşımına uğradı.', 'TimeoutError')), timeout);
    try {
      const response = await fetch(url, {signal: controller.signal});
      if (!response.ok) throw new Error('Veri servisine ulaşılamadı.');
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  function hourlyForecast(hourly, observedAt) {
    if (!Array.isArray(hourly?.time) || !Number.isFinite(observedAt)) return [];
    return hourly.time.flatMap((time, index) => {
      if (!Number.isFinite(time) || time < observedAt || time >= observedAt + 86400) return [];
      return [{
        at: time * 1000,
        temp: hourly.temperature_2m?.[index] ?? null,
        feels: hourly.apparent_temperature?.[index] ?? null,
        uv: hourly.uv_index?.[index] ?? null,
        gust: hourly.wind_gusts_10m?.[index] ?? null,
        rain: Number.isFinite(hourly.rain?.[index]) && Number.isFinite(hourly.showers?.[index])
          ? hourly.rain[index] + hourly.showers[index] : null,
        code: hourly.weather_code?.[index] ?? null,
        isDay: hourly.is_day?.[index] ?? null,
        chance: hourly.precipitation_probability?.[index] ?? null,
        wind: hourly.wind_speed_10m?.[index] ?? null
      }];
    });
  }

  // Open-Meteo supplies rainfall totals for the preceding current.interval seconds.
  function normalizeForecast(data, source) {
    const current = data.current;
    const daily = data.daily;
    if (!current || !daily || !Number.isFinite(current.temperature_2m) || daily.time?.length !== 5) {
      throw new Error('Bu konum için eksiksiz bir tahmin alınamadı.');
    }
    const rainTotal = Number.isFinite(current.rain) && Number.isFinite(current.showers) ? current.rain + current.showers : null;
    const localDate = new Intl.DateTimeFormat('sv-SE', {
      timeZone: data.timezone, year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const localClock = new Intl.DateTimeFormat('sv-SE', {
      timeZone: data.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const observedAt = Number.isFinite(current.time)
      ? localDate.format(current.time * 1000) + 'T' + localClock.format(current.time * 1000)
      : current.time;
    return {
      current: {
        temp: current.temperature_2m, feels: current.apparent_temperature, humidity: current.relative_humidity_2m,
        cloud: current.cloud_cover ?? null, gust: current.wind_gusts_10m ?? null,
        isDay: current.is_day ?? null, snowDepth: current.snow_depth ?? null,
        visibility: current.visibility ?? null,
        direction: current.wind_direction_10m ?? null,
        precipitation: Number.isFinite(current.precipitation) && current.interval > 0 ? current.precipitation * 3600 / current.interval : null,
        snow: Number.isFinite(current.snowfall) && current.interval > 0 ? current.snowfall * 3600 / current.interval : null,
        wind: current.wind_speed_10m, rain: rainTotal !== null && current.interval > 0 ? rainTotal * 3600 / current.interval : null,
        code: current.weather_code
      },
      days: daily.time.map((time, i) => ({date: Number.isFinite(time) ? localDate.format(time * 1000) : time, min: daily.temperature_2m_min[i], max: daily.temperature_2m_max[i],
        sunrise: Number.isFinite(daily.sunrise?.[i]) ? daily.sunrise[i] * 1000 : null,
        sunset: Number.isFinite(daily.sunset?.[i]) ? daily.sunset[i] * 1000 : null,
        wind: daily.wind_speed_10m_max?.[i] ?? null, precipitation: daily.precipitation_sum?.[i] ?? null, code: daily.weather_code[i], chance: daily.precipitation_probability_max[i]})),
      hours: hourlyForecast(data.hourly, current.time),
      timezone: data.timezone, observedAt, source
    };
  }

  function forecastRequest(place){
    const url = new URL(forecastUrl);
    url.search = new URLSearchParams({latitude: place.lat, longitude: place.lon,
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,visibility,precipitation,rain,showers,snowfall,snow_depth,is_day,weather_code',
      hourly: 'temperature_2m,weather_code,is_day,precipitation_probability,wind_speed_10m,apparent_temperature,uv_index,wind_gusts_10m,rain,showers',
      daily: 'temperature_2m_min,temperature_2m_max,weather_code,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,sunrise,sunset',
      forecast_days: '5', timezone: 'auto', timeformat: 'unixtime'});
    return url;
  }
  async function forecast(place, signal) {
    if (!validCoordinates(place?.lat, place?.lon)) throw new Error('Geçersiz konum.');
    const url=forecastRequest(place);
    const first=window.ameFirstWeather;
    if(first) {
      delete window.ameFirstWeather;
      if(first.url===url.href) {
        const result=await first.response;
        signal?.throwIfAborted();
        if(result) return normalizeForecast(result,'live');
      } else {first.ctrl.abort();}
    }
    return normalizeForecast(await json(url, 12000, signal), 'live');
  }

  function fold(value) {
    return String(value ?? '').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');
  }

  function countryName(code, fallback = '') {
    return /^[A-Z]{2}$/.test(code) ? countries.of(code) : fallback;
  }

  function fromRows(rows, kind) {
    return rows.map(([name, aliases, countryCode, lat, lon, region]) => {
      const country = countryName(countryCode);
      const names = [name, ...aliases.split('|').filter(Boolean)].map(fold);
      const info = kind === 'region' ? 'Temsili konum' : region;
      const context = [region, country, countryCode, countryCode === 'US' ? 'ABD USA United States' : ''].map(fold).join(' ');
      return {place: {name, region: info || '', country, lat, lon, kind}, names, context};
    });
  }

  // GeoNames settlement records and Natural Earth first-order administrative label points.
  // Each administrative area's forecast is for its representative point.
  function localIndex() {
    if (!gazetteer) gazetteer = Promise.all(['places', 'regions'].map(async file => {
      const rows = await json(new URL(file + '.json', assetRoot), 4500);
      return fromRows(rows, file === 'regions' ? 'region' : 'place');
    })).then(parts => parts.flat()).catch(error => { gazetteer = undefined; throw error; });
    return gazetteer;
  }

  function coordinateResult(query) {
    const match = query.trim().match(/^([+-]?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*([+-]?\d{1,3}(?:\.\d+)?)$/);
    if (!match) return null;
    const lat = Number(match[1]), lon = Number(match[2]);
    return validCoordinates(lat, lon) ? [{name: `${lat}°, ${lon}°`, region: 'Koordinat', country: '', lat, lon, kind: 'coordinate'}] : [];
  }

  async function suggest(query) {
    const coordinates = coordinateResult(query);
    if (coordinates) return coordinates;
    const [name, ...rest] = fold(query).split(',').map(word => word.trim()).filter(Boolean);
    if (!name || name.length < 2) return [];
    const index = await localIndex();
    const groups = [[], [], []];
    for (const row of index) {
      if (!rest.every(word => row.context.includes(word))) continue;
      const group = row.names.some(x => x === name) ? 0 : row.names.some(x => x.startsWith(name)) ? 1 : 2;
      if (group === 2 && (!row.names.some(x => x.includes(name)) || name.length < 3)) continue;
      if (groups[group].length < 15) groups[group].push(row.place);
    }
    return groups.flat().slice(0, 15);
  }

  async function searchCities(query, signal) {
    const url = new URL(cityUrl);
    url.search = new URLSearchParams({name: query, language: 'tr', count: '12'});
    const data = await json(url, 5000, signal);
    return (data.results || []).map(row => ({name: row.name, region: row.admin1 || '', country: countryName(row.country_code, row.country),
      lat: row.latitude, lon: row.longitude, kind: 'place'}));
  }

  async function searchBoundaries(query, signal) {
    const url = new URL(boundaryUrl);
    url.search = new URLSearchParams({q: query, limit: '7'});
    for (const layer of ['city', 'district', 'county', 'locality', 'state']) url.searchParams.append('layer', layer);
    const data = await json(url, 5500, signal);
    return (data.features || []).map(feature => {
      const row = feature.properties, [lon, lat] = feature.geometry.coordinates;
      return {name: row.name, region: row.type === 'state' ? 'Temsili konum' : row.state || row.county || '',
        country: countryName(row.countrycode?.toUpperCase(), row.country), lat, lon, kind: row.type === 'state' ? 'region' : 'place'};
    });
  }

  function distinctPlaces(rows) {
    const result = [];
    for (const place of rows) {
      if (!place.name || !validCoordinates(place.lat, place.lon)) continue;
      const hasPlace = result.some(other => other.kind === place.kind && fold(other.country) === fold(place.country) &&
        ((Math.abs(other.lat - place.lat) < 0.0002 && Math.abs(other.lon - place.lon) < 0.0002) ||
          (fold(other.name) === fold(place.name) &&
            (place.kind === 'region' || (Math.abs(other.lat - place.lat) < 0.08 && Math.abs(other.lon - place.lon) < 0.08)))));
      if (!hasPlace) result.push(place);
    }
    return result;
  }

  async function search(query, signal, localResults) {
    const key = fold(query);
    if (key.length < 2) return [];
    signal?.throwIfAborted();
    const coordinates = coordinateResult(query);
    if (coordinates) return coordinates;
    if (searchCache.has(key)) return searchCache.get(key);
    const results = await Promise.allSettled([localResults || suggest(query), searchCities(query, signal), searchBoundaries(query, signal)]);
    signal?.throwIfAborted();
    const [local, towns, boundaries] = results.map(result => result.status === 'fulfilled' ? result.value : []);
    const lookupName = key.split(',')[0].trim();
    const isExact = place => fold(place.name) === lookupName;
    const firstLocal = local.filter(place => isExact(place) || place.kind === 'region').slice(0, 4);
    const places = distinctPlaces([...firstLocal, ...towns.filter(isExact), ...boundaries.filter(isExact), ...local, ...towns, ...boundaries]).slice(0, 14);
    if (!places.length && results.slice(1).every(result => result.status === 'rejected')) throw new Error('Konum arama servisine ulaşılamadı.');
    if (results.slice(1).every(result => result.status === 'fulfilled')) {
      if (searchCache.size >= 40) searchCache.delete(searchCache.keys().next().value);
      searchCache.set(key, places);
    }
    return places;
  }

  window.Weather = Object.freeze({initialPlace, json, forecast, suggest, search, condition, rainMode, snowMode, fogLevel, sceneMode, isWinter, windLabel, cloudLabel, precipitationLabel, windDirection});
})();
