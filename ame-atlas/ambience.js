// Synthesized outdoor soundscape. All sources are local to this page.
// Each scene has its own blend of surf, wind, rain, foliage and wildlife.
(() => {
  'use strict';
  const profiles = {
    // wind, surf, rain, bird interval in seconds, rustle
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
