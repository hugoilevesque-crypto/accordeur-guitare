/* Onglet Riffs : générateur de breakdowns et de motifs de chugs, joué sur la corde grave. */
(function(){
  const rStyle = document.getElementById('r-style');
  const rCoul = document.getElementById('r-couleur');
  const rMes = document.getElementById('r-mesures');
  const rTab = document.getElementById('r-tab');
  const rInfo = document.getElementById('r-info');
  const COULEURS = { phryg:[1,3,5,7,8], locr:[1,6,3,8], mineur:[3,5,7,10,2], chug:[] };
  let riff = null;   // {cases:[{t:'chug'|'acc', f, l}|null...], info}

  const alea = a => a[Math.floor(Math.random() * a.length)];
  const proba = p => Math.random() < p;

  function generer(){
    const style = rStyle.value, coul = COULEURS[rCoul.value], n = 16 * +rMes.value;
    const cases = new Array(n).fill(null);
    let info = '';
    const accent = () => coul.length ? {t:'acc', f: alea(coul)} : {t:'chug', f:0};
    const poser = (i, c, l) => { if (i < n){ cases[i] = Object.assign({l: Math.max(1, Math.min(l, n - i))}, c); } };

    if (style === 'synco'){
      let i = 0;
      while (i < n){
        const r = Math.random();
        if (i === 0 || (i % 16 === 0 && proba(0.6))){ poser(i, accent(), 2); i += 2; continue; }
        if (r < 0.16 && coul.length){ const l = alea([2, 3, 4]); poser(i, accent(), l); i += l; }
        else if (r < 0.72){ poser(i, {t:'chug', f:0}, 1); i += 1; }
        else i += alea([1, 2]);
      }
      info = 'Syncopé en doubles croches';
    }
    else if (style === 'poly'){
      const L = alea([3, 5, 7]);
      const motif = [true]; for (let k = 1; k < L; k++) motif.push(proba(0.45));
      for (let i = 0; i < n - 4; i++) if (motif[i % L]) poser(i, i % L === 0 && proba(0.35) ? accent() : {t:'chug', f:0}, 1);
      poser(n - 4, accent(), 4);   // retombée sur le temps
      info = `Motif de ${L} doubles croches sur 4/4 (${motif.map(x => x ? 'x' : '·').join('')})`;
    }
    else if (style === 'gallop'){
      for (let b = 0; b < n / 4; b++){
        const i = b * 4;
        if ((b % 8 === 7) && coul.length){ poser(i, accent(), 4); continue; }
        poser(i, b % 4 === 0 && proba(0.5) ? accent() : {t:'chug', f:0}, 2);
        poser(i + 2, {t:'chug', f:0}, 1); poser(i + 3, {t:'chug', f:0}, 1);
      }
      info = 'Gallop : croche + 2 doubles';
    }
    else { // demi-tempo
      const gabarits = [[0,3,6,10,12],[0,2,6,8,11,14],[0,3,7,10],[0,1,6,9,12,13],[0,4,6,10,14]];
      for (let m = 0; m < n / 16; m++){
        const g = alea(gabarits);
        g.forEach((p, k) => {
          const suivant = k + 1 < g.length ? g[k + 1] : 16;
          poser(m * 16 + p, (k === 0 || proba(0.3)) && coul.length ? accent() : {t:'chug', f:0}, Math.min(suivant - p, 3));
        });
      }
      info = 'Demi-tempo : caisse claire sur le 3';
    }
    riff = {cases, info, style};
    try { localStorage.setItem('riff', JSON.stringify(riff)); } catch(e){}
    rendre();
  }

  // Frettes d'un accord de puissance (fondamentale corde grave à la case f)
  function accord(f){
    const m = midiCorde(), p = m[0] + f;
    return [[0, f], [1, p + 7 - m[1]], [2, p + 12 - m[2]]].filter(([s, x]) => s < m.length && x >= 0);
  }

  function rendre(){
    if (!riff) return;
    const m = midiCorde(), noms = FLATS[sel.value] ? FLAT : SHARP, n = riff.cases.length;
    const lignes = [[], [], [], []]; // 0 = P.M., 1..3 = cordes 3,2,1 depuis le grave (affichées de l'aiguë vers la grave)
    let actif = null;
    for (let i = 0; i < n; i++){
      const c = riff.cases[i];
      if (c) actif = {c, fin: i + c.l};
      const debut = c !== null;
      const tient = actif && i < actif.fin && !debut;
      const frettes = {};
      if (debut){
        if (c.t === 'chug') frettes[0] = '0';
        else accord(c.f).forEach(([s, f]) => frettes[s] = String(f));
      }
      lignes[0].push(debut && c.t === 'chug' ? '▪' : (tient ? '' : ''));
      for (let s = 0; s < 3; s++) lignes[s + 1].push(frettes[s] !== undefined ? frettes[s] : (tient && actif.c.t === 'acc' ? '~' : '-'));
    }
    const nomsCordes = ['PM', ...[0, 1, 2].map(s => noms[m[s] % 12])];
    const ordre = [0, 3, 2, 1];
    let h = '';
    ordre.forEach(l => {
      h += `<span class="nom">${nomsCordes[l].padEnd(2, ' ')}</span><span class="barre-m">|</span>`;
      for (let i = 0; i < n; i++){
        const v = lignes[l][i] || (l === 0 ? ' ' : '-');
        h += `<span class="pas" data-i="${i}">${v}</span>`;
        if (i % 16 === 15) h += '<span class="barre-m">|</span>';
        else if (i % 4 === 3) h += '<span class="nom">·</span>';
      }
      h += '\n';
    });
    rTab.innerHTML = h;
    rInfo.textContent = riff.info;
  }

  function surligner(i){
    rTab.querySelectorAll('.pas.on').forEach(x => x.classList.remove('on'));
    rTab.querySelectorAll(`.pas[data-i="${i}"]`).forEach(x => x.classList.add('on'));
  }

  window.sourceRiff = function(){
    if (!riff) generer();
    const m = midiCorde(), n = riff.cases.length;
    return {
      pasParTemps: 4, longueur: n,
      evenement(i, t, dt, aTemps){
        aTemps(t, () => surligner(i));
        const c = riff.cases[i]; if (!c) return;
        if (c.t === 'chug') voixEnCours.push(...jouer([freqMidi(m[0])], t, Math.max(0.09, dt * 0.95), {mute: true, vol: 1.2}));
        else voixEnCours.push(...jouer(accord(c.f).map(([s, f]) => freqMidi(m[s] + f)), t, dt * c.l * 0.95 + 0.05, {ecart: 0.005}));
        if (voixEnCours.length > 60) voixEnCours.splice(0, voixEnCours.length - 60);
      },
      kicks(d){ return !!riff.cases[d % n]; },   // d = index de double croche depuis le début
      fin(){ surligner(-1); }
    };
  };

  window.riffActuel = () => riff;
  window.chargerRiff = r => { if (!r || !r.cases) return; riff = r; try { localStorage.setItem('riff', JSON.stringify(riff)); } catch(e){} rendre(); };
  window.cleRiff = () => riff ? `Riff · ${rStyle.selectedOptions[0].text}` : null;

  document.getElementById('r-generer').onclick = () => { const jouait = Transport.enCours(); Transport.arreter(); generer(); if (jouait) btnJouer.click(); };
  [rStyle, rCoul, rMes].forEach(x => x.addEventListener('change', () => { Transport.arreter(); generer(); }));
  sel.addEventListener('change', rendre);
  try { const r = JSON.parse(localStorage.getItem('riff')); if (r && r.cases) riff = r; } catch(e){}
  if (riff) rendre(); else generer();
})();
