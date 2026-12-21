(async()=>{
 const $=id=>document.getElementById(id),canvas=$('map'),ctx=canvas.getContext('2d'),{metrics,sample,fmt}=Atlas;
 let [g,land]=await Promise.all(['weather-grid','land'].map(n=>Atlas.get('assets/'+n+'.json')));
 let layer='temp',zoom=1,lon=0,lat=0,pin,request;
 const wrap=x=>((x+180)%360+360)%360-180,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function view(){const w=canvas.width,h=canvas.height,s=w*zoom/360;return {w,h,s}}
 function draw(){
  const {w,h,s}=view(),m=metrics[layer],palette=m[4].map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
  const img=ctx.createImageData(w,h);
  for(let y=0;y<h;y++){const north=lat-(y-h/2)/s;for(let x=0;x<w;x++){
   const i=(y*w+x)*4;img.data[i+3]=255;if(Math.abs(north)>90){img.data.set([23,30,43],i);continue}
   const v=sample(g,layer,north,lon+(x-w/2)/s),t=clamp((v-m[2])/(m[3]-m[2]),0,.99999)*4,j=Math.floor(t);
   for(let k=0;k<3;k++)img.data[i+k]=palette[j][k]+(palette[j+1][k]-palette[j][k])*(t-j);
  }}ctx.putImageData(img,0,0);ctx.strokeStyle='#162035cc';ctx.lineWidth=1;ctx.beginPath();
  for(const ring of land){let last;for(const [a,b] of ring){const x=w/2+wrap(a-lon)*s,y=h/2-(b-lat)*s;if(last===undefined||Math.abs(x-last)>180*s)ctx.moveTo(x,y);else ctx.lineTo(x,y);last=x}}
  ctx.stroke();if(pin){ctx.beginPath();ctx.arc(w/2+wrap(pin[1]-lon)*s,h/2-(pin[0]-lat)*s,5,0,7);ctx.fillStyle='white';ctx.fill();ctx.stroke()}
  $('unit').textContent=m[0]+' · '+m[1];$('low').textContent=m[2];$('high').textContent=m[3]+'+';$('scale').style.background='linear-gradient(to right,'+m[4].join(',')+')';
  for(const b of $('layers').children)b.setAttribute('aria-pressed',b.dataset.key===layer);
 }
 let frame;function redraw(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
 for(const [id,m] of Object.entries(metrics)){const b=document.createElement('button');b.textContent=m[0];b.dataset.key=id;b.onclick=()=>{layer=id;redraw()};$('layers').append(b)}
 async function point(a,b){pin=[a,b];redraw();$('point').textContent='Nokta tahmini · '+fmt(a)+'°, '+fmt(b)+'°';$('live').textContent='Güncel veriler alınıyor…';request?.abort();const ctrl=request=new AbortController();try{
 const keys=['temperature_2m','precipitation','cloud_cover','pressure_msl','wind_speed_10m'];const url=new URL('https://api.open-meteo.com/v1/forecast');url.search=new URLSearchParams({latitude:a.toFixed(3),longitude:b.toFixed(3),current:keys.join(',')});const res=await fetch(url,{signal:ctrl.signal});if(!res.ok)throw Error();const d=await res.json();
 $('live').textContent=keys.map((k,i)=>metrics[['temp','rain','cloud','pressure','wind'][i]][0]+' '+(Number.isFinite(d.current[k])?fmt(d.current[k])+' '+d.current_units[k]:'—')).join('　·　')+'　|　'+d.current.time.replace('T',' ')+' UTC';
 }catch(e){if(!ctrl.signal.aborted)$('live').textContent='Güncel nokta tahmini alınamadı.'}}
 function change(z){zoom=clamp(z,1,12);redraw()}$('plus').onclick=()=>change(zoom*1.6);$('minus').onclick=()=>change(zoom/1.6);$('reset').onclick=()=>{lon=lat=0;change(1)};
 function pos(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]}
 let drag;canvas.onpointerdown=e=>{const [x,y]=pos(e);drag={x,y,lon,lat};canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(!drag)return;const [x,y]=pos(e),s=view().s;lon=wrap(drag.lon-(x-drag.x)/s);lat=clamp(drag.lat+(y-drag.y)/s,-85,85);redraw()};canvas.onpointercancel=()=>drag=null;
 canvas.onpointerup=e=>{if(!drag)return;const [x,y]=pos(e),{s,w,h}=view(),a=lat-(y-h/2)/s;if(Math.hypot(x-drag.x,y-drag.y)<5&&Math.abs(a)<=90)point(a,wrap(lon+(x-w/2)/s));drag=null};
 canvas.onkeydown=e=>{if(e.key==='Enter')point(lat,lon);else if(e.key.startsWith('Arrow')){e.preventDefault();lon=wrap(lon+((e.key==='ArrowRight')-(e.key==='ArrowLeft'))*10/zoom);lat=clamp(lat+((e.key==='ArrowUp')-(e.key==='ArrowDown'))*10/zoom,-85,85);redraw()}};
 new ResizeObserver(()=>{canvas.width=Math.min(1040,Math.round(canvas.clientWidth));canvas.height=Math.round(canvas.width*canvas.clientHeight/canvas.clientWidth);redraw()}).observe(canvas);
 latestGrid().then(fresh=>{g=fresh;redraw();$('stamp').textContent='NOAA GFS · Güncel model · '+Atlas.stamp(g)}).catch(()=>{$('stamp').textContent='Son kayıtlı NOAA GFS haritası · '+Atlas.stamp(g)});
 $('stamp').textContent='NOAA GFS · 1° model ızgarası · '+Atlas.stamp(g);
})().catch(()=>document.getElementById('stamp').textContent='Harita yüklenemedi. Sayfayı yenile.');
