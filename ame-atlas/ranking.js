(async()=>{
 const $=id=>document.getElementById(id),names=new Intl.DisplayNames([window.AmeLocale || 'tr-TR'],{type:'region'}),size=75;
 let rows=[],sorted=[],page=0,desc=true,selected=[];
 try{selected=JSON.parse(sessionStorage.getItem('ame.compare'))||[]}catch{}
 const fold=s=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i');
 let [regions,grid]=await Promise.all(['regions','weather-grid'].map(k=>Atlas.get('assets/'+k+'.json')));
 const provinces=regions.filter(r=>r[2]==='TR').map(r=>[r[0],'TR',r[3],r[4]]);
 const collation=new Intl.Collator('tr');
 let world,loading;
 async function loadWorld(){
  if(loading || world)return;
  loading=true;
  $('country').disabled=true;
  $('coverage').textContent=document.documentElement.lang==='en'?'Loading cities…':'Şehirler yükleniyor…';
  try{
    world=await Atlas.get('assets/world-cities.json');
    const countries=[...new Set(world.map(r=>r[1]).filter(Boolean))].map(c=>[c,names.of(c)]);
    for(const [c,label] of countries.sort((a,b)=>collation.compare(a[1],b[1]))) $('country').add(new Option(label,c));
    if($('scope').value==='world')filter();
  } catch{
    if($('scope').value==='world'){
      $('scope').value='tr';filter();
      $('coverage').textContent=document.documentElement.lang==='en'?'World list unavailable. Showing Türkiye.':'Dünya listesi alınamadı. Türkiye gösteriliyor.';
    }
  }finally{loading=false;}
 }
 function filter(){
  const tr=$('scope').value==='tr',q=fold($('filter').value.trim()),country=$('country').value,k=$('metric').value;
  if(!tr && !world){loadWorld();return;}
  $('country').disabled=tr;
  rows=tr?provinces:world;
  sorted=rows.filter(r=>(tr||!country||r[1]===country)&&(!q||fold(r[0]).includes(q))).map(r=>[r,Atlas.sample(grid,k,r[2],r[3])]).sort((a,b)=>(desc?b[1]-a[1]:a[1]-b[1])||collation.compare(a[0][0],b[0][0]));
  page=0;draw();
 }
 function draw(){
  const k=$('metric').value,m=Atlas.metrics[k],count=Math.ceil(sorted.length/size);
  $('coverage').textContent=rows.length.toLocaleString('tr')+' konum · '+sorted.length.toLocaleString('tr')+' eşleşme';
  $('sort').textContent=desc?'Yüksekten düşüğe':'Düşükten yükseğe';$('ranking-title').textContent=m[0];$('stamp').textContent=Atlas.stamp(grid);$('rows').replaceChildren();$('podium').replaceChildren();
  sorted.slice(0,3).forEach(([[n,c],v],i)=>{const card=document.createElement('article');card.className='leader';for(const [tag,t] of [['small',(i+1)+'. SIRA · '+c],['h2',n],['strong',Atlas.fmt(v)+' '+m[1]]]){const e=document.createElement(tag);e.textContent=t;card.append(e)}$('podium').append(card)});
  sorted.slice(page*size,(page+1)*size).forEach(([[name,c,lat,lon]],i)=>{const tr=document.createElement('tr');for(const t of [page*size+i+1,name+' · '+c,...['temp','rain','cloud','wind','pressure'].map(k=>Atlas.fmt(Atlas.sample(grid,k,lat,lon))+' '+Atlas.metrics[k][1])])tr.insertCell().textContent=t;
  const cb=document.createElement('input');cb.type='checkbox';cb.ariaLabel=name+' seç';const same=p=>p.lat===lat&&p.lon===lon;cb.checked=selected.some(same);cb.onchange=()=>{if(cb.checked&&selected.length>=4){cb.checked=false;$('status').textContent='En fazla dört konum seçebilirsin.';return}selected=selected.filter(p=>!same(p));if(cb.checked)selected.push({name,lat,lon,country:names.of(c)});sessionStorage.setItem('ame.compare',JSON.stringify(selected));$('selected-count').textContent=selected.length+' / 4'};tr.insertCell().append(cb);$('rows').append(tr)});
  $('selected-count').textContent=selected.length+' / 4';$('prev').disabled=!page;$('next').disabled=page+1>=count;$('page').textContent=count?(page+1)+' / '+count:'Sonuç yok';
 }
 $('prev').onclick=()=>{page--;draw()};$('next').onclick=()=>{page++;draw()};async function refresh(){ $('refresh').disabled=true;$('status').textContent='Güncel küresel tahmin alınıyor…';try{grid=await latestGrid();filter();$('status').textContent='Güncel model yüklendi.'}catch{$('status').textContent='Güncel model alınamadı. Son kayıtlı tahmin gösteriliyor.'}finally{$('refresh').disabled=false}}$('refresh').onclick=refresh;$('sort').onclick=()=>{desc=!desc;filter()};for(const k of ['scope','country','metric'])$(k).onchange=filter;let timer;$('filter').oninput=()=>{clearTimeout(timer);timer=setTimeout(filter,160)};$('compare-link').onclick=e=>{if(selected.length<2){e.preventDefault();$('status').textContent='Karşılaştırmak için iki şehir seç.'}};filter();refresh();
})().catch(()=>document.getElementById('status').textContent='Şehir kataloğu yüklenemedi. Sayfayı yenile.');
