(() => {
  const $=id=>document.getElementById(id),rank=document.body.dataset.page==='rank';
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  $('atlas-nav').className='site-header atlas-header';
  $('atlas-nav').innerHTML = `<div class="header-inner">
    <a class="brand" href="index.html"><img src="assets/mark.svg" alt="">Ame<span class="brand-second">Atlas</span></a>
    <nav aria-label="Ana gezinme">
      <a href="index.html">Hava durumu</a>
      <a href="enler.html" aria-current="location">Şehir Sıralaması</a><a href="harita.html">Hava haritası</a>
      
    </nav>
  </div>`;
  const metrics={rain:['Yağış','en yağışlı','en kurak','mm / gün'],temp:['Sıcaklık','en sıcak','en soğuk','°C'],cloud:['Bulut oranı','en bulutlu','en açık','%'],wind:['Rüzgâr','en rüzgârlı','en sakin','km/sa']};
  const fmt=v=>Number.isFinite(v)?new Intl.NumberFormat(window.AmeLocale || 'tr-TR',{maximumFractionDigits:1}).format(v):'—';
  const value=(r,k)=>fmt(r?.[k])+(Number.isFinite(r?.[k])?' '+metrics[k][3]:'');
  const key=p=>p.lat.toFixed(4)+','+p.lon.toFixed(4);
  const valid=p=>p&&typeof p.name==='string'&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
  let selected=[],places=[],records=[],descending=true,sorted=false,requestId=0,controller,date;
  try{const saved=JSON.parse(sessionStorage.getItem('ame.compare')||'[]');if(Array.isArray(saved))selected=saved.filter(valid).slice(0,4);}catch{}
  function save(){try{sessionStorage.setItem('ame.compare',JSON.stringify(selected));}catch{}}
  const world=[['İstanbul',41.01,28.98],['Londra',51.51,-.13],['Paris',48.86,2.35],['Berlin',52.52,13.41],['Oslo',59.91,10.75],['Reykjavik',64.15,-21.94],['Kahire',30.04,31.24],['Cape Town',-33.92,18.42],['Dubai',25.2,55.27],['Mumbai',19.08,72.88],['Singapur',1.35,103.82],['Pekin',39.9,116.4],['Tokyo',35.68,139.69],['Seul',37.57,126.98],['Sidney',-33.87,151.21],['New York',40.71,-74.01],['Toronto',43.65,-79.38],['Meksiko',19.43,-99.13],['São Paulo',-23.55,-46.63],['Buenos Aires',-34.6,-58.38]].map(([name,lat,lon])=>({name,lat,lon}));
  async function json(url,signal){const r=await fetch(url,{signal});if(!r.ok)throw Error('Veri alınamadı');return r.json();}
  function selection(){
    if(rank){$('selected-count').textContent=selected.length+' / 4 konum seçildi';return;}
    $('chips').replaceChildren();for(const p of selected){const b=el('button',p.name+' ×');b.setAttribute('aria-label',p.name+' konumunu kaldır');b.onclick=()=>{selected=selected.filter(x=>key(x)!==key(p));save();selection();load();};$('chips').append(b);}
  }
  function draw(){
    if(!rank){compare();return;}
    const metric=$('metric').value,m=metrics[metric];$('sort').textContent='Sırala · '+m[descending?1:2];$('ranking-title').textContent=m[0]+' · '+m[descending?1:2];
    const rows=records.filter(r=>Number.isFinite(r[metric])).sort((a,b)=>(descending?b[metric]-a[metric]:a[metric]-b[metric])||a.place.name.localeCompare(b.place.name,'tr'));
    $('rows').replaceChildren();$('podium').replaceChildren();
    rows.forEach((r,i)=>{if(i<3){const card=el('article');card.className='leader';card.append(el('small',(i+1)+'. SIRA'),el('h2',r.place.name),el('strong',value(r,metric)));$('podium').append(card);}
      const tr=el('tr');tr.append(el('td',i+1),el('td',r.place.name));for(const k of ['temp','rain','cloud','wind'])tr.append(el('td',value(r,k)));
      const cell=el('td'),checkbox=el('input');checkbox.type='checkbox';checkbox.checked=selected.some(p=>key(p)===key(r.place));checkbox.setAttribute('aria-label',r.place.name+' konumunu seç');checkbox.onchange=()=>{if(checkbox.checked&&selected.length>=4){checkbox.checked=false;$('status').textContent='En fazla dört konum seçebilirsin.';return;}selected=checkbox.checked?[...selected,r.place]:selected.filter(p=>key(p)!==key(r.place));save();selection();};cell.append(checkbox);tr.append(cell);$('rows').append(tr);
    });selection();
    if(!rows.length){const tr=el('tr'),cell=el('td','Bu ölçüt için veri alınamadı. Verileri yenilemeyi deneyebilirsin.');cell.colSpan=7;tr.append(cell);$('rows').append(tr);}
  }
  function compare(){
    const table=$('comparison');table.replaceChildren();if(!selected.length){table.append(el('caption','Başlamak için en az iki konum ekle.'));return;}
    const head=el('thead'),tr=el('tr');tr.append(el('th','Ölçüt'));for(const p of selected){const th=el('th',p.name);th.append(el('small',p.region||p.country||''));tr.append(th);}head.append(tr);table.append(head);const body=el('tbody'),map=new Map(records.map(r=>[key(r.place),r]));
    for(const k of Object.keys(metrics)){const row=el('tr');row.append(el('th',metrics[k][0]));const nums=records.map(r=>r[k]).filter(Number.isFinite),max=Math.max(...nums);for(const p of selected){const r=map.get(key(p)),td=el('td');td.append(el('strong',value(r,k)));if(Number.isFinite(r?.[k])&&r[k]===max&&nums.length>1){td.className='best';td.append(el('small','En yüksek değer'));}row.append(td);}body.append(row);}
    for(let i=0;i<5;i++){const row=el('tr'),d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+i);row.append(el('th',new Intl.DateTimeFormat(window.AmeLocale || 'tr-TR',{month:'short',day:'numeric',timeZone:'UTC'}).format(d)));for(const p of selected){const d=map.get(key(p))?.days,td=el('td');td.append(el('strong',fmt(d?.temperature_2m_max?.[i])+'° / '+fmt(d?.temperature_2m_min?.[i])+'°'),el('small',fmt(d?.precipitation_sum?.[i])+' mm yağış'));row.append(td);}body.append(row);}table.append(body);
  }
  async function load(){
    controller?.abort();const own=new AbortController();controller=own;const ticket=++requestId,timer=setTimeout(()=>own.abort(),25000);records=[];$('refresh').disabled=true;$('status').textContent='Aynı UTC saatinin verileri alınıyor…';
    if(rank){$('rows').replaceChildren();$('podium').replaceChildren();}else{places=selected.slice();$('comparison').replaceChildren();}
    const now=new Date(),hour=now.toISOString().slice(0,13)+':00';date=hour.slice(0,10);const end=new Date(now);end.setUTCDate(end.getUTCDate()+4);
    try{const batches=[];for(let i=0;i<places.length;i+=24)batches.push(places.slice(i,i+24));
      const results=await Promise.allSettled(batches.map(async batch=>{const params=new URLSearchParams({latitude:batch.map(p=>p.lat).join(','),longitude:batch.map(p=>p.lon).join(','),hourly:'temperature_2m,cloud_cover,wind_speed_10m',daily:'precipitation_sum,temperature_2m_max,temperature_2m_min',start_date:date,end_date:end.toISOString().slice(0,10),timezone:'GMT'});const raw=await json('https://api.open-meteo.com/v1/forecast?'+params,own.signal),list=Array.isArray(raw)?raw:[raw];return batch.flatMap((place,i)=>{const d=list[i],at=d?.hourly?.time.indexOf(hour);return !d?.daily||at===undefined||at<0?[]:[{place,temp:d.hourly.temperature_2m[at],cloud:d.hourly.cloud_cover[at],wind:d.hourly.wind_speed_10m[at],rain:d.daily.precipitation_sum[0],days:d.daily}];});}));
      if(ticket!==requestId)return;records=results.flatMap(r=>r.status==='fulfilled'?r.value:[]);$('status').textContent=records.length+' / '+places.length+' konum alındı.'+(records.length<places.length?' Eksik konumlar sıralamaya katılmadı. Yeniden deneyebilirsin.':'');$('stamp').textContent=hour.replace('T',' · ')+' UTC';draw();
    }catch{if(ticket===requestId)$('status').textContent='Veriler alınamadı. Yenilemeyi deneyebilirsin.';}finally{clearTimeout(timer);if(ticket===requestId)$('refresh').disabled=false;}
  }
  $('refresh').onclick=load;
  if(rank){
    $('sort').onclick=()=>{if(sorted)descending=!descending;sorted=true;draw();};$('metric').onchange=()=>{descending=true;sorted=false;draw();};$('compare-link').onclick=e=>{if(selected.length<2){e.preventDefault();$('status').textContent='Karşılaştırmak için en az iki konum seç.';}};
    let scopeTicket=0;$('scope').onchange=async()=>{const ticket=++scopeTicket;controller?.abort();requestId++;$('status').textContent='Konum listesi yükleniyor…';try{const next=$('scope').value==='world'?world:(await json('assets/regions.json')).filter(r=>r[2]==='TR').map(r=>({name:r[0],lat:r[3],lon:r[4],region:'İl içindeki temsili nokta'}));if(ticket!==scopeTicket)return;places=next;$('coverage').textContent=$('scope').value==='world'?'Yalnızca seçili 20 dünya şehri arasındaki sıralama.':'Türkiye’nin 81 ili, her il için bir temsili koordinatla karşılaştırılır.';load();}catch{$('status').textContent='Konum listesi yüklenemedi. Kapsamı yeniden seç.';}};$('scope').onchange();
  }else{
    if(!selected.length)selected=[Weather.initialPlace,{name:'Tokyo',lat:35.68,lon:139.69,country:'Japonya'}];selection();load();let search=0,searchController;
    $('search-form').onsubmit=async e=>{e.preventDefault();const ticket=++search;searchController?.abort();searchController=new AbortController();$('results').replaceChildren(el('p','Aranıyor…'));try{const results=await Weather.search($('query').value,searchController.signal);if(ticket!==search)return;$('results').replaceChildren();if(!results.length)$('results').append(el('p','Sonuç bulunamadı.'));for(const p of results.slice(0,8)){const b=el('button',p.name);b.append(el('small',[p.region,p.country].filter(Boolean).join(', ')));b.onclick=()=>{if(selected.length>=4){$('status').textContent='Önce bir konumu kaldır. En fazla dört konum eklenebilir.';return;}if(selected.some(x=>key(x)===key(p))){$('status').textContent='Bu konum zaten seçili.';return;}selected.push(p);save();selection();$('results').replaceChildren();$('query').value='';load();};$('results').append(b);}}catch{if(ticket===search)$('results').replaceChildren(el('p','Arama servisine ulaşılamadı. Yeniden dene.'));}};
  }
})();
