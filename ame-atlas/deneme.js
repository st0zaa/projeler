(() => {
  const scenes = window.AmeScenes;
  const keys = Object.keys(scenes);
  const select = document.getElementById('scene-choice');
  const fromUrl = new URLSearchParams(location.search).get('scene');
  for (const key of keys) {
    const option = document.createElement('option');
    option.value=key;option.textContent=scenes[key].title+' · '+scenes[key].rain;
    select.append(option);
  }
  select.value = keys.includes(fromUrl) ? fromUrl : 'clear';
  const radios = [...document.querySelectorAll('input[name="choice"]')];
  function show() {
    const key=select.value, scene=scenes[key];
    const withCharacter=document.getElementById('with-character');
    const withoutCharacter=document.getElementById('without-character');
    withCharacter.src='assets/'+key+'.webp';
    withoutCharacter.src='assets/nature-'+key+'.webp';
    withCharacter.alt=scene.alt;
    withoutCharacter.alt=scene.title+' sahnesinin karakter içermeyen manzarası';
    let saved;
    try {saved=localStorage.getItem('ame.atlas.choice.'+key);} catch {}
    radios.forEach(radio=>radio.checked=radio.value===saved);
    document.getElementById('choice-status').textContent=saved?'Bu sahnede tercihin kaydedildi.':'';
    history.replaceState(null,'','?scene='+encodeURIComponent(key));
  }
  select.addEventListener('change',show);
  radios.forEach(radio=>radio.addEventListener('change',()=>{
    try {localStorage.setItem('ame.atlas.choice.'+select.value,radio.value);} catch {}
    document.getElementById('choice-status').textContent='Bu sahnede tercihin kaydedildi.';
  }));
  show();
})();
