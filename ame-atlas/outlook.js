(() => {
  'use strict';
  const hour = 3600000;
  const day = 24*hour;
  const finite = Number.isFinite;
  const raining = observation => observation.rain>0 || Weather.rainMode({code:observation.code}) !== 'dry';

  // Rain totals belong to the hour ending at 'at'. Only the first wet spell
  // is displayed. The end is unknown when it extends beyond the forecast.
  function rainWindow(data, now) {
    const hours = data?.hours?.filter(h => h.at > now && h.at <= now+day) || [];
    if (!hours.length) return null;
    const active = raining(data.current);
    const i = active ? 0 : hours.findIndex(raining);
    if (i < 0) return {dry:true, hours:hours.length};
    const start = active ? now : Math.max(now,hours[i].at-hour);
    let end = null;
    for (let k=i;k<hours.length;k++) {
      if (!raining(hours[k])) {
        end = Math.max(hours[i].at,hours[k].at-hour);
        break;
      }
    }
    return {start,active,end,soon:!active && start === now};
  }

  function outing(data,now) {
    const slots = data?.hours?.filter(h => h.at >= now && h.at < now+day && h.isDay === 1 &&
      [h.temp,h.wind,h.chance,h.code].every(finite)) || [];
    if (!slots.length) return null;
    const today = AmeDaylight.localDate(now,data.timezone,0);
    const eligible = slots.filter(h => !raining(h) && h.code<45 && h.chance<60 && h.wind<39 &&
      !(h.gust>=62 || h.uv>=11 || h.temp>=38 || h.temp< -10));
    if (!eligible.length) return {poor:true};
    const sameDay = eligible.filter(h => AmeDaylight.localDate(h.at,data.timezone,0)===today);
    const score = h => Math.abs((h.feels??h.temp)-20)*2 + h.chance*.85 +
      h.wind*.55 + Math.max(0,(h.uv||0)-3)*3;
    return (sameDay.length ? sameDay : eligible).sort((a,b)=>score(a)-score(b))[0];
  }

  function nextSun(place,data,now) {
    const result = {};
    for (const delta of [0,day,day*2]) {
      const at = now+delta;
      const window = AmeDaylight.solarWindow(at,place,data);
      if (!delta && 'polarDay' in window) result.polar = window.polarDay;
      if (window.start>now && !result.rise) result.rise = window.start;
      if (window.end>now && !result.set) result.set = window.end;
    }
    return result;
  }

  function anniversaries(date) {
    const dates=[];
    for(let y=Number(date.slice(0,4))-1; dates.length<3; y--) {
      const dateKey = String(y) + date.slice(4);
      if(new Date(dateKey+'T12:00:00Z').toISOString().slice(0,10)===dateKey) dates.push(dateKey);
    }
    return dates;
  }

  function distance(place,lat,lon) {
    const rad = Math.PI / 180;
    const a = Math.sin((lat-place.lat)*rad/2)**2 +
      Math.cos(lat*rad)*Math.cos(place.lat*rad)*Math.sin((lon-place.lon)*rad/2)**2;
    return 12742*Math.asin(Math.min(1,Math.sqrt(a)));
  }

  // Use the atlas coastline as a coarse inland filter. Also verify the
  // returned marine model point, since providers can snap to a remote coast.
  let coastline;
  async function inland(place) {
    if (!coastline) coastline=await Weather.json('assets/land.json',5000);
    const sx = Math.cos(place.lat*Math.PI/180)*111.2, sy=111.2;
    const xy=([lon,lat])=>[(((lon-place.lon+540)%360)-180)*sx,(lat-place.lat)*sy];
    let inside=false, nearest=Infinity;
    for(const ring of coastline) {
      let previous=ring[ring.length-1];
      let [x,y]=xy(previous);
      for (const pt of ring) {
        const [u,v]=xy(pt), dx=u-x, dy=v-y;
        if(Math.abs(dx)<180*sx) {

          const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
          nearest=Math.min(nearest,(x+dx*t)**2+(y+dy*t)**2);
        }
        if ((previous[1]>place.lat)!==(pt[1]>place.lat) &&
            previous[0]+(place.lat-previous[1])*(pt[0]-previous[0])/(pt[1]-previous[1])>place.lon) inside=!inside;
        previous=pt; x=u; y=v;
      }
    }
    return inside && nearest>90**2;
  }

  const cache = new Map();
  async function get(host,path,place,params,signal,lifetime=15*60000) {
    const url=new URL('https://'+host+'.open-meteo.com/v1/'+path);
    url.search=new URLSearchParams({latitude:place.lat,longitude:place.lon,...params});
    const key=url.href, cached=cache.get(key);
    if(cached?.until>Date.now()) return cached.value;
    const value=await Weather.json(url,12000,signal);
    if(value.error) throw Error('No data');
    if(cache.size>120) cache.delete(cache.keys().next().value);
    cache.set(key,{value,until:Date.now()+lifetime});
    return value;
  }
  async function air(place,signal) {
    const result=await get('air-quality-api','air-quality',place,
      {current:'european_aqi,pm2_5,uv_index',timeformat:'unixtime'},signal);
    return result.current;
  }
  async function marine(place,signal) {
    if(await inland(place).catch(()=>false)) return {inland:true};
    signal.throwIfAborted();
    const result=await get('marine-api','marine',place,
      {current:'wave_height,sea_surface_temperature',cell_selection:'sea',timeformat:'unixtime'},signal);
    const km=distance(place,result.latitude,result.longitude);
    if(!finite(km)||km>65) return {inland:true};
    const {wave_height:wave,sea_surface_temperature:temp}=result.current||{};
    if(!finite(wave) && !finite(temp)) return {unavailable:true};
    return {temp,wave,km};
  }
  async function past(place,date,signal) {
    const result=await get('archive-api','archive',place,{start_date:date,end_date:date,
      daily:'temperature_2m_min,temperature_2m_max,precipitation_sum,weather_code',timezone:'auto'},signal,day);
    const row=result.daily;
    if(row?.time?.[0]!==date) throw Error('Missing date');
    return {date,min:row.temperature_2m_min?.[0],max:row.temperature_2m_max?.[0],
      precipitation:row.precipitation_sum?.[0],code:row.weather_code?.[0]};
  }
  window.Outlook=Object.freeze({rainWindow,outing,nextSun,anniversaries,distance,inland,air,marine,past});
})();
