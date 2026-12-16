/* Onglet Accords : formes calculées pour l'accordage choisi (6, 7 ou 8 cordes). */
(function(){
  // i : intervalles empilés de la corde grave vers l'aiguë (demi-tons au-dessus de la fondamentale)
  const TYPES = [
    {f:'quintes',    n:'5',      i:[0,7,12],     d:'Quinte (power chord)'},
    {f:'quintes',    n:'5',      i:[0,7],        d:'Quinte à 2 cordes'},
    {f:'quintes',    n:'8',      i:[0,12],       d:'Octave'},
    {f:'quintes',    n:'5 (+8)', i:[0,7,12,19],  d:'Quinte doublée, 4 cordes'},
    {f:'dissonants', n:'(♭5)',     i:[0,6,12],     d:'Quinte diminuée (triton)'},
    {f:'dissonants', n:'5♭9',    i:[0,7,13],     d:'Quinte + neuvième mineure'},
    {f:'dissonants', n:'m♭9',    i:[0,7,13,15],  d:'Mineur + ♭9, très sombre'},
    {f:'dissonants', n:'(♭2)',     i:[0,13],       d:'Seconde mineure élargie'},
    {f:'dissonants', n:'dim',    i:[0,6,12,15],  d:'Diminué'},
    {f:'dissonants', n:'5♭6',    i:[0,7,12,20],  d:'Quinte + sixte mineure'},
    {f:'couleurs',   n:'m',      i:[0,7,12,15],  d:'Mineur'},
    {f:'couleurs',   n:'',       i:[0,7,12,16],  d:'Majeur'},
    {f:'couleurs',   n:'sus2',   i:[0,7,14],     d:'Suspendu 2'},
    {f:'couleurs',   n:'sus4',   i:[0,7,12,17],  d:'Suspendu 4'},
    {f:'couleurs',   n:'m(add9)',i:[0,7,14,15],  d:'Mineur add9'},
    {f:'couleurs',   n:'m7',     i:[0,7,10,15],  d:'Mineur 7'}
  ];

  const aTon = document.getElementById('a-tonique');
  const aFam = document.getElementById('a-famille');
  const grille = document.getElementById('a-grille');
  let racine = null;

  // Place les intervalles sur des cordes successives (en sautant une corde au besoin), max 5 cases d'écart
  function voicing(m, sR, fR, ints){
    const p0 = m[sR] + fR, out = [[sR, fR]];
    let s = sR + 1;
    for (let k = 1; k < ints.length; k++){
      let place = null;
      while (s < m.length && !place){
        const f = p0 + ints[k] - m[s];
        const fs = out.map(x => x[1]).concat(f).filter(x => x > 0);
        const ok = f >= 0 && f <= 24 && (fs.length ? Math.max(...fs) - Math.min(...fs) <= 4 : true);
        if (ok) place = [s, f];
        s++;
      }
      if (!place) return null;
      out.push(place);
    }
    return out;
  }

  function diagramme(m, forme){
    const fr = forme.map(x => x[1]).filter(f => f > 0);
    let debut = fr.length ? Math.min(...fr) : 1;
    if (Math.max(0, ...fr) <= 5) debut = 1;
    const nC = 5, nS = m.length, W = 150, H = 18 + nS * 13, x0 = 18, cw = (W - x0 - 6) / nC;
    const y = s => 10 + (nS - 1 - s) * 13;
    let h = `<svg viewBox="0 0 ${W} ${H}">`;
    for (let c = 0; c <= nC; c++){
      const x = x0 + c * cw;
      h += `<line x1="${x}" x2="${x}" y1="${y(nS-1)}" y2="${y(0)}" stroke="${c === 0 && debut === 1 ? '#e9e2cf' : '#55525a'}" stroke-width="${c === 0 && debut === 1 ? 3 : 1}"/>`;
    }
    for (let s = 0; s < nS; s++) h += `<line x1="${x0}" x2="${W - 6}" y1="${y(s)}" y2="${y(s)}" stroke="#8d8a86" stroke-width="${0.6 + (nS - 1 - s) * 0.18 + (s < 2 ? 0.5 : 0)}"/>`;
    const jouees = new Set(forme.map(x => x[0]));
    for (let s = 0; s < nS; s++) if (!jouees.has(s)) h += `<text x="8" y="${y(s) + 4}" font-size="10" fill="#5a5754" text-anchor="middle">×</text>`;
    forme.forEach(([s, f], i) => {
      if (f === 0){ h += `<circle cx="8" cy="${y(s)}" r="4.5" fill="none" stroke="${i === 0 ? '#ff1a33' : '#e9e2cf'}" stroke-width="1.6"/>`; return; }
      const cx = x0 + (f - debut + 0.5) * cw;
      h += `<circle cx="${cx}" cy="${y(s)}" r="5.5" fill="${i === 0 ? '#c4001d' : '#e9e2cf'}"/>`;
    });
    h += `<text x="${x0 + cw / 2}" y="${H - 1}" font-size="9" fill="#7a7672" text-anchor="middle">${debut}</text></svg>`;
    return h;
  }

  function rendre(){
    const m = midiCorde(), noms = FLATS[sel.value] ? FLAT : SHARP;
    const r = racine === null ? m[0] % 12 : racine;
    if (aTon.options.length !== 12){ for (let i = 0; i < 12; i++) aTon.add(new Option(SHARP[i] === FLAT[i] ? SHARP[i] : SHARP[i] + ' / ' + FLAT[i], i)); }
    aTon.value = r;
    grille.innerHTML = '';
    TYPES.filter(T => aFam.value === 'tout' || T.f === aFam.value).forEach(T => {
      // Fondamentale sur les deux cordes les plus graves, case la plus basse possible
      [0, 1].forEach(sR => {
        if (sR >= m.length - 1) return;
        const fR = ((r - m[sR]) % 12 + 12) % 12;
        const forme = voicing(m, sR, fR, T.i);
        if (!forme) return;
        const b = document.createElement('button');
        b.className = 'carte';
        b.innerHTML = `<b>${noms[r]}${T.n}</b><small>${T.d} · corde ${m.length - sR}</small>${diagramme(m, forme)}`;
        b.onclick = () => {
          grille.querySelectorAll('.carte.on').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
          playRef(forme.map(([s, f]) => freqMidi(m[s] + f)), lourd ? 2.6 : 3);
        };
        grille.appendChild(b);
      });
    });
  }

  // gratté : on enveloppe playRef pour décaler les cordes de 12 ms
  const playRefOrig = playRef;
  window.playRef = playRef = function(f, dur){
    if (!Array.isArray(f) || f.length < 2) return playRefOrig(f, dur);
    const ctx = getCtx(); if (ctx.state === 'suspended') ctx.resume();
    couper();
    voixEnCours = jouer(f, ctx.currentTime, dur || (lourd ? 4 : 3.5), {ecart: 0.012});
  };

  aTon.onchange = () => { racine = +aTon.value; rendre(); };
  aFam.onchange = rendre;
  sel.addEventListener('change', () => { racine = null; rendre(); });
  document.addEventListener('vue', e => { if (e.detail === 'accords') rendre(); });
  rendre();
})();
