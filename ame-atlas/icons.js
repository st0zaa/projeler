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
