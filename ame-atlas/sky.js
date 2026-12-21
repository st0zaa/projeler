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

  // Extend the open strip above the painted skyline. The harbour wall stays
  // in front of the sky, and the beach's fixed sun is screened in all seasons.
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
      // A feathered patch of clear sky covers the stationary painted disc.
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
      // Preserve the original foreground silhouette beside the lamp.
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
    // Fine banks of cirrus, with ragged edges and a band of reflected light.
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
      // Storms, snow and fog keep their original lighting and contrast.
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
      // Retain warm lamplight and a scattering of windows after dark.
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
    // Lunar seas are diffuse irregular patches, kept fixed as the moon travels.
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
      // The summer scene looks straight down. Show the passing light in
      // the moving water instead of placing a sky object on the sand.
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
      // In time-lapse mode, reuse the painted sky until the light changes.
      // This also keeps the small twinkles on their own uninterrupted clock.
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
        // Scenes without a moving sun only need a static tint, not two full resolution buffers.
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
      // On tall displays keep the traveller within the field of view.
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
