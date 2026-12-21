const Atlas = (() => {
  const metrics={temp:['Sıcaklık','°C',-30,40,['#6749a4','#4287c6','#82d9cc','#f4cd6b','#cf604d']],rain:['Yağış','mm/sa',0,8,['#263448','#4586bc','#45c4bb','#f3cd65','#c45178']],cloud:['Bulut oranı','%',0,100,['#233962','#526695','#8499b6','#becbd8','#f1f3f5']],pressure:['Basınç','hPa',975,1045,['#715397','#527ca8','#81b7ab','#e2c387','#be785d']],wind:['Rüzgâr','km/sa',0,85,['#253b50','#3b8f97','#8cce97','#eec967','#c95f69']]};
  const get=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Veri yüklenemedi');return r.json()};
  const nav=document.getElementById('atlas-nav');nav.className='site-header atlas-header';
  nav.innerHTML='<div class="header-inner"><a class="brand" href="index.html"><img src="assets/mark.svg" alt="">Ame Atlas</a><nav aria-label="Ana gezinme"><a href="index.html">Hava durumu</a><a href="enler.html">Şehir Sıralaması</a><a href="harita.html">Hava haritası</a></nav></div>';
  function sample(g,k,lat,lon){
    const x=((lon-g.origin)%360+360)%360,y=Math.min(180,Math.max(0,90-lat)),i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,v=g.fields[k];
    const line=row=>(1-a)*v[row*360+i]+a*v[row*360+(i+1)%360];
    return ((1-b)*line(j)+b*line(Math.min(180,j+1)))/10;
  }
  const formatter=new Intl.NumberFormat(window.AmeLocale || 'tr-TR',{maximumFractionDigits:1});
  return {metrics,get,sample,fmt:n=>formatter.format(n),stamp:g=>new Date(g.time).toLocaleString(window.AmeLocale || 'tr-TR',{timeZone:'UTC'})+' UTC'};
})();
