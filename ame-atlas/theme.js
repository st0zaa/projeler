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
      // Only the tab that requested Window should start the soundscape.
      if((e.key===key||e.key===null)&&e.newValue!=='window')choose(e.newValue,false);
    });
    choose(read(key)==='window'&&scene?'window':base,false);
  });
})();
