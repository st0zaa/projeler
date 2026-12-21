// Overlay weather details on the painted sky and water in both editions.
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
    // Shift narrow strips of the painted surf. Dry sand stays anchored.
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
      // Keep harbour birds and water glints aligned with the extended sky.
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
