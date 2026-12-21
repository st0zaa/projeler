(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const put=(id,v)=>{const el=$(id);if(el.textContent!==v)el.textContent=v};
  const en=document.documentElement.lang==='en';
  const tr=(a,b)=>en?b:a;
  const locale=window.AmeLocale;
  const fmt=new Intl.NumberFormat(locale,{maximumFractionDigits:1});
  const finite=Number.isFinite;
  const num=v=>finite(v)?fmt.format(v):'—';
  const chance=v=>en?num(v)+'%':'%'+num(v);
  const empty=tr('Veri alınamadı','Data unavailable');
  const pending=tr('Yükleniyor…','Loading…');
  const speed=tr(' km/sa',' km/h');
  const label=(id,text)=>{$(id).title=text;$(id).setAttribute('aria-label',text)};
  const dateLabel=d=>new Intl.DateTimeFormat(locale,{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(d+'T12:00Z'));
  const button=(name,action)=>{
    const el=document.createElement('button');
    el.type='button';el.textContent=name;el.onclick=action;return el;
  };
  function rating(id,value,limits,labels,max) {
    const valid=finite(value);
    put(id,num(value));
    put(id+'-level',valid?labels[limits.filter(t=>value>=t).length]:'');
    const scale=$(id+'-scale');
    scale.hidden=!valid;
    scale.style.setProperty('--point',Math.min(99,Math.max(1,100*value/max))+'%');
  }
  class Guide {
    constructor(actions) {
      Object.assign(this,actions);
      this.saved=this.readSaved();
      $('save-place').onclick=()=>this.toggle(this.place);
      window.addEventListener('storage',e=>{
        if(e.key==='ame.atlas.favorites'||e.key===null){this.saved=this.readSaved();this.favorites()}
      });
      $('history').ontoggle=()=>{if($('history').open)this.compare()};
      $('history-retry').onclick=()=>this.compare(true);
      $('guide-retry').onclick=()=>this.loadExtras();
      this.extraVisible=false;
      this.extraObserver=new IntersectionObserver(([entry])=>{
        this.extraVisible=entry.isIntersecting;
        if(this.extraVisible && this.place && (!this.loaded || Date.now()-this.loaded>900000)) this.loadExtras();
      },{rootMargin:'160px'});
      this.extraObserver.observe($('conditions-heading').closest('.guide'));
      setInterval(()=>{
        if(document.hidden||!this.place)return;
        this.sunlight();
        if(Date.now()-this.updated>60000)this.plan();
      },15000);
    }
    readSaved(){
      const stored=this.storage.get('favorites');
      return Array.isArray(stored)?stored.filter(this.isPlace):[];
    }
    toggle(place) {
      const key=this.placeKey(place);
      const remove=this.saved.some(p=>this.placeKey(p)===key);
      this.saved=remove?this.saved.filter(p=>this.placeKey(p)!==key):[...this.saved,place];
      this.storage.set('favorites',this.saved);
      this.favorites();
      put('announcement',place.name+' '+(remove?tr('favorilerden çıkarıldı','removed from favorites'):tr('favorilere eklendi','added to favorites')));
    }
    favorites() {
      const list=$('saved-cities');
      list.hidden=!this.saved.length;list.replaceChildren();
      const active=this.saved.some(p=>this.placeKey(p)===this.key);
      $('save-place').setAttribute('aria-pressed',String(active));
      label('save-place',active?tr('Favorilerden çıkar','Remove from favorites'):tr('Favorilere ekle','Add to favorites'));
      if(!this.saved.length)return;
      const head=document.createElement('span');head.innerHTML=icon('star');
      head.append(tr('Favoriler','Favorites'));list.append(head);
      for(const city of this.saved) {
        const chip=document.createElement('div');
        const full=[city.name,city.region,city.country].filter(Boolean).join(', ');
        const duplicate=this.saved.some(p=>p!==city&&p.name===city.name);
        const choose=button(city.name+(duplicate?', '+(city.region||city.country||num(city.lat)):''),()=>this.selectPlace(city));
        choose.setAttribute('aria-current',String(this.placeKey(city)===this.key));choose.title=full;
        const del=button('',()=>this.toggle(city));
        del.innerHTML=icon('close');
        del.setAttribute('aria-label',tr(full+' favorilerden çıkar','Remove '+full+' from favorites'));
        chip.append(choose,del);list.append(chip);
      }
    }
    render(place,data,unit,state) {
      const key=this.placeKey(place), moved=key!==this.key;
      const refresh=moved || Date.now()-this.loaded>900000 || this.failed && state==='live' && this.state!=='live';
      Object.assign(this,{place,key,data,unit,state});
      const offset=Math.max(-12,Math.min(12,Math.round(place.lon/15)));
      this.tz=data?.timezone || (offset?'Etc/GMT'+(offset>0?'-':'+')+Math.abs(offset):'UTC');
      this.clock=new Intl.DateTimeFormat(locale,{timeZone:this.tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
      this.favorites();
      this.plan();
      if(moved){
        this.extrasController?.abort();this.air=this.sea=undefined;this.loaded=0;
        this.historyController?.abort();this.historyKey=null;
        if($('history').open)this.compare();
      }
      if(refresh && this.extraVisible)this.loadExtras();
      else this.showExtras();
    }
    temp(v) {
      return finite(v)?num(this.unit==='F'?v*1.8+32:v)+'°'+this.unit:'—';
    }
    time(at) {return finite(at)?this.clock.format(at):'—'}
    short(at) {
      return (AmeDaylight.localDate(at,this.tz,this.place.lon)===this.today?'':tr('Yarın ','Tomorrow '))+this.time(at);
    }
    plan() {
      const now=Date.now();
      this.updated=now;
      const today=AmeDaylight.localDate(now,this.tz,this.place.lon);
      this.today=today;
      put('guide-location',this.place.name+' · '+dateLabel(today));
      put('history-date',dateLabel(today));
      this.events=Outlook.nextSun(this.place,this.data,now);
      $('sun-approx').hidden=!!this.data?.days?.find(d=>d.date===today&&d.sunrise>0&&d.sunset>d.sunrise);
      this.sunlight();
      const spell=Outlook.rainWindow(this.data,now);
      const fallback=this.state==='pending'?pending:empty;
      const band=$('rain-band');
      band.replaceChildren();band.hidden=!spell;
      if(spell){
        const hours=this.data.hours.filter(h=>h.at>now);
        for(const h of hours){
          const mark=document.createElement('span');
          mark.className=Weather.rainMode(h)!=='dry'?'wet':'';
          mark.style.height=(mark.className?Math.min(100,38+(h.rain||0)*32):17)+'%';
          band.append(mark);
        }
      }
      if(!spell){
        put('rain-range','—'); put('rain-copy',fallback);
      } else if(spell.dry) {
        put('rain-range',tr('Yağmur beklenmiyor','No rain expected'));
        put('rain-copy',tr('Önümüzdeki '+spell.hours+' saat','Next '+spell.hours+' hours'));
      } else {
        const start=spell.active?tr('Şimdi','Now'):spell.soon?tr('Bu saat','This hour'):this.short(spell.start);
        put('rain-range',start+(spell.end?' – '+this.short(spell.end):''));
        put('rain-copy',!spell.end?tr('Bitiş saati henüz belli değil','End time not yet known'):
          spell.active?tr('Yağmur sürüyor · Tahmini bitiş','Raining now · Estimated end'):tr('Tahmini başlangıç ve bitiş','Estimated start and end'));
      }
      const best=Outlook.outing(this.data,now);
      put('outing-time',best?.at?this.short(best.at):'—');
      put('outing-copy',!best?(this.data?.hours?.some(h=>h.at>=now)?tr('Aydınlık saat bulunamadı','No daylight hours available'):fallback):
        best.poor?tr('Hava koşulları elverişsiz','Unfavorable conditions'):
          this.temp(best.temp)+' · '+chance(best.chance)+tr(' yağış',' precipitation')+' · '+num(best.wind)+speed);
      if($('history').open)this.compare();
    }
    sunlight() {
      const now=Date.now();
      if(this.events.rise<=now || this.events.set<=now){
        this.events=Outlook.nextSun(this.place,this.data,now);
      }
      const {rise,set,polar}=this.events;
      for(const id of ['rise','set']){
        const at=this.events[id];
        put(id,this.time(at));
        const minutes=Math.ceil((at-now)/60000),h=Math.floor(minutes/60),m=minutes%60;
        const remaining=(h?h+tr(' sa ','h '):'')+m+tr(' dk','m');
        const line=finite(at)?tr(remaining+' kaldı','in '+remaining):
          polar===undefined?'':polar?tr('Kutup günü','Polar day'):tr('Kutup gecesi','Polar night');
        if($('until-'+id).textContent!==line)put('until-'+id,line);
      }
      const point=$('sun-point');
      point.style.display=rise&&set&&rise>set?'':'none';
      if(rise>set && this.data) {
        const start=AmeDaylight.solarWindow(now,this.place,this.data).start;
        const p=Math.min(1,Math.max(0,(now-start)/(set-start)));
        point.setAttribute('cx',4+104*p);point.setAttribute('cy',49-172*p*(1-p));
      }
    }
    loadExtras() {
      this.extrasController?.abort();
      this.extrasController=new AbortController();
      const {signal}=this.extrasController;
      this.loaded=Date.now();
      this.air=this.sea=undefined;
      this.showExtras();
      for(const [name,load] of [['air',Outlook.air],['sea',Outlook.marine]]) {
        load(this.place,signal).catch(()=>null).then(value=>{
          if(signal.aborted)return;
          this[name]=value??null;
          this.showExtras();
        });
      }
    }
    showExtras(){
      const air=this.air,sea=this.sea;
      this.failed=air===null || sea===null || sea?.unavailable || (air && !finite(air.european_aqi));
      $('guide-retry').hidden=!this.failed;
      rating('aqi',air?.european_aqi,[21,41,61,81,101],
        en?['Good','Fair','Moderate','Poor','Very poor','Extremely poor']:['İyi','Makul','Orta','Kötü','Çok kötü','Son derece kötü'],120);
      put('particle',air===undefined?pending:!finite(air?.european_aqi)?empty:
        tr('Avrupa HKİ','European AQI')+(finite(air.pm2_5)?' · PM2.5 '+num(air.pm2_5)+' µg/m³':''));
      const hours=this.data?.hours?.filter(h=>finite(h.uv)&&h.at>=Date.now()) || [];
      const uv=air?.uv_index??hours[0]?.uv;
      rating('uv',uv,[3,6,8,11],en?['Low','Moderate','High','Very high','Extreme']:['Düşük','Orta','Yüksek','Çok yüksek','Aşırı'],12);
      const peak=hours.sort((a,b)=>b.uv-a.uv)[0];
      put('uv-peak',peak?tr('24 saatte en yüksek ','24h peak ')+num(peak.uv)+(peak.uv>0?' · '+this.short(peak.at):''):
        finite(uv)?tr('Güncel tahmin','Current estimate'):air===undefined?pending:empty);
      put('sea-temp',this.temp(sea?.temp));
      put('wave',finite(sea?.wave)?num(sea.wave)+' m':'—');
      put('sea-point',sea===undefined?pending:sea?.inland?tr('Yakında deniz verisi yok','No nearby marine data'):
        !sea||sea.unavailable?tr('Deniz verisi alınamadı','Marine data unavailable'):
        tr('Deniz modeli · ','Marine model · ')+num(sea.km)+tr(' km uzakta',' km away'));
    }
    compare(retry=false) {
      const key=this.key+this.today;
      if(key!==this.historyKey||retry){
        this.historyController?.abort();
        this.historyKey=key;
        this.historyController=new AbortController();
        const {signal}=this.historyController;
        this.past=Outlook.anniversaries(this.today).map(date=>({date,loading:true}));
        this.past.forEach(async(row,i)=>{
          const data=await Outlook.past(this.place,row.date,signal).catch(()=>({date:row.date}));
          if(signal.aborted)return;
          this.past[i]=data;
          this.renderHistory();
        });
      }
      this.renderHistory();
    }
    renderHistory() {
      const current=this.data?.days?.find(d=>d.date===this.today)||{date:this.today};
      const rows=[current,...this.past];
      const body=$('history-body');body.replaceChildren();
      const highs=this.past.map(p=>p.max).filter(finite);
      const delta=current.max-highs.reduce((a,b)=>a+b,0)/highs.length;
      const loading=this.past.some(p=>p.loading);
      const caption=tr('Bugünün tahmini ve aynı tarihin geçmiş model verileri.','Today’s forecast and historical model data for the same date.');
      const diff=delta*(this.unit==='F'?1.8:1);
      put('history-note',loading?pending:highs.length===0?
        tr('Geçmiş yılların verileri alınamadı.','Historical data unavailable.'):highs.length===3&&finite(current.max)?
        tr('Bugünün tahmini en yükseği ile üç yılın ortalaması arasındaki fark ','Forecast high compared with the three-year average ')+
        (diff>0?'+':'')+num(diff)+'°'+this.unit+'. '+caption:caption);
      $('history-retry').hidden=loading||highs.length===3;
      for(const row of rows){
        const el=document.createElement('tr');
        const vals=[row.date.slice(0,4)+(row===current?tr(' · Tahmin',' · Forecast'):''),
          row.loading?'…':finite(row.code)?Weather.condition(row.code):'—',
          this.temp(row.min),this.temp(row.max),finite(row.precipitation)?num(row.precipitation)+' mm':'—'];
        vals.forEach((v,i)=>{
          const cell=document.createElement(i?'td':'th');
          cell.textContent=v;if(!i)cell.scope='row';
          el.append(cell);
        });
        body.append(el);
      }
    }
  }
  window.AmeGuide=Guide;
})();
