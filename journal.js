/* Journal de progression : meilleur tempo propre par exercice, avec historique. Stocké sur l'appareil. */
(function(){
  const CLE = 'journal';
  const btn = document.getElementById('pr-propre');
  const rec = document.getElementById('pr-record');
  const liste = document.getElementById('j-liste');

  const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch(e){ return {}; } };
  const ecrire = j => { try { localStorage.setItem(CLE, JSON.stringify(j)); } catch(e){} };
  const txt = id => { const e = document.getElementById(id); return e ? e.selectedOptions[0].text : ''; };

  function exercice(){
    if (vueActive === 'riffs'){
      return { cle: `riff|${sel.value}|${txt('r-style')}`, titre: `Riff · ${txt('r-style')}`, sous: sel.value };
    }
    const ton = nomsNotes()[tonique];
    return {
      cle: ['g', sel.value, tonique, gGam.value, gPos.value, document.getElementById('g-motif').value, prSub.value].join('|'),
      titre: `${ton} ${txt('g-gamme')}`,
      sous: [sel.value, txt('g-pos'), txt('g-motif'), txt('pr-sub')].join(' · ')
    };
  }

  function majRecord(){
    if (vueActive !== 'gammes' && vueActive !== 'riffs') return;
    const e = exercice(), j = lire()[e.cle];
    rec.textContent = j ? `Record ${j.meilleur}` : '';
  }

  btn.onclick = () => {
    const e = exercice(), j = lire();
    const r = j[e.cle] || { titre: e.titre, sous: e.sous, hist: [], meilleur: 0 };
    r.titre = e.titre; r.sous = e.sous;
    r.hist.push({ d: new Date().toISOString(), bpm });
    if (r.hist.length > 200) r.hist.splice(0, r.hist.length - 200);
    const nouveau = bpm > r.meilleur;
    r.meilleur = Math.max(r.meilleur, bpm);
    j[e.cle] = r; ecrire(j);
    btn.classList.add('ok'); btn.textContent = nouveau ? '★ Record!' : '✓ Noté';
    setTimeout(() => { btn.classList.remove('ok'); btn.textContent = '✓ Propre'; }, 1500);
    majRecord();
  };

  function courbe(hist){
    // meilleur tempo par jour
    const parJour = {};
    hist.forEach(h => { const d = h.d.slice(0, 10); parJour[d] = Math.max(parJour[d] || 0, h.bpm); });
    const v = Object.keys(parJour).sort().map(d => parJour[d]);
    if (v.length < 2) return '<svg viewBox="0 0 90 34"></svg>';
    const mn = Math.min(...v), mx = Math.max(...v), et = Math.max(1, mx - mn);
    const pts = v.map((b, i) => `${(i / (v.length - 1)) * 86 + 2},${30 - ((b - mn) / et) * 26}`).join(' ');
    return `<svg viewBox="0 0 90 34"><polyline points="${pts}" fill="none" stroke="#9dff3a" stroke-width="2"/><circle cx="${pts.split(' ').pop().split(',')[0]}" cy="${pts.split(' ').pop().split(',')[1]}" r="2.5" fill="#9dff3a"/></svg>`;
  }

  function afficher(){
    const j = lire(), cles = Object.keys(j);
    if (!cles.length){ liste.innerHTML = '<div class="j-vide">Rien encore. Joue une gamme ou un riff, puis appuie sur « ✓ Propre ».</div>'; return; }
    cles.sort((a, b) => j[b].hist[j[b].hist.length - 1].d.localeCompare(j[a].hist[j[a].hist.length - 1].d));
    liste.innerHTML = cles.map(k => {
      const r = j[k], der = r.hist[r.hist.length - 1];
      const date = new Date(der.d).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' });
      const premier = r.hist[0].bpm, gain = r.meilleur - premier;
      return `<div class="j-ligne"><div class="j-txt"><div class="j-titre">${r.titre}</div>
        <div class="j-sous">${r.sous}</div>
        <div class="j-sous">${r.hist.length} séance${r.hist.length > 1 ? 's' : ''} · dernière le ${date}${gain > 0 ? ` · +${gain} BPM depuis le début` : ''}</div></div>
        ${courbe(r.hist)}<div class="j-bpm">${r.meilleur}<small>BPM</small></div></div>`;
    }).join('');
  }

  document.getElementById('j-effacer').onclick = () => {
    const b = document.getElementById('j-effacer');
    if (b.dataset.confirme){ ecrire({}); afficher(); b.textContent = 'Effacer le journal'; delete b.dataset.confirme; return; }
    b.dataset.confirme = '1'; b.textContent = 'Appuie encore pour tout effacer';
    setTimeout(() => { b.textContent = 'Effacer le journal'; delete b.dataset.confirme; }, 3000);
  };

  document.addEventListener('vue', e => { if (e.detail === 'journal') afficher(); majRecord(); });
  document.addEventListener('change', majRecord);
  majRecord();
})();
