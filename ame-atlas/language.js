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
