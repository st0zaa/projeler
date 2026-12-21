(() => {
  'use strict';
  async function locate(useEarly=false) {
    if(!window.amePages)return null;
    try {
      let value;
      if (useEarly && window.ameLocationResponse) {
        value=await window.ameLocationResponse;
      } else {
        const response = await fetch(new URL('./api/location', location.href), {
          cache: 'no-store', signal: AbortSignal.timeout(2200), headers: {Accept:'application/json'}
        });
        if (!response.ok) return null;
        value=await response.json();
      }
      if (!value || !Number.isFinite(value.lat) || !Number.isFinite(value.lon) ||
          Math.abs(value.lat)>90 || Math.abs(value.lon)>180 || typeof value.name!=='string') return null;
      let country=value.countryCode || '';
      try { if (/^[A-Z]{2}$/.test(country)) country=new Intl.DisplayNames([document.documentElement.lang],{type:'region'}).of(country); } catch {}
      return {name:value.name, region:value.region || '', country, lat:value.lat, lon:value.lon, kind:'approximate'};
    } catch { return null; }
  }
  window.AmeLocation={locate};
})();
