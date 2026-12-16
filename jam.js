/* Onglet Jam : une batterie métal qui tourne en boucle pour improviser.
   Phrase de 4 mesures : groove A, A, variation B, fill, avec crash au retour.
   Pistes : K grosse caisse, S caisse claire, H charleston, O charleston ouvert, R ride, B cloche de ride,
   C crash, X china, 1-2-3 toms (aigu → basse). x = coup, X = accent, o = note fantôme. */
(function(){
  const groupe = (n, pos) => g => pos.includes(g % n) ? 'x' : '.';   // grosse caisse en groupes (polyrythme)

  const STYLES = {
    thrash: { nom: 'Thrash · skank beat', tempo: 200, desc: 'Grosse caisse sur les temps, caisse claire à contretemps : la polka du thrash.',
      A: {K:'x...x...x...x...', S:'..x...x...x...x.', R:'x.x.x.x.x.x.x.x.'},
      B: {K:'x...x...x...x...', S:'..x...x...x...x.', C:'x...x...x...x...'},
      F: {K:'x...x...x...x...', S:'x.x.x.x.........', 1:'........xx......', 2:'..........xx....', 3:'............xx..'} },
    blast: { nom: 'Death metal · blast beat', tempo: 210, desc: 'Blast traditionnel (grosse caisse et caisse claire en alternance), variation en hammer blast.',
      A: {K:'x.x.x.x.x.x.x.x.', S:'.x.x.x.x.x.x.x.x', R:'x.x.x.x.x.x.x.x.'},
      B: {K:'x.x.x.x.x.x.x.x.', S:'x.x.x.x.x.x.x.x.', C:'x...x...x...x...'},
      F: {K:'xxxxxxxxxxxxxxxx', S:'xxxx............', 1:'....xxxx........', 2:'........xxxx....', 3:'............xxxx'} },
    dpgroove: { nom: 'Groove double pédale', tempo: 150, desc: 'Doubles croches continues à la grosse caisse, caisse claire sur 2 et 4, cloche de ride en variation.',
      A: {K:'xxxxxxxxxxxxxxxx', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.'},
      B: {K:'xxxxxxxxxxxx.x.x', S:'....x.......x.x.', B:'x...x...x...x...', R:'..x...x...x...x.'},
      F: {K:'xxxxxxxxxxxxxxxx', S:'....x...x.x.....', 2:'..........xx....', 3:'............xxxx'} },
    deathcore: { nom: 'Deathcore · breakdown', tempo: 120, desc: 'Demi-tempo, caisse claire sur le 3, china en noires puis en croches.',
      A: {K:'x..x..x...x.x...', S:'........x.......', X:'x...x...x...x...'},
      B: {K:'x.xx..x.x.x..x..', S:'........x.......', X:'x.x.x.x.x.x.x.x.'},
      F: {K:'x..x..x.....x.x.', S:'........X.......', 1:'..........x.....', 2:'...........x....', 3:'.............x.x'} },
    djent: { nom: 'Djent · polyrythme', tempo: 130, desc: 'Grosse caisse en motif de 5 doubles croches par-dessus le 4/4, caisse claire sur le 3.',
      A: {K: groupe(5, [0, 2, 3]), S:'........x.......', R:'x...x...x...x...'},
      B: {K: groupe(7, [0, 2, 4, 5]), S:'........x.......', X:'x...x...x...x...'},
      F: {K: groupe(5, [0, 2, 3]), S:'........x.o.x.xx', 3:'............x.x.'} },
    groove: { nom: 'Groove metal', tempo: 115, desc: 'Grosse caisse syncopée, charleston ouvert sur le « et » du 4, à la Pantera ou Machine Head.',
      A: {K:'x..x..x.x.....x.', S:'....x.......x...', H:'x.x.x.x.x.x.x...', O:'..............x.'},
      B: {K:'x.xx....x.xx..x.', S:'....x.......x...', R:'x.x.x.x.x.x.x.x.', B:'x.......x.......'},
      F: {K:'x.....x.........', S:'....x...xx......', 1:'..........xx....', 2:'............x...', 3:'.............xx.'} },
    doom: { nom: 'Doom / sludge', tempo: 70, desc: 'Lent et lourd, crash qui roule en variation, toms qui tombent dans le fill.',
      A: {K:'x.....x.........', S:'........x.......', R:'x...x...x...x...'},
      B: {K:'x.....x...x.....', S:'........x.......', C:'x...x...x...x...'},
      F: {K:'x.....x.........', 3:'....x.x.........', 2:'........x.x.....', S:'............xxxx'} },
    dbeat: { nom: 'D-beat / crust', tempo: 180, desc: 'Le galop punk-métal : rapide, sale, crash qui roule en variation.',
      A: {K:'x.x...x.x.x...x.', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.'},
      B: {K:'x.x...x.x.x...x.', S:'....x.......x...', C:'x...x...x...x...'},
      F: {K:'x.x.....', S:'x.x.x.x.........', 1:'........xx......', 2:'..........xx....', 3:'............xxxx'} }
  };
  const INSTR = { K:'kick', S:'snare', H:'hat', O:'ohat', R:'ride', B:'bell', C:'crash', X:'china', 1:'tom1', 2:'tom2', 3:'tom3' };
  const PHRASE = ['A', 'A', 'B', 'F'];

  const jStyle = document.getElementById('j-style');
  const jDesc = document.getElementById('j-desc');
  const jPhrase = document.getElementById('j-phrase');
  const puce = document.getElementById('j-puce');
  for (const k in STYLES) jStyle.add(new Option(STYLES[k].nom, k));
  try { const s = localStorage.getItem('jam'); if (s && STYLES[s]) jStyle.value = s; } catch(e){}

  // Coups d'une double croche i (0 à 63) de la phrase
  function coups(i, style){
    const S = STYLES[style || jStyle.value], mesure = Math.floor(i / 16) % 4, pas = i % 16;
    const motif = S[PHRASE[mesure]], out = [];
    for (const piste in motif){
      const l = motif[piste];
      const c = typeof l === 'function' ? l(i) : (l[pas] || '.');
      if (c === '.') continue;
      let v = c === 'X' ? 1.15 : c === 'o' ? 0.4 : 1;
      if (piste === 'K' && pas % 2 === 1) v *= 0.85;       // double pédale : pied faible un peu plus doux
      out.push([INSTR[piste], v]);
    }
    if (i === 0) out.push(['crash', 1]);                    // retour de phrase
    return out;
  }

  function surligner(m){ [...jPhrase.children].forEach((e, k) => e.classList.toggle('on', k === m)); }

  window.sourceJam = function(){
    return {
      nom: 'jam', remplaceAcc: true, toujoursBoucle: true, pasParTemps: 4, longueur: 64,
      evenement(i, t, dt, aTemps){
        coups(i).forEach(([nom, v]) => Transport.frappe(nom, t, v));
        if (i % 16 === 0) aTemps(t, () => surligner(i / 16));
      },
      fin(){ surligner(-1); document.body.classList.remove('jam-actif'); }
    };
  };

  function majStyle(changeTempo){
    const S = STYLES[jStyle.value];
    jDesc.textContent = `${S.desc} Tempo suggéré : ${S.tempo} BPM.`;
    if (changeTempo){ bpm = S.tempo; placerRoue(bpm, true); sauverPratique(); }
    try { localStorage.setItem('jam', jStyle.value); } catch(e){}
  }
  jStyle.onchange = () => { majStyle(true); };   // la batterie en cours suit le nouveau style à la double croche suivante
  majStyle(false);

  // Pastille « jam en cours » visible dans les autres onglets
  puce.onclick = () => Transport.arreter();
  const observer = new MutationObserver(() => {
    const actif = Transport.source() === 'jam';
    document.body.classList.toggle('jam-actif', actif);
  });
  observer.observe(document.getElementById('g-jouer'), { childList: true, characterData: true, subtree: true });

  window.STYLES_JAM = STYLES; window.coupsJam = coups;
})();
