/* Partage d'un exercice ou d'un riff par lien : l'état complet est encodé dans ?x=… */
(function(){
  const btn = document.getElementById('pr-partager');

  // Riff compact : [pas, type (0 chug / 1 accord), case, longueur] pour chaque attaque
  const compacterRiff = r => r && { n: r.cases.length, s: r.style, i: r.info,
    h: r.cases.map((c, k) => c ? [k, c.t === 'acc' ? 1 : 0, c.f, c.l] : null).filter(Boolean) };
  const deplierRiff = r => {
    if (!r || !r.n) return null;
    const cases = new Array(r.n).fill(null);
    r.h.forEach(([k, t, f, l]) => { if (k < r.n) cases[k] = { t: t ? 'acc' : 'chug', f, l }; });
    return { cases, info: r.i || '', style: r.s };
  };

  const enB64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const deB64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

  function lien(){
    const c = lireExercice();
    if (c.riff) c.riff = compacterRiff(c.riff);
    const url = new URL(location.href);
    url.search = '?x=' + enB64(JSON.stringify(c)); url.hash = '';
    return url.toString();
  }

  function bandeau(txt){
    const b = document.createElement('div'); b.className = 'bandeau'; b.textContent = txt;
    document.body.appendChild(b); setTimeout(() => b.remove(), 3500);
  }

  btn.onclick = async () => {
    const url = lien();
    const titre = vueActive === 'riffs' ? 'Un riff à jouer dans Abysse' : 'Un exercice à jouer dans Abysse';
    try {
      if (navigator.share){ await navigator.share({ title: titre, text: `${titre} — ${bpm} BPM`, url }); return; }
    } catch(e){ if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); bandeau('Lien copié. Colle-le dans un message.'); }
    catch(e){ prompt('Copie ce lien :', url); }
  };

  // À l'ouverture d'un lien partagé
  window.addEventListener('DOMContentLoaded', () => {
    const x = new URLSearchParams(location.search).get('x');
    if (!x) return;
    try {
      const c = JSON.parse(deB64(x));
      if (c.riff) c.riff = deplierRiff(c.riff);
      setTimeout(() => {
        appliquerExercice(c);
        bandeau(c.vue === 'riffs' ? 'Riff partagé chargé. Appuie sur ▶ Jouer.' : 'Exercice partagé chargé. Appuie sur ▶ Jouer.');
      }, 50);
    } catch(e){ bandeau('Ce lien de partage est illisible.'); }
    history.replaceState(null, '', location.pathname);
  });
})();
