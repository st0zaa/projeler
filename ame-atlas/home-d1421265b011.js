/* performance.js */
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
;
/* theme.js */
(() => {
'use strict';
const root = document.documentElement, key='ame.theme';
const home = new URL('index.html',document.currentScript.src);
const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let base=read(key)==='light'||(read(key)==='window'&&read('ame.previousTheme')==='light')?'light':'dark';
root.dataset.theme=base;
document.addEventListener('DOMContentLoaded',()=>{
const nav=document.querySelector('.site-header nav');
if(!nav)return;
const en=root.lang==='en';
const scene=window.AmeWindowScene;
const settings=document.createElement('details');
settings.className='site-settings';
const summary=document.createElement('summary');
const label=en?'Settings':'Ayarlar';
summary.title=label;summary.setAttribute('aria-label',label);
summary.innerHTML='<span>'+label+'</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h5m5 0h6M4 12h9m5 0h2M4 18h2m5 0h9"/><circle cx="11.5" cy="6" r="2.3"/><circle cx="15.5" cy="12" r="2.3"/><circle cx="8.5" cy="18" r="2.3"/></svg>';
const panel=document.createElement('div');
panel.className='settings-panel';
const group=document.createElement('div');
group.className='theme-choices';
const title=document.createElement('span');
title.textContent=en?'Theme':'Tema';
group.setAttribute('role','group');
group.setAttribute('aria-label',title.textContent);
group.append(title);
panel.append(group);
if (window.AmePerformance) {
const qualityGroup = document.createElement('div');
qualityGroup.className = 'theme-choices quality-choices';
qualityGroup.setAttribute('role','group');
qualityGroup.setAttribute('aria-label',en?'Animation quality':'Animasyon kalitesi');
const heading = document.createElement('span');
heading.textContent = en?'Animation quality':'Animasyon kalitesi';
qualityGroup.append(heading);
const labels = en ? ['Automatic','Low','Balanced','High'] : ['Otomatik','Düşük','Dengeli','Yüksek'];
const syncQuality = () => {
for (const button of qualityGroup.querySelectorAll('button'))
button.setAttribute('aria-pressed',String(button.dataset.quality === AmePerformance.mode));
};
AmePerformance.modes.forEach((mode,index) => {
const button = document.createElement('button');
button.type='button'; button.dataset.quality=mode; button.textContent=labels[index];
button.onclick=()=>{AmePerformance.set(mode);syncQuality()};
qualityGroup.append(button);
});
window.addEventListener('ame-quality',syncQuality);
syncQuality(); panel.append(qualityGroup);
}
settings.append(summary,panel);
nav.append(settings);
let windowView=false, hud, sound, mixer, timeout, silent=false, lastY=0;
const choices={dark:en?'Dark':'Koyu',light:en?'Light':'Açık',window:en?'Window':'Pencere'};
function render(){
const theme=windowView?'window':base;
root.dataset.theme=theme;
for(const b of group.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.pick===theme));
document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='light'?'#f5f2fa':'#0c0d14');
}
function announce(){
if(!windowView)return;
hud.classList.add('awake');
clearTimeout(timeout);
timeout=setTimeout(()=>hud.classList.remove('awake'),3200);
}
function soundLabel(){
const playing=!!mixer.running;
sound.setAttribute('aria-pressed',String(playing));
sound.textContent=playing?(en?'Mute sounds':'Sesi kapat'):(en?'Play sounds':'Sesi aç');
}
function play(){
if(windowView&&!silent&&!document.hidden)mixer.start(scene.name());
else mixer.stop();
soundLabel();
}
function createHud(){
mixer=AmeAmbience.createMixer();
hud=document.createElement('div');
hud.className='window-hud';
hud.setAttribute('role','group');hud.setAttribute('aria-label',en?'Window theme':'Pencere teması');
const exit=document.createElement('button');
sound=document.createElement('button');
sound.type=exit.type='button';
exit.textContent=en?'Exit window':'Pencereden çık';
exit.title='Esc';
exit.onclick=()=>choose(base);
sound.onclick=()=>{silent=!!mixer.running;play();announce()};
mixer.onChange(soundLabel);
hud.append(sound,exit);document.body.append(hud);
for(const type of ['pointerdown','pointermove','keydown'])document.addEventListener(type,announce,{passive:true});
document.addEventListener('visibilitychange',()=>{if(windowView)play()});
window.addEventListener('ame-scene',()=>{if(windowView)play()});
window.addEventListener('pagehide',()=>mixer.stop());
window.addEventListener('pageshow',()=>{if(windowView)play()});
}
function choose(theme,persist=true){
settings.open=false;
if(theme==='window'){
if(persist){save('ame.previousTheme',base);save(key,theme)}
if(!scene){location.assign(home.href);return}
if(windowView)return;
if(!hud)createHud();
lastY=window.scrollY;
windowView=true;silent=false;
render();scene.enter();play();announce();
} else {
base=theme==='light'?'light':'dark';
if(persist)save(key,base);
if(windowView){
windowView=false;
clearTimeout(timeout);mixer.stop();
scene.exit();render();
window.scrollTo({top:lastY,behavior:'instant'});
summary.focus({preventScroll:true});
}else render();
}
}
for(const [id,name] of Object.entries(choices)){
const button=document.createElement('button');button.type='button';button.dataset.pick=id;
button.textContent=name;
button.onclick=()=>choose(id);
group.append(button);
}
document.addEventListener('keydown',event=>{
if(event.key!=='Escape')return;
if(windowView){event.preventDefault();choose(base)}
else if(settings.open){settings.open=false;summary.focus()}
});
document.addEventListener('click',event=>{if(!settings.contains(event.target))settings.open=false});
window.addEventListener('storage',e=>{
if((e.key===key||e.key===null)&&e.newValue!=='window')choose(e.newValue,false);
});
choose(read(key)==='window'&&scene?'window':base,false);
});
})();
;
/* language.js */
(() => {
'use strict';
const url = new URL(location.href);
let saved;
try { saved = localStorage.getItem('ame.language'); } catch {}
const selected = url.searchParams.get('lang') || saved;
const english = selected === 'en';
const lang = english ? 'en' : 'tr';
document.documentElement.lang = lang;
window.AmeLocale = english ? 'en-GB' : 'tr-TR';
if (['en','tr'].includes(url.searchParams.get('lang'))) {
try { localStorage.setItem('ame.language', lang); } catch {}
}
let dictionary = window.AmeEnglish;
const translationReady=english && !dictionary ? new Promise(resolve=>{
const file=document.createElement('script');
file.src='english.js';
file.onload=()=>{dictionary=window.AmeEnglish;resolve()};
file.onerror=()=>resolve();
document.head.append(file);
}) : null;
const phrases = [
[/^Şu anda (\d+) saatlik tahmin gösteriliyor\.$/, 'Showing $1 hours of forecast.'],
[/^En yüksek (.+), en düşük (.+) derece\.$/, 'High $1 degrees, low $2 degrees.'],
[/^Hissedilen /, 'Feels like '],
[/^Konumun yerel saati/, 'Local time at this location'],
[/^Hamleler /, 'Gusts '],
[/^Kar: /, 'Snow: '],
[/Üstte su eşdeğeri/g, 'Water equivalent shown above'],
[/ mm yağış/g, ' mm precipitation'],
[/^Önizleme · /, 'Preview · '],
[/^([\d,.]+) konum · ([\d,.]+) eşleşme$/, '$1 locations · $2 matches'],
[/^(\d+) \/ 4 konum seçildi$/, '$1 / 4 locations selected'],
[/^(\d+) konum alındı\./, '$1 locations loaded.'],
[/ Eksik konumlar sıralamaya katılmadı. Yeniden deneyebilirsin\./g, ' Missing locations were skipped. You can try again.'],
[/^(.+) konumunu kaldır$/, 'Remove $1'],
[/^(.+) (?:konumunu )?seç$/, 'Select $1'],
[/^(.+) doğa sahnesini izle\.$/, (_,name) => 'Watch the ' + (Object.hasOwn(dictionary,name) ? dictionary[name] : name) + ' landscape scene.'],
[/^(Kuzeydoğu|Kuzeybatı|Güneydoğu|Güneybatı|Kuzey|Güney|Doğu|Batı) yönünden$/, (_,direction) => 'From the ' + dictionary[direction].toLowerCase()],
[/\b(km|mm|cm)\/sa\b/g, '$1/h'],
[/\b([\d.]+)\. SIRA\b/g, 'Place $1'],
[/%(\d+(?:\.\d+)?)/g, '$1%']
];
function translate(value) {
if (!english || !value?.trim()) return value;
const key = value.trim();
let result = Object.hasOwn(dictionary, key) ? dictionary[key] : key;
if (key === result) {
result = key.split(/(\s*·\s*)/).map(part => {
const word = part.trim();
let translated = Object.hasOwn(dictionary, word) ? dictionary[word] : part;
for (const [pattern, replacement] of phrases) translated = translated.replace(pattern, replacement);
return translated;
}).join('');
}
return value.replace(key, () => result);
}
const attrs = ['aria-label', 'title', 'placeholder', 'alt'];
const skip = 'script, style, code, pre, textarea, [data-language-picker]';
function walk(node) {
if (node.nodeType === Node.TEXT_NODE) {
if (node.parentElement?.closest(skip)) return;
const next = translate(node.data);
if (next !== node.data) node.data = next;
return;
}
if (node.nodeType !== Node.ELEMENT_NODE || node.matches(skip)) return;
for (const attr of attrs) {
if (!node.hasAttribute(attr)) continue;
const old = node.getAttribute(attr);
const next = translate(old);
if (old !== next) node.setAttribute(attr,next);
}
for (const child of node.childNodes) walk(child);
}
function languageLink() {
const nav = document.querySelector('.site-header nav');
const parent = nav?.querySelector('.settings-panel') || nav || document.querySelector('body');
if (!parent || parent.querySelector('[data-language-picker]')) return;
const next = english ? 'tr' : 'en';
const target = new URL(location.href);
target.searchParams.set('lang', next);
const link = document.createElement('a');
link.dataset.languagePicker = '';
link.className = 'language-switch' + (nav ? '' : ' language-switch-floating');
link.href = target.href;
link.lang = next;
link.hreflang = next;
link.setAttribute('aria-label', english ? 'Türkçeye geç' : 'Switch to English');
link.textContent = parent.classList.contains('settings-panel')
? (english ? 'Language: English' : 'Dil: Türkçe')
: next.toUpperCase();
parent.append(link);
}
document.addEventListener('DOMContentLoaded', async () => {
languageLink();
if(!english)return;
if(translationReady) await translationReady;
if(!dictionary)return;
if (english) {
walk(document.documentElement);
const description = document.querySelector('meta[name="description"]');
if (description) description.content = translate(description.content);
}
languageLink();
const observer = new MutationObserver(records => {
if (english) for (const item of records) {
if (item.type === 'childList') item.addedNodes.forEach(walk);
else walk(item.target);
}
languageLink();
});
observer.observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:attrs});
});
})();
;
/* icons.js */
(() => {
const paths = {
star:'<path d="m12 2 3.1 6.4 7 .96-5.1 5 1.24 7L12 18.1l-6.24 3.26 1.24-7-5.1-5 7-.96z"/>',
leaf:'<path d="M3 21 17 7M6 18C0 6 12 5 21 3c0 11-2 19-15 15Z"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
waves:'<path d="M2 6q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 18q2.5-3 5 0t5 0 5 0 5 0"/>',
walk:'<circle cx="14" cy="4" r="2"/><path d="m5 12 3-4 4-1 4 5 4 1M12 7l-2 7 5 3 1 5m-6-8-2 5-4 3"/>',
close:'<path d="m5 5 14 14M19 5 5 19"/>',
window:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 11h18M12 3v18"/>',
cloud:'<path d="M6 18a5 5 0 1 1 .8-9.9 7 7 0 0 1 13 2A4 4 0 0 1 19 18Z"/>',
search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.4 4.4"/>',
pin:'<path d="M19 10c0 5.1-7 11-7 11S5 15.1 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
locate:'<circle cx="12" cy="12" r="6.7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
fog:'<path d="M4 9h16M2 13h17M6 17h16"/>',
wind:'<path d="M3 8h11a3 3 0 1 0-3-3M2 12h16a3 3 0 1 0-1.3-5.7M4 16h9a3 3 0 1 1-3 3"/>',
drop:'<path d="M19 14c0 4.2-3.1 7-7 7s-7-2.8-7-7c0-4.5 7-12 7-12s7 7.5 7 12Z"/><path d="M8.2 14.5a3.8 3.8 0 0 0 3.3 3.4"/>',
rain:'<path d="M5.8 14.5a4.3 4.3 0 1 1 .7-8.5 6 6 0 0 1 11.1 1.6 3.6 3.6 0 1 1 .7 7.1"/><path d="m8 17-1.5 3m6-3-1.5 3m6-3-1.5 3"/>',
snow:'<path d="M12 3v18M4.2 7.5l15.6 9m0-9-15.6 9M9 4.5l3 3 3-3m-6 15 3-3 3 3"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
calendar:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7 3v4m10-4v4M3 10h18m-14 4h1m3 0h1m3 0h1"/>',
film:'<rect x="2.5" y="4" width="19" height="16" rx="2.3"/><path d="m10 9 5 3-5 3zM6.5 4v16m11-16v16M3 8h3.5M3 12h3.5M3 16h3.5m11-8h3.5m-3.5 4h3.5m-3.5 4h3.5"/>',
play:'<path d="M8 4.7a.9.9 0 0 1 1.4-.7l10 7.2a1 1 0 0 1 0 1.6l-10 7.2a.9.9 0 0 1-1.4-.7Z" fill="currentColor" stroke="none"/>',
pause:'<path d="M8 6v12m8-12v12" stroke-width="3.8"/>',
check:'<path d="m5 12 4.5 4.5L19.5 7"/>',
music:'<path d="M9 17V5l11-2v12M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
bars:'<path d="M3 13v-2m4 6V7m5 13V4m5 12V8m4 5v-2"/>',
globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
refresh:'<path d="M20 11a8 8 0 1 0-2 6m2-13v6h-6"/>'
};
window.icon=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||'')+'</svg>';
window.wxIcon=(code,isDay)=>{
const cloud='<path d="M11 29.5a7.3 7.3 0 1 1 1.6-14.4A10 10 0 0 1 31 18a5.9 5.9 0 1 1 1.8 11.5Z" fill="currentColor" fill-opacity=".16" stroke="currentColor"/>';
const sun='<circle cx="22" cy="20" r="7" fill="#f6c479" fill-opacity=".19"/><path d="M22 6v3m0 22v3M8 20h3m22 0h3M12 10l2.3 2.3M30 28l2.3 2.3M32 10l-2 2M14 28l-2 2"/>';
const moon='<path d="M25 7a12 12 0 1 0 12 16A12 12 0 0 1 25 7Z" fill="#c6d5fe" fill-opacity=".24"/>';
const snow=[71,73,75,77,85,86].includes(code), rain=code>=50&&!snow, storm=code>=95;
const color=code===0&&isDay!==0?'#eac17e':rain?'#bba4ff':snow||code==='sleet'?'#c8e7fb':'#c0c6de';
let shape=cloud;
if(code===0)shape=isDay===0?moon:sun;
else if((code===1||code===2)&&isDay===0)shape='<g transform="translate(20,-1) scale(.48)">'+moon+'</g>'+cloud;
else if(code===1||code===2)shape='<g stroke="#ebc17c"><circle cx="29" cy="13" r="6" fill="#f5c47b" fill-opacity=".35"/><path d="M29 3v1.7m9.3 7.5h1.8m-4.5-5.9 1.4-1.4"/></g>'+cloud;
else if(code==='sleet')shape=cloud+'<path d="m14 33-1.8 3.7m17-3.7-1.8 3.7"/><circle cx="21" cy="36" r="1.3" fill="currentColor"/>';
else if(storm)shape=cloud+'<path d="m22 28-5 7h5l-3 6 9-10h-6l2-3" stroke="#dfbcff" fill="#dfbcff"/>';
else if(rain)shape=cloud+'<path d="m14 33-1.8 3.7m9-3.7-1.8 3.7m9.2-3.7-1.7 3.7"/>';
else if(snow)shape=cloud+'<path d="M13 35h.2m7 1.6h.3m7-1.6h.2" stroke-width="3.5"/>';
else if([45,48].includes(code))shape=cloud+'<path d="M8 34h23m-19 4h23"/>';
return '<svg aria-hidden="true" viewBox="0 0 44 42" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" style="color:'+color+'">'+shape+'</svg>';
};
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=window.icon(el.dataset.icon));
})();
;
/* weather.js */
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
const dryAndHumid = humidity >= 92 && rainMode(current) === 'dry' &&
!snowMode(current) && (precipitation ?? 0) < 0.2;
if (!reported && (!dryAndHumid || visibility > 3500)) return null;
if (visibility <= 200) return {label: 'Çok yoğun sis', opacity: 1, dense: true};
const opacity = 0.13 + 0.68 * (1 - Math.min(1, (visibility - 200) / 3300));
return {label: visibility >= 1000 && !reported ? 'Pus' : 'Sis', opacity, dense: false};
}
const isWinter = (month, latitude) => (latitude < 0 ? [6, 7, 8] : [12, 1, 2]).includes(month);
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
;
/* daylight.js */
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
;
/* sky.js */
(() => {
'use strict';
const TAU = 2 * Math.PI;
const clamp = value => Math.max(0, Math.min(1, value));
const seed = n => {
const v = Math.sin(n * 89.73 + 7.22) * 1347.197;
return v - Math.floor(v);
};
const color = (rgb,a) => 'rgba(' + rgb + ',' + clamp(a) + ')';
function fill(c, gradient, x, y, w, h) {
c.fillStyle = gradient;
c.fillRect(x, y, w, h);
}
function haze(c, x, y, w, h, rgb, alpha) {
if (alpha <= 0) return;
c.save();
c.translate(x,y);
c.scale(w,h);
const grad = c.createRadialGradient(0,0,0,0,0,1);
for (const [offset,a] of [[0,1],[.23,.62],[.6,.17],[1,0]]) grad.addColorStop(offset,color(rgb,a*alpha));
fill(c,grad,-1,-1,2,2);
c.restore();
}
function disc(c,x,y,r,style) {
c.fillStyle = style;
c.beginPath();
c.arc(x,y,r,0,TAU);
c.fill();
}
function skyline(c, art, mode, wall) {
const {w,h,top,ax,aw,ah} = art;
const coast = mode === 'wind-clear';
const bottom = coast ? '106,171,243' : '85,127,218';
const sky = c.createLinearGradient(0,0,0,top+ah*.04);
sky.addColorStop(0,coast ? '#4084d7' : '#355cae');
sky.addColorStop(Math.min(.98,(top+4)/(top+ah*.04)),color(bottom,1));
sky.addColorStop(1,color(bottom,0));
fill(c,sky,0,0,w,top+ah*.04);
if (coast) {
const x = ax + aw * .855;
c.save();
c.translate(x, top+ah*.016);
c.scale(aw*.105,ah*.23);
const blue = c.createRadialGradient(0,0,0,0,0,1);
blue.addColorStop(0, '#6aabf3');
blue.addColorStop(.69,'#6dacf3');
blue.addColorStop(1,'#73aff300');
fill(c,blue,-1,-1,2,2);
c.restore();
} else if (wall?.naturalWidth) {
c.save();
c.translate(ax,0);
c.scale(aw/800,ah/320);
const outline = [[644,0],[639,7],[647,15],[643,22],[651,31],[649,44],[659,60],
[652,77],[664,86],[661,103],[668,130],[666,161],[676,192],[677,203],[650,214],[647,245],
[677,258],[681,320],[800,320],[800,0]];
c.beginPath();
for (const [x,y] of outline) c.lineTo(x,y);
c.closePath();
c.clip();
c.drawImage(wall,0,0,800,320);
c.restore();
}
for (let i=0; i<14; i++) {
const x = seed(31+i)*w, y = (.01 + seed(65+i)*.19)*h;
const len = (.045+.13*seed(152+i))*w;
for (let j=0; j<32; j++) {
const t = seed(82*i+j), rise = Math.sin(t*Math.PI);
const px = x + (t-.5)*len;
const py = y - (t-.5)*len*.105 + (seed(77*j+i)-.5)*h*.028*rise;
const size = (.5+seed(250*j+i))*rise;
c.fillStyle = color('255,243,245',size*.113);
c.beginPath();
c.ellipse(px,py,len*.104*size,h*.0032*size,-.103,0,TAU);
c.fill();
}
}
}
function grade(c, art, mode, state, wall) {
const {w,h,ax,aw,ah,top} = art;
const {light,dusk,show} = state;
const night = 1 - light;
const summer = mode === 'summer-hot';
if (!top && !summer) {
fill(c,color('9,15,52',night*.26),0,0,w,h);
haze(c,w*.56,0,w*.88,h*.61,'253,150,108',.13*dusk);
return;
}
const grade = c.createLinearGradient(0,0,0,h);
grade.addColorStop(0,color('3,8,36',night*.97));
grade.addColorStop(.2,color('14,20,62',night*.9));
grade.addColorStop(.42,color('29,36,82',night*.7));
grade.addColorStop(1,color('4,10,39',night*.77));
fill(c,grade,0,0,w,h);
const dawn = c.createLinearGradient(0,0,0,h*.8);
dawn.addColorStop(0,color('72,23,87',.53*dusk));
dawn.addColorStop(.16,color('201,82,112',.54*dusk));
dawn.addColorStop(.33,color('255,156,98',.53*dusk));
dawn.addColorStop(.7,color('163,55,67',.2*dusk));
dawn.addColorStop(1,color('26,22,57',.08*dusk));
fill(c,dawn,0,0,w,h);
const morning = state.isDay ? state.progress < .5 : state.progress > .5;
haze(c,w*(morning?.33:.76),h*.25,w*.69,h*.37,'255,191,114',dusk*.62);
if (mode === 'clear' && night > .01) {
const x = ax+aw*.878, y = ah*.114;
if (wall?.naturalWidth) {
c.save();
c.globalAlpha = .65*night;
c.beginPath();
c.ellipse(x,y,aw*.021,ah*.057,0,0,TAU);
c.clip();
c.drawImage(wall,ax,0,aw,ah);
c.restore();
}
haze(c,x,y,aw*.084,ah*.23,'255,140,50',.22*night);
haze(c,x,y,aw*.028,ah*.072,'255,203,113',.29*night);
haze(c,ax+aw*.98,ah*.26,aw*.05,ah*.2,'255,161,64',.45*night);
for (let i=0; i<107; i++) {
const u = .23+seed(i)*.46;
const v = .39-(u-.23)*.49+seed(i+78)*.093;
const sx = ax+aw*u, sy = top+ah*v;
const r = ah*(.0006+seed(i+59)*.0016);
haze(c,sx,sy,r*7,r*6,'255,149,53',.4*night);
disc(c,sx,sy,r,color('255,216,147',night*.94));
}
}
if (show && top && night > .05) {
const band = mode === 'wind-clear' && art.character ? .15 : .22;
for (let i=0; i<220; i++) {
const x = seed(i+18)*w, y = seed(3*i+576)*h*band;
if (mode === 'clear' && x > ax+aw*.796) continue;
const a = (.26+seed(i+16)*.65)*night*(1-clamp((y/h-.13)*10));
const r = Math.max(.42,Math.pow(seed(451+i),4)*1.25);
disc(c,x,y,r,color('218,236,255',a));
if (r>1) haze(c,x,y,r*5,r*5,'151,195,255',a*.7);
}
}
}
function sun(c,x,y,r,dusk,time) {
const pulse = 1 + .035 * Math.sin(time*1.5);
haze(c,x,y,r*9*pulse,r*8*pulse,'255,175,65',.52);
haze(c,x,y,r*4.4,r*4.4,'255,225,120',.79);
c.save();
c.translate(x,y);
c.rotate(.15+.025*Math.sin(time*.4));
for (let i=0; i<20; i++) {
c.rotate(TAU/20);
const len = r*(i%2 ? 1.7 : 2.9)*(.95+.1*Math.sin(time+9*i));
const g = c.createLinearGradient(0,0,len,0);
g.addColorStop(0,'#fffbdab0');
g.addColorStop(1,'#ffeb9b00');
c.fillStyle = g;
c.beginPath(); c.moveTo(0,-r*.18); c.lineTo(len,0); c.lineTo(0,r*.18); c.fill();
}
c.restore();
haze(c,x,y,r*7,r*.19,'255,247,160',.45);
const core = c.createLinearGradient(0,y-r,0,y+r);
core.addColorStop(0,'#ffffff');
core.addColorStop(.55,'#fffef2');
core.addColorStop(1,dusk>.45?'#ffcd72':'#fff8be');
disc(c,x,y,r,core);
}
function moon(c,x,y,r,time) {
const pulse = 1 + .025*Math.sin(time*.9);
haze(c,x,y,r*6*pulse,r*6*pulse,'137,185,255',.48);
haze(c,x,y,r*2.25,r*2.25,'203,232,255',.68);
const sphere = c.createRadialGradient(x-r*.33,y-r*.32,r*.05,x,y,r);
sphere.addColorStop(0,'#fffffc');
sphere.addColorStop(.74,'#e6f2ff');
sphere.addColorStop(1,'#b0cdf4');
disc(c,x,y,r,sphere);
c.save(); c.clip();
for (const [u,v,s] of [[-.45,-.35,.3],[.21,-.51,.24],[.35,-.2,.29],[.61,-.32,.16],[-.63,.03,.18],[-.2,.22,.13],[.22,.5,.23]]) {
for (let j=0;j<19;j++) {
const angle = j * 2.4;
const offset = s*Math.sqrt(j/19);
disc(c,x+r*(u+Math.sin(angle)*offset),y+r*(v+Math.cos(angle)*offset),s*r*(.35+.47*seed(j)),'#507eb814');
}
}
c.restore();
}
function lights(c,art,mode,state,time) {
const {w,h,top,aw,ah,ax} = art;
const {progress,isDay,opacity,dusk} = state;
if (!opacity) return;
const portrait = w < 660;
const start = portrait ? .13*w : .37*w;
const end = Math.min(w*(portrait?.89:.84),mode==='clear'?ax+aw*.775:w);
const x = start+(end-start)*progress;
const arc = Math.sin(Math.PI*progress);
const coast = mode === 'wind-clear';
const y = coast ? h*(art.character ? .137-.054*arc : .24-.14*arc) : h*(.19-.096*arc);
const r = Math.max(9,Math.min(h*.041,w*.045))*(1.1-.1*arc);
c.save();
c.globalAlpha = opacity;
if (top) {
if (isDay) sun(c,x,y,r,dusk,time);
else moon(c,x,y,r,time);
}
if (mode === 'summer-hot' || mode === 'wind-clear') {
const beach = mode === 'summer-hot';
const water = beach ? h*(.13+.13*arc) : top+ah*.55;
const rgb = isDay ? '255,245,174' : '199,227,255';
if (beach) {
haze(c,x,water,r*6,r*5,rgb,.55);
haze(c,x,water,r*2,r*1.5,rgb,.88);
}
for(let i=0;i<175;i++) {
const d=seed(34+i), flicker=.5+.5*Math.sin(time*(2+seed(i)*4)+i*4);
const px=x+(seed(i+271)-.5)*r*(1.6+d*5);
const py=water+(d-(beach?.5:0))*h*(beach?.39:.15);
if (!beach && (px>ax+(art.character ? .36 : .89)*aw || py>top+.69*ah)) continue;
fill(c,color(rgb,flicker*(1-d*.75)),px,py,r*(.09+seed(i)*.58),.6+flicker);
}
}
c.restore();
}
class Sky {
constructor(host) {
this.host = host;
this.canvas = document.createElement('canvas');
this.canvas.className = 'sky-layer';
this.canvas.setAttribute('aria-hidden','true');
host.insertBefore(this.canvas,host.querySelector('.fog-veil'));
this.ctx = this.canvas.getContext('2d');
this.base = document.createElement('canvas');
this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
this.visible = true;
this.time = 0;
this.refresh = this.refresh.bind(this);
this.tick = this.tick.bind(this);
this.resize = new ResizeObserver(this.refresh);
this.resize.observe(this.canvas);
this.visibility = new IntersectionObserver(([entry]) => {
this.visible = entry.isIntersecting;
this.refresh();
});
this.visibility.observe(host);
this.reduced.addEventListener('change',this.refresh);
window.addEventListener('ame-quality',this.refresh);
document.addEventListener('visibilitychange',this.refresh);
setInterval(() => {
if (this.visible && !document.hidden && !Number.isFinite(this.input?.preview)) this.refresh();
},30000);
}
set(input) {
const previous = this.input;
this.input = input;
if (Number.isFinite(input.preview) && this.state && this.art &&
input.mode === previous?.mode && input.paused === previous.paused &&
this.visible && !document.hidden && this.art.w === this.canvas.clientWidth &&
this.art.h === this.canvas.clientHeight) {
const next = AmeDaylight.state(input);
const unchanged = ['show','isDay','light','dusk'].every(k => next[k] === this.state[k]);
if (unchanged && !!next.opacity === !!this.state.opacity && next.dusk === 0) {
this.state = next;
this.draw();
return;
}
}
if (input.mode === 'clear') {
const src = window.ameSceneFile ? 'assets/'+window.ameSceneFile('clear') : 'assets/' + (input.character ? '' : 'nature-') + 'clear' +
(this.host.id==='weather-stage' && matchMedia('(max-width:650px)').matches?'-mobile':'') + '.webp';
if(this.wallPath!==src){
this.wallPath=src;this.wall = new Image();
this.wall.onload = this.refresh;this.wall.src=src;
}
}
this.refresh();
}
refresh() {
cancelAnimationFrame(this.frame);
this.last = 0;
if (!this.ctx || document.hidden || !this.visible || !this.input) return;
const {mode,paused} = this.input;
const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
if (!w || !h) return;
if (!AmeDaylight.openSky(mode)) {
if(this.canvas.width!==1) {this.canvas.width=this.canvas.height=this.base.width=this.base.height=1;}
this.art=null;
this.state=mode ? AmeDaylight.state(this.input) : null;
const light=this.state?.light??1, dusk=this.state?.dusk??0;
this.canvas.style.background='radial-gradient(ellipse 88% 61% at 56% 0%,rgba(253,150,108,'+(.13*dusk)+'),transparent),rgba(9,15,52,'+((1-light)*.26)+')';
this.host.dataset.daylight=this.state?.isDay?'day':'night';
return;
}
this.canvas.style.background='';
const quality = window.AmePerformance?.profile;
const ratio = Math.min(devicePixelRatio || 1, quality?.ratio ?? 1.4, Math.sqrt((quality?.pixels ?? 1100000)/(w*h)));
const width = Math.round(w*ratio), height = Math.round(h*ratio);
for (const surface of [this.canvas,this.base]) {
if (surface.width !== width || surface.height !== height) {
surface.width = width;
surface.height = height;
}
}
this.ctx.clearRect(0,0,width,height);
if (!mode) return;
this.state = AmeDaylight.state(this.input);
const open = mode === 'clear' || mode === 'wind-clear';
const character = this.input.character;
const top = mode === 'wind-clear' ? h*Sky.coastInset(character) : open ? h*Sky.inset : 0;
const aw = Math.max(w, h*1983/793), ah = aw*793/1983;
const focus=mode==='clear' ? (character && h>w ? .745 : .64) : .76;
const ax = (w-aw)*focus;
if(this.art?.focus!==focus)this.host.style.setProperty('--sky-focus',(focus*100)+'%');
if (this.art?.top !== top) this.host.style.setProperty('--sky-gap',top+'px');
this.art = {w,h,top,ax,aw,ah,character,focus};
const phase = this.state.isDay ? 'day' : 'night';
if (this.host.dataset.daylight !== phase) this.host.dataset.daylight = phase;
const bg = this.base.getContext('2d');
bg.setTransform(width/w,0,0,height/h,0,0);
bg.clearRect(0,0,w,h);
if (open) skyline(bg,this.art,mode,this.wall);
grade(bg,this.art,mode,this.state,this.wall);
this.draw();
if (this.state.opacity && !paused && !this.reduced.matches) this.frame = requestAnimationFrame(this.tick);
}
tick(now) {
if (!this.last) this.last = now;
if (now - this.last >= Math.max(50, 1000 / (window.AmePerformance?.profile.fps ?? 25))) {
this.time += Math.min(.15,(now-this.last)/1000);
this.last = now;
this.draw();
}
this.frame = requestAnimationFrame(this.tick);
}
draw() {
const ctx = this.ctx;
ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
ctx.drawImage(this.base,0,0);
ctx.save();
ctx.scale(this.canvas.width/this.art.w,this.canvas.height/this.art.h);
lights(ctx,this.art,this.input.mode,this.state,this.time);
ctx.restore();
}
}
Sky.inset = .20;
Sky.coastInset = character => character ? .14 : .025;
window.AmeSky = Sky;
})();
;
/* scenes.js */
(() => {
'use strict';
window.AmeScenes = Object.freeze({
clear: {title:'Sakin Liman', rain:'Açık · sakin · yağış yok', track:'Tuz ve Özgürlük', audio:'wind-clear', alt:'Gezgin, kuru ve sakin bir günde açık gökyüzü altındaki limana bakıyor.', fog:'Hava sakindir; pus oluşursa limanın uzak kıyısı silikleşir.'},
cloudy: {title:'Bulutlu Liman', rain:'Bulutlu · sakin · yağış yok', track:'Fenerin Yalnızlığı', audio:'wind-cloud', alt:'Gezgin, yağışsız ve sakin havada bulutlarla örtülü limanda yürüyor.', fog:'Bulutlu kıyıda pus, uzaktaki şehir çizgilerini yumuşatır.'},
rainbow: {title:'Gökkuşağı Molası', rain:'Açık gök + hafif yağmur', track:'Gece Yürüyüşü', audio:'light', alt:'Gezgin bankta oturup güneşli hafif yağmurun ardından gökkuşağını izliyor.', fog:'Gökkuşağı sahnesinde uzaktaki liman hafifçe puslanır.'},
'snow-thaw': {title:'Eriyen Kar', rain:'Kış + açık hava + yerde kar', track:'Göğe Bakarken', audio:'snow-light', alt:'Gezgin eriyen karın arasında yürürken kartopu oynayan çocukları ve kardan adamları izliyor.', fog:'Güneşli kış gününde uzak sahil pusla yumuşar.'},
'summer-hot': {title:'Yaz Güneşi', rain:'Yaz + sıcak + açık hava', track:'Tuz ve Özgürlük', audio:'wind-clear', alt:'Gezgin, kuşbakışı görünen kumsalda kıyıya vuran dalgaları izliyor.', fog:'Sıcak kıyıdaki uzak çizgiler puslanabilir.'},
light: {title:'Islak Sokaklar', rain:'Hafif yağmur', track:'Gece Yürüyüşü', alt:'Pelerinli gezgin, yağmur altında limana inen taş sokaklarda yürüyor.', fog:'Pus taşların dibinde birikir. Yoğunlaştıkça limanın uzaktaki ışıkları perdelenir.'},
medium: {title:'Camın Ardında', rain:'Orta şiddette yağmur', track:'Camdaki Damlalar', alt:'Gezgin, elini çenesine dayamış, pencereden yağmurlu şehri izliyor.', fog:'Pus pencerenin dışında, çatıların arasında asılı kalır. Sis yoğunlaşınca uzaktaki şehir seçilmez olur.'},
heavy: {title:'Sirenlerin Kuşatması', rain:'Şiddetli yağmur', track:'Taşkının Sesi', alt:'Savaşçı, selin ortasında zırhlı deniz kızlarına karşı kılıcını savuruyor.', fog:'Selin üstünde dalga dalga sis kalkar. Yoğunlaştıkça uzaktaki sirenler pusun içinde silikleşir.'},
'wind-rain': {title:'Son Direniş', rain:'Şiddetli yağmur + kara bulutlar + fırtına', track:'Kırılan İrade', alt:'Kara gökyüzünün altında kahraman diz çökmüş, yorgun nefes alıyor. Deniz kızı ordusu selde üstünlüğü ele geçiriyor.', fog:'Rüzgâr sisi çapraz savurur. Yoğunlaştıkça arkadaki siren safları örtülür.'},
'wind-cloud': {title:'Fenerde Bir Çay', rain:'Rüzgâr + bulut', track:'Fenerin Yalnızlığı', alt:'Kahraman kara bulutlarla kaplı deniz fenerinde ayakta çay içiyor. Rüzgâr pelerinini savuruyor.', fog:'Sis denizden fenere doğru yükselir. Yoğunlaştıkça kıyı perdelenir, fenerin çevresinde sıcak bir hale belirir.'},
'wind-clear': {title:'Dalgaların Seyircisi', rain:'Rüzgâr + açık hava', track:'Tuz ve Özgürlük', alt:'Kahraman rüzgârlı, açık bir kıyıda uzaktaki genç sörfçüleri izliyor.', fog:'Pus dalgaların hizasında sürüklenir. Yoğunlaştıkça sörfçüler arada bir gözden kaybolur.'},
'snow-light': {title:'İlk Taneler', rain:'Hafif kar', track:'Göğe Bakarken', alt:'Kahraman başını kaldırıp sessizce düşen kar tanelerini izliyor.', fog:'Soğuk pus rıhtımın üzerinden yükselir. Yoğunlaştıkça karşı kıyı silikleşir.'},
'snow-medium': {title:'Karlı Basamaklar', rain:'Orta ve yoğun kar', track:'Basamaklarda Sessizlik', alt:'Kahraman kar tutmuş taş basamaklara sırtüstü uzanmış, dalgın dalgın göğe bakıyor.', fog:'Alçak sis basamakların dibinde birikir. Yoğunlaştıkça aşağıdaki şehir örtülür.'},
'snow-blizzard': {title:'Beyaz Kuşatma', rain:'Karla birlikte fırtına', track:'Tipinin Ayak Sesleri', alt:'Kışlık paltosunu giyen kahraman, tipi altında şehre inen yetiyle karşı karşıya.', fog:'Tipi sisi sokak boyunca savurur. Yoğunlaştıkça yetinin alt tarafını sis kaplar.'},
'snow-sleet': {title:'Kıyıda Üç Taraf', rain:'Karla karışık yağmur', track:'Islak Kıyının Gerilimi', alt:'Kahraman, yeti ve sirenler ıslak, yer yer kar tutmuş sahilde karşı karşıya. Kahramanın paltosuna kar taneleri ve damlalar yapışmış.', fog:'Islak kıyının üstünde sis şeritleri dolaşır. Yoğunlaştıkça yeti ve sirenler sisin arkasında kalır.'},
'fog-dense': {title:'Sis Yuttu', rain:'Çok yoğun sis', track:'Yitik Adımlar', alt:'Pelerinli gezginin silueti, limana inen taş sokakta ilerlerken sisin içinde kayboluyor.', fog:'Gezginin siluetini örten hareketli sisin yoğunluğunu ayarla.'}
});
})();
;
/* outlook.js */
(() => {
'use strict';
const hour = 3600000;
const day = 24*hour;
const finite = Number.isFinite;
const raining = observation => observation.rain>0 || Weather.rainMode({code:observation.code}) !== 'dry';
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
;
/* guide.js */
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
;
/* ambience.js */
(() => {
'use strict';
const profiles = {
spring:[.16,.23,0,5,.24], summer:[.12,.61,0,10,.09],
autumn:[.45,.20,0,0,.52], winter:[.25,.07,0,0,0],
clear:[.11,.47,0,11,.04], cloudy:[.32,.35,0,0,.12],
light:[.1,.04,.27,0,.06], medium:[.09,0,.54,0,0], heavy:[.34,.43,.84,0,0],
'wind-clear':[.44,.67,0,14,0], 'wind-cloud':[.58,.44,0,0,0],
'wind-rain':[.78,.57,.9,0,0], 'fog-dense':[.19,.21,0,0,0],
'snow-light':[.13,.11,0,0,0], 'snow-medium':[.21,0,0,0,0],
'snow-blizzard':[.98,0,0,0,.07], 'snow-sleet':[.36,.38,.32,0,.07],
'snow-thaw':[.11,.13,.04,9,.05], 'summer-hot':[.08,.84,0,15,.04], rainbow:[.12,.19,.18,7,.08]
};
function createMixer() {
let ctx, timer, mode, output;
let onChange = ()=>{};
function stop() {
clearTimeout(timer);
const old=ctx;
ctx=null; mode=null;
if (old && old.state!=='closed') {
output.gain.setTargetAtTime(0,old.currentTime,.025);
setTimeout(()=>old.close().catch(()=>{}),160);
}
onChange();
}
function start(scene) {
if(!scene)return;
if(mode===scene && ctx){ctx.resume().catch(()=>{});return}
stop();
const Context=window.AudioContext||window.webkitAudioContext;
if(!Context)return;
try{ctx=new Context()}catch{return}
mode=scene;
const audio=ctx;
const [wind,surf,rain,birds,leaves]=profiles[mode]||profiles.clear;
output=audio.createGain();
output.gain.value=0;
output.gain.setTargetAtTime(.48,audio.currentTime,.35);
const limiter=audio.createDynamicsCompressor();
output.connect(limiter).connect(audio.destination);
const noise=audio.createBuffer(2,Math.round(6*audio.sampleRate),audio.sampleRate);
for(let channel=0;channel<2;channel++){
const samples=noise.getChannelData(channel);
for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
}
function lfo(target,freq,depth){
const osc=audio.createOscillator(), amount=audio.createGain();
osc.frequency.value=freq; amount.gain.value=depth;
osc.connect(amount).connect(target);osc.start();
}
function wash(level,hz,rate,depth,q=1){
if(!level)return;
const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),vol=audio.createGain();
src.buffer=noise;src.loop=true;
filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;
vol.gain.value=level;
lfo(vol.gain,rate,level*depth);
lfo(filter.frequency,rate*.83,hz*.29);
src.connect(filter).connect(vol).connect(output);src.start(0,Math.random()*4);
}
wash(wind*1.15,240,.09,.57,1.9);
wash(wind*.45,590,.16,.58,3.5);
wash(surf*.72,330,.114,.78,.72);
wash(surf*.27,1600,.117,.88,1.7);
wash(rain*.31,3650,.053,.14,.77);
wash(rain*.4,930,.087,.21,.62);
wash(leaves*.22,4600,.33,.75,2);
function call(t,hz,to,duration,gain,type='sine'){
const osc=audio.createOscillator(),env=audio.createGain();
osc.type=type;
osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration);
env.gain.setValueAtTime(.00001,t);env.gain.exponentialRampToValueAtTime(gain,t+duration*.13);
env.gain.exponentialRampToValueAtTime(.00001,t+duration);
osc.connect(env).connect(output);osc.start(t);osc.stop(t+duration+.01);
}
let nextBird=1.5;
function detail(){
if(ctx!==audio)return;
if(audio.state==='running'){
const t=audio.currentTime;
if(birds && t>=nextBird && document.getElementById('hero')?.dataset.daylight!=='night'){
const hz=1500+Math.random()*800;
for(let i=0;i<3;i++)call(t+.19*i,hz*(1+i*.15),hz*.72,.19,.025);
nextBird=t+birds*(.6+Math.random());
}
for(let i=0;i<rain*18;i++)call(t+Math.random()*.8,900+Math.random()*2300,620,.03+Math.random()*.08,.012+Math.random()*.019,'triangle');
if((mode==='wind-rain'||mode==='heavy')&&Math.random()<.07)
call(t,82,32,3.2,.13,'triangle');
}
timer=setTimeout(detail,800);
}
audio.onstatechange=()=>{if(ctx===audio)onChange()};
audio.resume().catch(()=>{});detail();onChange();
}
return {start,stop,get running(){return ctx?.state==='running'},get mode(){return mode},
onChange(fn){onChange=fn}};
}
window.AmeAmbience={createMixer};
})();
;
/* location.js */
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
;
/* app.js */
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
;
/* atmosphere.js */
(() => {
const hero = document.getElementById('weather-stage');
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-hidden','true');
canvas.style.zIndex = '0';
hero.querySelector('canvas').after(canvas);
const ctx = canvas.getContext('2d');
if (!ctx) return;
const reducedMedia=matchMedia('(prefers-reduced-motion: reduce)');
const modes = new Set(['clear','cloudy','summer-hot','rainbow','snow-thaw','wind-clear','wind-cloud']);
const beach = new Image();
beach.addEventListener("load", sync);
function drawSurf(w, h) {
const src=window.ameSceneFile?'assets/'+window.ameSceneFile('summer-hot'):'assets/' + (document.body.dataset.characterMode ? '' : 'nature-') +
'summer-hot'+(matchMedia('(max-width:650px)').matches?'-mobile':'')+'.webp';
if(beach.getAttribute('src')!==src) beach.src=src;
if (!beach.complete || !beach.naturalWidth) return;
const iw = beach.naturalWidth, ih = beach.naturalHeight;
const scale = Math.max(w / iw, h / ih);
const left = (w - iw * scale) * .5, top = (h - ih * scale) * .5;
function swell(y) {
const strength = Math.max(0, Math.min(1, y / .15, (.75 - y) / .08));
return strength * ih * .018 * Math.sin(clock * 1.45 - y * 17);
}
for (let y = 0; y < ih; y += 3) {
const end = Math.min(y + 3, ih);
const a = y + swell(y / ih), b = end + swell(end / ih);
ctx.drawImage(beach, 0,y,iw,end-y, left,top+a*scale,iw*scale,(b-a)*scale+.5);
}
}
let clock = 0, last = 0, frame = 0, visible = true;
function paint(now) {
frame = 0;
const reduced=reducedMedia.matches;
const animate=visible && !document.hidden && !hero.classList.contains('motion-paused') && !reduced;
if(document.hidden || !visible)return;
const clouds=hero.dataset.scene==='cloudy'||hero.dataset.scene==='wind-cloud';
if(last && animate && now-last < 1000/(clouds?12:window.AmePerformance?.profile.fps||20)){
frame=requestAnimationFrame(paint);return;
}
if (last) clock += Math.min((now-last)/1000,.1);
last = now;
const w = canvas.width, h = canvas.height, mode = hero.dataset.scene;
ctx.clearRect(0,0,w,h);
if (!modes.has(mode)) return;
if (hero.dataset.daylight === 'night' && (mode === 'clear' || mode === 'wind-clear')) return;
if (mode === 'summer-hot') {
drawSurf(w,h);
} else if (mode === 'cloudy' || mode === 'wind-cloud') {
for (let i=0;i<5;i++) {
const x=((i*.26+clock*(mode==='cloudy'?.011:.029))%1.5-.25)*w, y=(.09+i*.035)*h;
ctx.save();ctx.translate(x,y);ctx.scale(1,.32);
const radius=w*.23, haze=ctx.createRadialGradient(0,0,0,0,0,radius);
haze.addColorStop(0,'rgba(217,211,235,.23)');haze.addColorStop(1,'rgba(217,211,235,0)');
ctx.fillStyle=haze;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();
}
} else if (mode === 'rainbow') {
ctx.strokeStyle='rgba(229,240,255,.36)';ctx.beginPath();
for(let i=0;i<85;i++){const y=((i*.618+clock*.65)%1)*h,x=((i*.377+1-y/h*.04)%1)*w;ctx.moveTo(x,y);ctx.lineTo(x-2,y+9);}
ctx.stroke();
} else if (mode === 'snow-thaw') {
for(let i=0;i<14;i++){const phase=(clock*.48+i*.37)%1;ctx.strokeStyle='rgba(223,242,255,'+(.6*(1-phase))+')';ctx.beginPath();ctx.ellipse((.12+(i*.137)% .57)*w,(.79+(i*.041)% .19)*h,1+phase*14,1+phase*3,0,0,Math.PI*2);ctx.stroke();}
} else if(mode==='wind-clear') {
for(let i=0;i<24;i++){
const strength=Math.max(0,Math.sin(clock*1.9+i*2.6));
ctx.fillStyle='rgba(255,246,205,'+strength*.43+')';
ctx.fillRect((.03+(i*.09)% .49)*w,(.62+(i*.037)% .12)*h,2+i%7,1.2);
}
} else if (mode === 'clear') {
const aw = Math.max(w, h*1983/793), ah = aw*793/1983;
const left = (w-aw)*(document.body.dataset.characterMode && h>w ? .745 : .64);
for(let i=0;i<44;i++){const x=left+(.02+(i*.087)% .26)*aw,y=h*AmeSky.inset+(.42+(i*.033)% .10)*ah;ctx.fillStyle='rgba(255,243,198,'+(.65*Math.max(0,Math.sin(clock*2.6+i)))+')';ctx.fillRect(x,y,3+i%8,1.4);}
for(let i=0;i<3;i++){const x=((clock*.025+i*.34)%1)*w,y=(.12+i*.044+Math.sin(clock*.6+i)*.012)*h,wing=2+Math.sin(clock*3+i)*3;ctx.strokeStyle='rgba(57,64,84,.75)';ctx.beginPath();ctx.moveTo(x-7,y-wing);ctx.quadraticCurveTo(x-3,y-2,x,y+1);ctx.quadraticCurveTo(x+4,y-2,x+7,y-wing);ctx.stroke();}
}
if(animate) frame=requestAnimationFrame(paint);
}
function sync(){cancelAnimationFrame(frame);last=0;paint(performance.now());}
function resize(){
const w=Math.max(1,canvas.clientWidth), h=Math.max(1,canvas.clientHeight);
const mode=hero.dataset.scene;
const clouds=mode==='cloudy'||mode==='wind-cloud';
const active=modes.has(mode);
const scale=Math.min(clouds?.33:1,Math.sqrt((window.AmePerformance?.profile.pixels||1100000)/(w*h)));
if(!active){cancelAnimationFrame(frame);canvas.width=canvas.height=1;return;}
canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);sync();
}
new ResizeObserver(resize).observe(canvas);
window.addEventListener('ame-quality',resize);
window.AmePerformance?.reduced.addEventListener('change',sync);
new MutationObserver(resize).observe(hero,{attributes:true,attributeFilter:['class','data-scene','data-daylight']});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(hero);
document.addEventListener('visibilitychange',sync);
})();