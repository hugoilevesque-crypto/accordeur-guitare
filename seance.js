/* Séance du jour : routine guidée de 4 étapes, bâtie à partir du journal.
   Fournit aussi lireExercice() / appliquerExercice(), réutilisés par le partage. */
(function(){
  const $ = id => document.getElementById(id);

  // ---------- Lire / appliquer un exercice ----------
  window.lireExercice = function(){
    const c = { vue: vueActive === 'riffs' ? 'riffs' : 'gammes', accordage: sel.value, bpm,
                pas: prPas.value, acc: prAcc.value, sub: prSub.value };
    if (c.vue === 'gammes') Object.assign(c, { ton: tonique, gamme: gGam.value, pos: gPos.value, motif: $('g-motif').value });
    else Object.assign(c, { style: $('r-style').value, couleur: $('r-couleur').value, riff: window.riffActuel && riffActuel() });
    return c;
  };

  const option = (selEl, v) => v !== undefined && v !== null && [...selEl.options].some(o => o.value === String(v));

  window.appliquerExercice = function(c){
    if (window.Transport) Transport.arreter();
    if (option(sel, c.accordage) && sel.value !== c.accordage){ sel.value = c.accordage; sel.dispatchEvent(new Event('change')); }
    if (c.ton !== undefined && c.ton !== null){ tonique = +c.ton; tonManuelle = true; gTon.value = tonique; }
    if (option(gGam, c.gamme)) gGam.value = c.gamme;
    majGammes();
    if (option(gPos, c.pos)) gPos.value = c.pos;
    if (option($('g-motif'), c.motif)) $('g-motif').value = c.motif;
    if (option(prSub, c.sub)) prSub.value = c.sub;
    if (option(prPas, c.pas)) prPas.value = c.pas;
    if (option(prAcc, c.acc)) prAcc.value = c.acc;
    if (option($('r-style'), c.style)) $('r-style').value = c.style;
    if (option($('r-couleur'), c.couleur)) $('r-couleur').value = c.couleur;
    if (c.riff && window.chargerRiff) chargerRiff(c.riff);
    if (c.bpm) bpm = Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(c.bpm)));
    sauverPratique();
    dessiner();
    allerVue(c.vue || 'gammes');
    document.dispatchEvent(new Event('change'));   // met à jour l'affichage du record
  };

  // ---------- Construction de la séance ----------
  function journalGammes(){
    let j = {}; try { j = JSON.parse(localStorage.getItem('journal')) || {}; } catch(e){}
    return Object.keys(j).filter(k => k.startsWith('g|')).map(k => {
      const p = k.split('|');   // g | accordage | tonique | groupe | gamme | position | motif | sub
      return { cfg: { vue:'gammes', accordage:p[1], ton:+p[2], gamme:p[3] + '|' + p[4], pos:p[5], motif:p[6], sub:p[7] },
               meilleur: j[k].meilleur, derniere: j[k].hist[j[k].hist.length - 1].d, titre: j[k].titre };
    });
  }

  function construire(){
    const acc = sel.value, tonGrave = midiCorde()[0] % 12;
    const ex = journalGammes();
    // l'exercice négligé le plus longtemps
    ex.sort((a, b) => a.derniere.localeCompare(b.derniere));
    const cible = ex[0] || { cfg: { vue:'gammes', accordage:acc, ton:tonGrave, gamme:'Base métal|Phrygien', pos:'0', motif:'4', sub:'2' },
                             meilleur: 100, titre: 'Phrygien' };
    const base = cible.meilleur || 100;
    const stylesRiff = ['synco', 'poly', 'gallop', 'demi'];
    return [
      { titre: 'Réchauffement chromatique', min: 2,
        texte: 'Un doigt par case, 4 cases par corde, montée et descente. Main gauche détendue, alternate picking strict.',
        cfg: { vue:'gammes', accordage:acc, ton:tonGrave, gamme:'Dissonantes|Chromatique', pos:'tout', motif:'droit', sub:'2', bpm:Math.max(60, Math.round(base * 0.6)), pas:'-1', acc:'clic' } },
      { titre: 'Gamme ciblée : ' + cible.titre, min: 4,
        texte: `Ton exercice le plus négligé. Départ à ${base - 10} BPM, +2 BPM par tour. Arrête au premier dérapage.`,
        cfg: Object.assign({}, cible.cfg, { bpm: Math.max(50, base - 10), pas:'2', acc:'dp8' }) },
      { titre: 'Riff de main droite', min: 3,
        texte: 'Chugs serrés, sourdine constante. Joue avec le riff, puis seul par-dessus la batterie (son au minimum).',
        cfg: { vue:'riffs', accordage:acc, style: stylesRiff[new Date().getDay() % 4], couleur:'phryg', bpm: Math.max(80, Math.round(base * 0.8)), pas:'-1', acc:'demi' },
        avant: () => $('r-generer').click() },
      { titre: 'Défi : record + 5', min: 2,
        texte: `Tempo fixe à ${base + 5} BPM. Si tu le passes proprement trois fois de suite, appuie sur ✓ Propre.`,
        cfg: Object.assign({}, cible.cfg, { bpm: base + 5, pas:'-1', acc:'dp16' }) }
    ];
  }

  // ---------- Déroulement ----------
  const panneau = $('seance');
  let etapes = [], n = 0, debut = 0, chrono = null;

  function afficher(){
    const e = etapes[n];
    panneau.querySelector('.s-etape').textContent = `Étape ${n + 1} / ${etapes.length} · environ ${e.min} min`;
    panneau.querySelector('.s-titre').textContent = e.titre;
    panneau.querySelector('.s-texte').textContent = e.texte;
    $('s-prec').disabled = n === 0;
    $('s-suiv').textContent = n === etapes.length - 1 ? 'Terminer ✓' : 'Suivant ▶';
    appliquerExercice(e.cfg);
    if (e.avant) e.avant();
    debut = Date.now();
  }
  function tic(){
    const s = Math.floor((Date.now() - debut) / 1000), cible = etapes[n].min * 60;
    const el = panneau.querySelector('.s-chrono');
    el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.style.color = s >= cible ? 'var(--sang-vif)' : '';
  }
  function quitter(){
    clearInterval(chrono); panneau.hidden = true; document.body.classList.remove('en-seance');
    if (window.Transport) Transport.arreter();
  }

  $('s-lancer').onclick = () => {
    etapes = construire(); n = 0;
    panneau.hidden = false; document.body.classList.add('en-seance');
    afficher(); clearInterval(chrono); chrono = setInterval(tic, 500);
  };
  $('s-prec').onclick = () => { if (n > 0){ n--; afficher(); } };
  $('s-suiv').onclick = () => {
    if (n < etapes.length - 1){ n++; afficher(); return; }
    quitter(); allerVue('journal');
  };
  $('s-quitter').onclick = quitter;
})();
