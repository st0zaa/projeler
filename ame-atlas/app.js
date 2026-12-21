(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const scenes = window.AmeScenes;
  const characterMode = document.body.dataset.characterMode === 'true';
  const storage = {
    get(key) { try { return JSON.parse(localStorage.getItem('ame.atlas.' + key)); } catch { return null; } },
    set(key,value) { try { localStorage.setItem('ame.atlas.' + key, JSON.stringify(value)); } catch {} }
  };
  const fmt = new Intl.NumberFormat(window.AmeLocale || 'tr-TR',{maximumFractionDigits:1});
  const regionText = p => [...new Set([p.region,p.country].filter(v=>v && v!==p.name))].join(', ');
  const placeKey = p => p.lat.toFixed(3)+','+p.lon.toFixed(3);
  function isPlace(place) {return place && typeof place.name==='string' && [place.lat,place.lon].every(Number.isFinite) && Math.abs(place.lat)<=90 && Math.abs(place.lon)<=180;}
  function isForecast(data){return data?.current && typeof data.observedAt==='string' && data.days?.length===5;}
  const saved = storage.get('place');
  const explicitMode=storage.get('locationMode');
  let locationMode=explicitMode==='manual'||(!explicitMode&&isPlace(saved)&&saved.kind!=='approximate'&&placeKey(saved)!==placeKey(Weather.initialPlace))?'manual':'auto';
  let place = isPlace(saved) ? saved : Weather.initialPlace;
  let locationSource=locationMode==='manual'?'manual':'fallback';
  let startupTicket=0, starting=true;
  const en=document.documentElement.lang==='en';
  const lang=(tr,english)=>en?english:tr;
  let forecasts = storage.get('forecasts') || {};
  let data, dataState, request, lastAttempt=0;
  let unit = storage.get('unit')==='F'?'F':'C';
  const preview = new URLSearchParams(location.search).get('scene');
  let auto = !Object.hasOwn(scenes, preview);
  const fogInput = $('fog-intensity');
  const stage = $('weather-stage');
  const sky = new AmeSky(stage);
  const skyRange = $('sky-minute');
  // On phones the scene and its time control must fit on screen together.
  const narrowScreen = matchMedia('(max-width: 650px)');
  function positionPreview() {
    const panel = $('sky-preview');
    if (narrowScreen.matches) $('hero').querySelector('.hero-content').prepend(panel);
    else $('hero').after(panel);
  }
  narrowScreen.addEventListener('change',positionPreview);
  positionPreview();
  const hourParam = new URLSearchParams(location.search).get('sky');
  const clockMatch = /^(\d|[01]\d|2[0-3])(?::([0-5]\d))?$/.exec(hourParam);
  let previewMinute = !auto && AmeDaylight.openSky(preview) && clockMatch
    ? Number(clockMatch[1]) * 60 + Number(clockMatch[2] || 0) : null;
  const previewTime = () => [Math.floor(previewMinute / 60), previewMinute % 60]
    .map(v => String(v).padStart(2,'0')).join(':');
  if (previewMinute !== null) fogInput.value = 'none';
  let previewTimer, skyInput;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const fogPresets = Object.freeze({none: 0, light: 0.25, medium: 0.53, heavy: 0.88});
  let activeMode, paused=false, wantsMusic=false, musicGeneration=0;
  let motion, motionTicket=0, motionTimer=0;
  const avifFiles = new Set(["nature-light-mobile", "nature-snow-medium", "nature-wind-cloud", "medium-mobile", "summer-hot-mobile", "clear-mobile", "nature-wind-cloud-mobile", "nature-rainbow-mobile", "heavy-mobile", "nature-clear", "snow-blizzard-mobile", "wind-rain-mobile", "nature-wind-clear-mobile", "cloudy-mobile", "nature-cloudy", "nature-medium-mobile", "nature-snow-medium-mobile", "wind-clear-mobile", "nature-medium", "nature-fog-dense-mobile", "snow-sleet-mobile", "nature-heavy-mobile", "nature-wind-rain-mobile", "nature-snow-light", "nature-cloudy-mobile", "nature-snow-blizzard-mobile", "nature-snow-sleet-mobile", "nature-summer-hot-mobile", "nature-clear-mobile", "nature-light", "nature-snow-light-mobile", "rainbow-mobile", "snow-thaw-mobile", "nature-heavy", "nature-snow-thaw-mobile", "wind-cloud-mobile", "light-mobile"]);
  const formats=new Map();
  function sceneFile(mode) {
    const id=(characterMode?'':'nature-')+mode+(narrowScreen.matches?'-mobile':'');
    if(!formats.has(id)) formats.set(id,id+(window.ameAVIF && avifFiles.has(id)?'.avif':'.webp'));
    return formats.get(id);
  }
  window.ameSceneFile=sceneFile;
  let motionReady;
  function loadMotion(){
    if(window.SceneMotion)return Promise.resolve();
    if(!motionReady)motionReady=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='motion.js';
      script.onload=resolve;
      script.onerror=()=>{motionReady=null;reject(new Error('Animation module unavailable'));};
      document.head.append(script);
    });
    return motionReady;
  }
  function armMotion(mode, immediate=false) {
    const ticket=++motionTicket;
    clearTimeout(motionTimer);
    const canvas=$('scene-canvas');
    canvas.hidden=true;
    motion?.setPaused(true);
    if (!mode || ['fog-dense','clear','cloudy','snow-thaw','summer-hot','rainbow'].includes(mode) || reducedMotion.matches) return;
    if(!characterMode && (mode==='wind-clear'||mode==='wind-cloud'))return;
    const start=async()=>{
      if(ticket!==motionTicket || activeMode!==mode || document.hidden) return;
      try{await loadMotion()}catch{return}
      if(ticket!==motionTicket || activeMode!==mode || document.hidden) return;
      try {
        motion ||= new SceneMotion(canvas,{nature:!characterMode,compact:true});
        canvas.hidden=false;
        motion.setScene(mode);
        updateMotion();
      } catch { canvas.hidden=true; }
    };
    if(immediate) start();
    else {
      // Decode the same responsive image used as the background before compiling shaders.
      const picture=new Image();
      picture.src='assets/'+sceneFile(mode);
      picture.decode().catch(()=>{}).then(()=>{
        if(ticket!==motionTicket) return;
        motionTimer=setTimeout(()=>{
          if ('requestIdleCallback' in window) requestIdleCallback(start,{timeout:1000});
          else start();
        },550);
      });
    }
  }
  const audio=$('soundtrack');
  audio.volume=.52;
  const number = value=>Number.isFinite(value)?fmt.format(value):'—';
  function temperature(value) {return Number.isFinite(value)?String(Math.round(unit==='F'?value*9/5+32:value)):'—';}
  function dateLabel(day,options){return new Intl.DateTimeFormat(window.AmeLocale || 'tr-TR',{...options,timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));}
  function localToday(tz) {
    try {return new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());} catch{return '';}
  }
  const newElement=(tag,cls,content)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e;};
  function drawForecast(){
    const grid=$('forecast');grid.replaceChildren();
    if(!data){grid.append(newElement('p','empty-forecast',dataState==='pending'?'Tahmin yükleniyor…':'Bu konumun tahmini henüz alınamadı.'));return;}
    const today=localToday(data.timezone);
    for(const day of data.days){
      const first=day.date===today;
      const card=newElement('article','forecast-card'+(first?' today':''));
      const head=newElement('div','forecast-day');
      head.append(newElement('strong','',first?'Bugün':dateLabel(day.date,{weekday:'long'})), newElement('span','forecast-date',dateLabel(day.date,{day:'numeric',month:'short'})));
      const middle=newElement('div','forecast-middle'), image=newElement('span','forecast-icon'), values=newElement('span','forecast-numbers');
      image.innerHTML=wxIcon(day.code);values.textContent=temperature(day.max)+'°';values.append(newElement('small','',temperature(day.min)+'°'));
      values.setAttribute('aria-label','En yüksek '+temperature(day.max)+', en düşük '+temperature(day.min)+' derece.');middle.append(image,values);
      const bottom=newElement('div','forecast-bottom'), chance=newElement('span','chance');
      chance.innerHTML=icon('drop');chance.append(document.createTextNode(Number.isFinite(day.chance)?'%'+day.chance:'—'));chance.title='Yağış olasılığı';
      bottom.append(newElement('span','forecast-label',Weather.condition(day.code)),chance);card.append(head,middle,bottom);
      const extra = newElement('div','forecast-extra');
      const wind = newElement('span','',Number.isFinite(day.wind)?number(day.wind)+' km/sa · '+Weather.windLabel(day.wind).split(' · ').pop():'Rüzgâr verisi yok');
      const wet = newElement('span','',Number.isFinite(day.precipitation)?number(day.precipitation)+' mm yağış':'Yağış miktarı yok');
      wind.title='Günün en yüksek rüzgâr hızı';wet.title='Günlük toplam yağış';
      extra.append(wind,wet);card.append(extra);grid.append(card);
    }
  }
  const hourlyScroll = $('hourly-scroll');
  const hourlyPrev = $('hourly-prev');
  const hourlyNext = $('hourly-next');

  function updateHourControls() {
    hourlyPrev.disabled = hourlyScroll.scrollLeft < 2;
    const end = hourlyScroll.scrollWidth - hourlyScroll.clientWidth;
    hourlyNext.disabled = hourlyScroll.scrollLeft >= end - 2;
  }

  function scrollHours(direction) {
    hourlyScroll.scrollBy({
      left: direction * Math.max(100, hourlyScroll.clientWidth - 140),
      behavior: paused ? 'instant' : 'smooth'
    });
  }

  hourlyPrev.addEventListener('click', () => scrollHours(-1));
  hourlyNext.addEventListener('click', () => scrollHours(1));
  hourlyScroll.addEventListener('scroll', updateHourControls, {passive: true});
  window.addEventListener('resize', updateHourControls);

  function drawHourly() {
    const table = $('hourly-table');
    const status = $('hourly-status');
    const hours = (data?.hours ?? []).filter(hour => dataState === 'live' || hour.at >= Date.now());
    hourlyScroll.hidden = $('hourly-controls').hidden = !hours.length;
    status.hidden = hours.length >= 24;
    status.textContent = !hours.length
      ? dataState === 'pending' ? 'Saatlik tahmin yükleniyor…' : 'Gelecek saatlere ait tahmin henüz alınamadı.'
      : 'Şu anda ' + hours.length + ' saatlik tahmin gösteriliyor.';
    if (!hours.length) {
      table.replaceChildren();
      return;
    }

    const previousScroll = hourlyScroll.scrollLeft;
    const localClock = new Intl.DateTimeFormat(window.AmeLocale || 'tr-TR', {
      timeZone: data.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const localDate = new Intl.DateTimeFormat(window.AmeLocale || 'tr-TR', {
      timeZone: data.timezone, day: 'numeric', month: 'short'
    });
    const head = newElement('thead');
    const times = newElement('tr');
    const timeLabel = newElement('th', '', 'Saat');
    timeLabel.scope = 'col';
    times.append(timeLabel);
    for (const hour of hours) {
      const cell = newElement('th');
      cell.scope = 'col';
      const clock = newElement('time', '', localClock.format(hour.at));
      clock.dateTime = new Date(hour.at).toISOString();
      cell.append(clock, newElement('small', '', localDate.format(hour.at)));
      times.append(cell);
    }
    head.append(times);

    const body = newElement('tbody');
    const rows = [
      ['Hava', (cell, hour) => {
        if (!Number.isFinite(hour.code)) {
          cell.textContent = '—';
          return;
        }
        const image = newElement('span', 'hourly-icon');
        image.innerHTML = wxIcon(hour.code, hour.isDay);
        cell.append(image, newElement('span', 'hourly-condition', Weather.condition(hour.code)));
      }],
      ['Sıcaklık', (cell, hour) => {
        cell.className = 'hourly-temperature';
        cell.textContent = Number.isFinite(hour.temp) ? temperature(hour.temp) + '°' + unit : '—';
      }],
      ['Yağış olasılığı', (cell, hour) => {
        cell.textContent = Number.isFinite(hour.chance) ? '%' + number(hour.chance) : '—';
      }],
      ['Rüzgâr', (cell, hour) => {
        cell.textContent = Number.isFinite(hour.wind) ? number(hour.wind) + ' km/sa' : '—';
      }]
    ];
    for (const [label, renderCell] of rows) {
      const row = newElement('tr');
      const name = newElement('th', '', label);
      name.scope = 'row';
      row.append(name);
      for (const hour of hours) {
        const cell = newElement('td');
        renderCell(cell, hour);
        row.append(cell);
      }
      body.append(row);
    }
    table.replaceChildren(head, body);
    hourlyScroll.scrollLeft = previousScroll;
    updateHourControls();
  }

  const guide = new AmeGuide({storage,placeKey,isPlace,selectPlace});
  function drawWeather(){

    const curr=data?.current;
    const winter=curr?Weather.snowMode(curr):null;
    const fog = Weather.fogLevel(curr);
    const mixed=winter==='snow-sleet';
    $('location').textContent=place.name;$('region').textContent=regionText(place)||'Seçili koordinatlar';
    $('location-source').textContent=locationSource==='server'
      ?lang('Yaklaşık ağ konumu','Approximate network location')
      :locationSource==='fallback'?lang('Örnek konum · Aramadan değiştirebilirsin','Default location · Change using search')
      :locationSource==='saved'?lang('Son bilinen yaklaşık konum','Last known approximate location'):'';
    $('location-source').hidden=!$('location-source').textContent;
    $('save-place').disabled=false;
    $('current-temp').textContent=temperature(curr?.temp);$('hero-unit').textContent='°'+unit;
    const winterCodes={'snow-light':71,'snow-medium':73,'snow-blizzard':86,'snow-sleet':'sleet'};
    $('hero-weather-icon').innerHTML=curr?wxIcon(winterCodes[winter]??curr.code,curr.isDay):'';
    const weatherText=mixed?'Karla karışık yağmur':winter==='snow-blizzard'?'Karla birlikte fırtına':
      winter && ![71,73,75,77,85,86].includes(curr.code)?Weather.condition(winterCodes[winter]):Weather.condition(curr?.code);
    $('weather-condition').textContent=curr?weatherText:dataState==='pending'?'Veriler yükleniyor':'Hava verisi alınamadı';
    $('feels').textContent=Number.isFinite(curr?.feels)?'Hissedilen '+temperature(curr.feels)+'°'+unit:'';
    $('humidity').textContent=Number.isFinite(curr?.humidity)?'%'+number(curr.humidity):'—';
    const stamp=$('data-state');stamp.className='data-state '+dataState;
    stamp.querySelector('span').textContent=dataState==='live'?'Güncel hava':data?'Kayıtlı rapor':dataState==='pending'?'Güncelleniyor':'Çevrimdışı';
    if(data){
      const day=data.observedAt.slice(0,10),clock=data.observedAt.slice(11,16);
      const currentYear=localToday(data.timezone).slice(0,4);
      $('report-date').textContent=dateLabel(day,{day:'numeric',month:'long',...(currentYear!==day.slice(0,4)?{year:'numeric'}:{})})+' · '+clock;
      $('report-date').title='Konumun yerel saati · '+data.timezone;
    }else{$('report-date').textContent='';}
    $('celsius').setAttribute('aria-pressed',unit==='C');$('fahrenheit').setAttribute('aria-pressed',unit==='F');
    drawDetails(curr, fog);
    if (auto) setScene(curr ? Weather.sceneMode(curr) : null);
    else paintFog();
    guide.render(place,data,unit,dataState);
    scheduleDetails();
  }
  let detailFrame=0;
  function scheduleDetails(){
    if(detailFrame)return;
    detailFrame=requestAnimationFrame(()=>{
      detailFrame=0;
      drawForecast();
      drawHourly();
    });
  }
  function drawDetails(current, fog) {
    const wind = current?.wind, cloud = current?.cloud, wet = current?.precipitation;
    $('wind-level').textContent = Weather.windLabel(wind);
    $('cloud-value').textContent = Number.isFinite(cloud) ? '%'+number(cloud) : '—';
    $('cloud-level').textContent = Weather.cloudLabel(cloud);
    $('precip-value').textContent = Number.isFinite(wet) ? number(wet)+' mm/sa' : '—';
    $('precip-level').textContent = Weather.precipitationLabel(wet);
    $('detail-wind').textContent = Number.isFinite(wind) ? number(wind)+' km/sa' : '—';
    const direction = Weather.windDirection(current?.direction);
    const gust = Number.isFinite(current?.gust) ? 'Hamleler '+number(current.gust)+' km/sa' : '';
    $('wind-extra').textContent = [direction ? direction+' yönünden' : '', gust].filter(Boolean).join(' · ');
    const winter = current && Weather.snowMode(current);
    $('precip-extra').textContent = winter && Number.isFinite(current.snow)
      ? 'Kar: ' + number(current.snow) + ' cm/sa · Üstte su eşdeğeri'
      : winter ? 'Kar dahil, su eşdeğeri yağış miktarı' : 'Toplam saatlik yağış miktarı';
    const visibility = current?.visibility;
    $('visibility-value').textContent = !Number.isFinite(visibility) ? '—'
      : visibility < 1000 ? number(visibility) + ' m' : number(visibility / 1000) + ' km';
    $('visibility-level').textContent = fog?.label ?? (Number.isFinite(visibility) ? 'Model tahmini' : 'Veri yok');
    const summary = [Weather.cloudLabel(cloud), Weather.windLabel(wind), Weather.precipitationLabel(wet)]
      .map(label => label.split(' · ').pop());
    if (fog) summary.push(fog.label.toLocaleLowerCase('tr'));
    $('weather-summary').textContent = current ? summary.join(' · ') : 'Hava ayrıntıları yükleniyor';
  }
  function setNotice(message,retry=false){
    const box=$('data-notice');box.replaceChildren();box.hidden=!message;
    if(!message)return;box.append(document.createTextNode(message+' '));
    if(retry){const b=newElement('button','','Yeniden dene');b.type='button';b.onclick=()=>loadForecast(false);box.append(b);}
  }
  function useFallback(){
    const stored=forecasts[placeKey(place)];
    // Only use a real previously fetched forecast; the bundled sample is outdated.
    data=isForecast(stored) && stored.days.some(day=>day.date===localToday(stored.timezone)) ? stored : null;
    dataState=data?'cached':'pending';
  }
  async function loadForecast(changed){
    if(request)request.abort();
    const ctrl=new AbortController();request=ctrl;lastAttempt=Date.now();setNotice('');
    if(changed){hourlyScroll.scrollLeft = 0;enableAuto();useFallback();drawWeather();}
    try{
      const fresh=await Weather.forecast(place,ctrl.signal);
      if(ctrl.signal.aborted)return;
      data=fresh;dataState='live';
      const key=placeKey(place);
      delete forecasts[key];forecasts[key]=fresh;forecasts=Object.fromEntries(Object.entries(forecasts).slice(-10));storage.set('forecasts',forecasts);
      drawWeather();
    }catch{
      if(ctrl.signal.aborted)return;dataState=data?'cached':'error';drawWeather();
      setNotice(data?'Güncel veri alınamadı. Son kayıt, raporun yerel saatiyle gösteriliyor.':'Hava servisine ulaşılamadı. Bu konum için kayıtlı rapor bulunmuyor.',true);
    }
  }
  function applyUnit(value){unit=value;storage.set('unit',unit);drawWeather();}
  $('celsius').onclick=()=>applyUnit('C');$('fahrenheit').onclick=()=>applyUnit('F');
  function drawPlayback(){
    const playing=wantsMusic && !paused;
    $('music-toggle').setAttribute('aria-pressed',String(playing));$('music-play').innerHTML=icon(playing?'pause':'play');
    const label=playing?'Sesi ve animasyonu durdur':'Sesi aç';
    $('music-toggle').setAttribute('aria-label',label);$('music-toggle').title=label;
  }
  async function startMusic(){
    const current=++musicGeneration;
    try {await audio.play();if(current===musicGeneration)drawPlayback();}
    catch(e){if(current!==musicGeneration||e.name==='AbortError')return;wantsMusic=false;drawPlayback();$('scene-state').textContent='Müzik açılamadı. Tekrar dene.';}
  }
  let windowActive=false, previousPlayback;
  window.AmeWindowScene={
    name:()=>activeMode||'clear',
    enter(){
      previousPlayback={paused,wantsMusic,mode:activeMode};
      windowActive=true;
      ++musicGeneration;wantsMusic=false;audio.pause();
      paused=false;
      if(!activeMode)setScene('clear');
      updateMotion();
    },
    exit(){
      windowActive=false;
      paused=previousPlayback.paused;wantsMusic=previousPlayback.wantsMusic;
      if(auto && !data)setScene(null);
      if(wantsMusic && activeMode)startMusic();
      updateMotion();
    }
  };
  function setScene(mode){
    if(!mode && windowActive)mode='clear';
    if (!mode || !scenes[mode]) {
      activeMode=null;
      stage.removeAttribute('data-scene');
      stage.dataset.loading='true';
      if (dataState==='error') stage.style.backgroundImage='none';
      armMotion(null);
      ++musicGeneration; audio.pause(); audio.removeAttribute('src'); audio.load();
      $('scene-state').textContent='Hava verisi bekleniyor';
      $('sky-preview').hidden = $('fog-preview').hidden = true;
      $('auto-toggle').setAttribute('aria-checked',String(auto));
      paintFog();
      return;
    }
    const key=mode, scene=scenes[key];
    if (auto && data) {
      try { sessionStorage.setItem('ame.weatherBackdrop', JSON.stringify({mode:key, time:Date.now()})); } catch {}
    }
    if(mode!==activeMode){
      const previousKey=activeMode;
      const previousTrack=scenes[previousKey]?.audio || previousKey;
      activeMode=mode;
      const hero=stage;
      hero.dataset.scene=mode;
      delete hero.dataset.loading;
      if(windowActive)window.dispatchEvent(new Event('ame-scene'));
      const path='assets/'+sceneFile(key);
      const priority=new Image();
      priority.fetchPriority='high';
      priority.src=path;
      hero.style.backgroundImage='url("'+path+'")';
      armMotion(mode);
      updateMotion();
      const nextTrack=scene.audio || key;
      if(previousTrack!==nextTrack){
        ++musicGeneration;audio.src='assets/'+nextTrack+'.mp3';$('track').textContent=scene.track;
        if(wantsMusic)startMusic();else drawPlayback();
      }
    }
    $('auto-toggle').setAttribute('aria-checked',String(auto));
    $('fog-preview').hidden = auto;
    $('fog-scene-note').textContent = scene.fog;
    paintFog();
  }
  function paintFog() {
    const hero = stage;
    const dedicatedScene = activeMode === 'fog-dense';
    const liveDensity = Weather.fogLevel(data?.current)?.opacity ?? 0;
    const simulation = !auto && Object.hasOwn(fogPresets, fogInput.value);
    const density = simulation ? fogPresets[fogInput.value] : dedicatedScene ? 1 : liveDensity;
    hero.style.setProperty('--fog-density', density);
    hero.dataset.fog = density === 0 ? 'none' : dedicatedScene ? 'dense' : 'overlay';
    skyInput = {place, data, mode:activeMode, fog:density, character:characterMode};
    refreshSky();
  }

  function renderSky() {
    if (!skyInput) return;
    const time = previewMinute === null ? '' : previewTime();
    if (time) {
      skyRange.value = previewMinute;
      skyRange.setAttribute('aria-valuetext',time);
      $('sky-time').textContent = time;
    }
    if (activeMode) {
      $('scene-state').textContent = auto ? '' : 'Önizleme · ' + scenes[activeMode].title + (time ? ' · Yaz günü · ' + time : '');
    }
    sky.set({...skyInput, paused, preview:previewMinute});
  }
  function refreshSky() {
    const demo = previewMinute !== null;
    $('sky-preview').hidden = auto || !AmeDaylight.openSky(activeMode);
    $('sky-toggle').setAttribute('aria-pressed',String(demo));
    $('sky-toggle').textContent = demo ? 'Yerel saate dön' : 'Yaz gününü önizle';
    $('sky-clock').hidden = !demo;
    renderSky();
    clearInterval(previewTimer);
    if (demo && !paused && !document.hidden && !reducedMotion.matches) {
      previewTimer = setInterval(() => {
        if (!sky.visible || skyRange.matches(':active')) return;
        previewMinute = (previewMinute + 2) % 1440;
        renderSky();
      },100);
    }
  }
  $('sky-toggle').addEventListener('click', () => {
    previewMinute = previewMinute === null ? Number(skyRange.value) : null;
    fogInput.value = previewMinute === null ? 'weather' : 'none';
    const url = new URL(location.href);
    if (previewMinute === null) url.searchParams.delete('sky');
    else {
      url.searchParams.set('scene',activeMode);
      url.searchParams.set('sky',previewTime());
    }
    history.replaceState(null,'',url);
    paintFog();
  });
  skyRange.addEventListener('input', () => {
    previewMinute = Number(skyRange.value);
    renderSky();
  });
  skyRange.addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set('sky',previewTime());
    history.replaceState(null,'',url);
  });
  document.addEventListener('visibilitychange',refreshSky);
  reducedMotion.addEventListener('change',()=>{refreshSky();armMotion(activeMode);});
  narrowScreen.addEventListener('change',()=>{
    if(activeMode){stage.style.backgroundImage='url("assets/'+sceneFile(activeMode)+'")';refreshSky();armMotion(activeMode);}
  });
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && activeMode && $('scene-canvas').hidden) armMotion(activeMode);
  });
  fogInput.addEventListener('change', paintFog);
  $('music-toggle').addEventListener('click',()=>{
    wantsMusic=!wantsMusic;
    paused=!wantsMusic;
    if(paused){++musicGeneration;audio.pause();}
    else {startMusic();if($('scene-canvas').hidden)armMotion(activeMode,true);}
    updateMotion();
  });
  ['play','pause','ended'].forEach(event=>audio.addEventListener(event,drawPlayback));
  function enableAuto() {
    auto = true;
    previewMinute = null;
    fogInput.value = 'weather';
    const url = new URL(location.href);
    if (url.searchParams.has('scene') || url.searchParams.has('sky')) {
      url.searchParams.delete('sky');
      url.searchParams.delete('scene');
      history.replaceState(null, '', url);
    }
  }
  $('auto-toggle').onclick=()=>{
    if (auto) auto = false;
    else enableAuto();
    setScene(auto?(data?Weather.sceneMode(data.current):null):activeMode);
    $('announcement').textContent=auto?'Hava durumuna göre otomatik sahne seçimi açık.':'Sahne önizlemesi açıldı.';
  };
  function updateMotion(){
    motion?.setPaused(paused || $('scene-canvas').hidden);
    stage.classList.toggle('motion-paused', paused);
    if (skyInput?.mode === activeMode) refreshSky();
    drawPlayback();
  }
  paused=false;updateMotion();
  function selectPlace(next,source='manual'){
    if(!isPlace(next))return;
    ++startupTicket;starting=false;
    locationMode=source==='device'?'device':source==='server'?'auto':'manual';
    locationSource=source;
    place=next;
    storage.set('locationMode',locationMode);storage.set('place',next);
    window.dispatchEvent(new Event('ame-place'));searchInput.value='';closeMenu();loadForecast(true);
  }
  const suggestions=[
    Weather.initialPlace,
    {name:'Samsun',region:'Samsun',country:'Türkiye',lat:41.2867,lon:36.33},
    {name:'Tokyo',region:'Tokyo',country:'Japonya',lat:35.6895,lon:139.6917},
    {name:'New York',region:'New York',country:'Amerika Birleşik Devletleri',lat:40.7143,lon:-74.006}
  ];
  const searchInput=$('place-search'),menu=$('search-menu');
  let results=[],cursor=-1,searchRequest,searchTimer,queryVersion=0,locationTicket=0;
  function closeMenu(){
    ++queryVersion;++locationTicket;clearTimeout(searchTimer);searchRequest?.abort();
    menu.hidden=true;searchInput.setAttribute('aria-expanded','false');searchInput.removeAttribute('aria-activedescendant');
  }
  function renderResults(list,message=''){
    results=list;cursor=-1;searchInput.removeAttribute('aria-activedescendant');$('results').replaceChildren();$('search-note').textContent=message;
    list.forEach((p,i)=>{
      const b=newElement('button');b.type='button';b.id='option-'+i;b.setAttribute('role','option');b.setAttribute('aria-selected','false');b.tabIndex=-1;
      const ic=newElement('i','ico');ic.innerHTML=icon(p.kind==='region'?'globe':'pin');const wrap=newElement('span');wrap.append(newElement('strong','',p.name),newElement('small','',regionText(p)));
      b.append(ic,wrap);b.onclick=()=>selectPlace(p);$('results').append(b);
    });
  }
  function openSearch(){
    ++locationTicket;const version=++queryVersion;
    clearTimeout(searchTimer);searchRequest?.abort();menu.hidden=false;searchInput.setAttribute('aria-expanded','true');
    const query=searchInput.value.trim();
    if(query.length<2){$('option-label').textContent='Önerilen konumlar';renderResults(suggestions,query?'En az iki harf gir.':'');return;}
    $('option-label').textContent='Konum sonuçları';renderResults([],'Aranıyor…');
    const ctrl=new AbortController();searchRequest=ctrl;
    searchTimer=setTimeout(async()=>{
      let finished=false;
      const localResults=Weather.suggest(query);
      localResults.then(places=>{
        if(!finished && version===queryVersion && places.length)renderResults(places.slice(0,9));
      }).catch(()=>{});
      try{
        const found=await Weather.search(query,ctrl.signal,localResults);
        if(version!==queryVersion)return;
        finished=true;
        // Preserve the keyboard selection while the remote results arrive.
        const selected=results[cursor];
        if(found.length || !results.length) {
          renderResults(found.slice(0,12),found.length?'':'Sonuç bulunamadı. Bölge adını veya koordinatları dene.');
          if(selected) {
            cursor=results.findIndex(p=>p.lat===selected.lat && p.lon===selected.lon && p.name===selected.name);
            if(cursor>=0) {
              $('option-'+cursor).setAttribute('aria-selected','true');
              searchInput.setAttribute('aria-activedescendant','option-'+cursor);
            }
          }
        }
      }catch{if(version===queryVersion){finished=true;$('search-note').textContent=results.length?'Kayıtlı konumlar gösteriliyor.':'Konum arama servisine ulaşılamadı.';}}
    },210);
  }
  searchInput.addEventListener('focus',openSearch);searchInput.addEventListener('input',openSearch);
  searchInput.addEventListener('click',()=>{if(menu.hidden)openSearch();});
  searchInput.addEventListener('keydown',event=>{
    if(event.key==='Enter' && searchInput.value.trim().toLocaleUpperCase('tr-TR')==='STOSA'){
      event.preventDefault();closeMenu();
      if (!characterMode) { try { sessionStorage.setItem('ame.secret','unlocked'); } catch {} }
      const target=new URL(characterMode?'index.html':'deneme.html', location.href);
      if(!auto && activeMode)target.searchParams.set('scene',activeMode);
      if(previewMinute !== null)target.searchParams.set('sky',previewTime());
      location.assign(target.href);return;
    }
    if(event.key==='Escape'){event.preventDefault();closeMenu();return;}
    if(menu.hidden)return;
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();if(!results.length)return;
      cursor=event.key==='ArrowDown'?(cursor+1)%results.length:(cursor<=0?results.length-1:cursor-1);
      for(const [i,el] of Array.from($('results').children).entries())el.setAttribute('aria-selected',String(i===cursor));
      searchInput.setAttribute('aria-activedescendant','option-'+cursor);$('option-'+cursor).scrollIntoView({block:'nearest'});
    }else if(event.key==='Enter'&&results.length){event.preventDefault();selectPlace(results[cursor<0?0:cursor]);}
  });
  document.addEventListener('pointerdown',e=>{if(!$('search-wrap').contains(e.target))closeMenu();});
  document.addEventListener('focusin',e=>{if(!$('search-wrap').contains(e.target)&&!menu.hidden)closeMenu();});
  document.addEventListener('keydown',e=>{if(!windowActive&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&e.target!==searchInput){e.preventDefault();searchInput.focus();}});
  $('locate-auto').hidden=!window.amePages;
  $('locate-auto').onclick=async()=>{
    const ticket=++locationTicket;
    $('search-note').textContent=lang('Yaklaşık konum belirleniyor…','Finding approximate location…');
    const next=await AmeLocation.locate();
    if(ticket!==locationTicket)return;
    if(next)selectPlace(next,'server');
    else $('search-note').textContent=lang('Yaklaşık konum alınamadı. Şehir ara veya konum iznini kullan.','Approximate location unavailable. Search for a city or use device location.');
  };
  function devicePlace(pos) {
    const lat=+pos.coords.latitude.toFixed(3),lon=+pos.coords.longitude.toFixed(3);
    return {name:lang('Konumum','My location'),region:number(lat)+'° / '+number(lon)+'°',country:'',lat,lon,kind:'coordinate'};
  }
  $('locate').onclick=()=>{
    const ticket=++locationTicket;
    if(!navigator.geolocation){$('search-note').textContent='Tarayıcı konum erişimini desteklemiyor.';return;}
    $('search-note').textContent='Konum izni bekleniyor…';
    navigator.geolocation.getCurrentPosition(pos=>{
      if(ticket!==locationTicket)return;
      selectPlace(devicePlace(pos),window.amePages?'manual':'device');
    },err=>{if(ticket===locationTicket)$('search-note').textContent=err.code===1?'Konum izni verilmedi. Arama kutusundan bir yer seçebilirsin.':'Konum alınamadı. Arama kutusundan bir yer seçebilirsin.';},{timeout:10000,maximumAge:120000});
  };
  async function start() {
    const ticket=++startupTicket;
    $('save-place').disabled=true;
    if(!window.amePages && explicitMode==='device' && isPlace(saved)){
      locationSource='saved';
      try{
        const permission=await navigator.permissions?.query({name:'geolocation'});
        if(ticket!==startupTicket)return;
        if(permission?.state==='granted'){
          const result=await new Promise(resolve=>navigator.geolocation.getCurrentPosition(p=>resolve(devicePlace(p)),()=>resolve(null),{maximumAge:300000,timeout:1600}));
          if(ticket!==startupTicket)return;
          if(result){place=result;locationSource='device';storage.set('place',place);}
        }
      }catch{}
      if(ticket!==startupTicket)return;
    }else if(locationMode==='auto'){
      const next=await AmeLocation.locate(true);
      if(ticket!==startupTicket)return;
      if(next){
        place=next;locationSource='server';storage.set('place',next);
        storage.set('locationMode','auto');
      }else if(isPlace(saved)&&saved.kind==='approximate'){
        place=saved;locationSource='saved';
      }else{
        place=Weather.initialPlace;locationSource='fallback';
      }
    }
    starting=false;
    window.dispatchEvent(new Event('ame-place'));
    useFallback();
    if (!auto) setScene(preview);
    drawWeather();
    loadForecast(false);
  }
  start();
  setInterval(()=>{if(!document.hidden&&!starting)loadForecast(false);},15*60*1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!starting&&Date.now()-lastAttempt>15*60*1000)loadForecast(false);});
})();
