/* Transport commun : une seule horloge (12 « ticks » par temps) pilote la batterie,
   le clic et la source musicale (gamme ou riff). Les changements de tempo agissent au tick suivant. */
(function(){
  const TICKS = 120;   // divisible par 1, 2, 3, 4, 5, 6, 8 et 4/3 (quartolets)
  const T16 = TICKS / 4, MESURE = TICKS * 4;

  /* ---------- Batterie : sons synthétisés une seule fois (rendu hors ligne), puis rejoués ---------- */
  const KIT = {};
  let kitPret = null;

  function bruitBuf(oc, dur){
    const b = oc.createBuffer(1, Math.ceil(oc.sampleRate * dur), oc.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function bruit(oc, dur, filtres, env, dest){
    const s = oc.createBufferSource(); s.buffer = bruitBuf(oc, dur);
    let n = s;
    filtres.forEach(([type, f, q, g]) => { const b = oc.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (g) b.gain.value = g; n.connect(b); n = b; });
    const v = oc.createGain(); env(v.gain); n.connect(v); v.connect(dest); s.start(0);
  }
  function sature(oc, k){
    const ws = oc.createWaveShaper(), c = new Float32Array(1024);
    for (let i = 0; i < 1024; i++){ const x = i / 512 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    ws.curve = c; return ws;
  }
  // Banc d'oscillateurs carrés à rapports inharmoniques (principe des cymbales de boîte à rythmes) : son métallique
  function metal(oc, dest, mult = 1){
    const g = oc.createGain(); g.gain.value = 0.16; g.connect(dest);
    [205.3, 304.4, 369.6, 522.7, 540, 800].forEach(f => { const o = oc.createOscillator(); o.type = 'square'; o.frequency.value = f * mult; o.connect(g); o.start(0); });
  }
  const decroit = (g, v, d, a = 0.001) => { g.setValueAtTime(0, 0); g.linearRampToValueAtTime(v, a); g.exponentialRampToValueAtTime(0.0001, d); };

  const RECETTES = {
    kick: [0.5, (oc, out) => {
      const sat = sature(oc, 2.2); sat.connect(out);
      const o = oc.createOscillator(), g = oc.createGain();
      o.frequency.setValueAtTime(165, 0); o.frequency.exponentialRampToValueAtTime(55, 0.045); o.frequency.exponentialRampToValueAtTime(44, 0.3);
      decroit(g.gain, 0.95, 0.42); o.connect(g); g.connect(sat); o.start(0);
      const sub = oc.createOscillator(), gs = oc.createGain(); sub.frequency.value = 46;
      decroit(gs.gain, 0.35, 0.32, 0.01); sub.connect(gs); gs.connect(out); sub.start(0);
      // attaque de batteur, typée métal
      bruit(oc, 0.02, [['bandpass', 3200, 0.9], ['highpass', 1400]], gg => decroit(gg, 1.1, 0.012, 0.0005), out);
    }],
    snare: [0.45, (oc, out) => {
      const sat = sature(oc, 1.6); sat.connect(out);
      [[188, 0.65, 0.16], [334, 0.3, 0.08]].forEach(([f, v, d]) => {
        const o = oc.createOscillator(), g = oc.createGain(); o.type = 'triangle';
        o.frequency.setValueAtTime(f * 1.15, 0); o.frequency.exponentialRampToValueAtTime(f, 0.02);
        decroit(g.gain, v, d); o.connect(g); g.connect(sat); o.start(0);
      });
      bruit(oc, 0.4, [['highpass', 900], ['peaking', 2600, 1, 5], ['lowpass', 8000]], gg => decroit(gg, 0.75, 0.24, 0.002), sat);
      bruit(oc, 0.05, [['bandpass', 6200, 1.2]], gg => decroit(gg, 0.45, 0.035), out);
    }],
    hat: [0.12, (oc, out) => {
      const bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 10500; bp.Q.value = 0.9;
      const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7200;
      const g = oc.createGain(); decroit(g.gain, 1.4, 0.07);
      metal(oc, bp); bp.connect(hp); hp.connect(g); g.connect(out);
    }],
    ride: [0.9, (oc, out) => {
      const bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 7800; bp.Q.value = 1.6;
      const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4500;
      const g = oc.createGain(); decroit(g.gain, 1.0, 0.8, 0.002);
      metal(oc, bp, 1.07); bp.connect(hp); hp.connect(g); g.connect(out);
      const p = oc.createOscillator(), gp = oc.createGain(); p.frequency.value = 3350; decroit(gp.gain, 0.05, 0.5); p.connect(gp); gp.connect(out); p.start(0);
    }],
    crash: [2.0, (oc, out) => {
      const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4800;
      const g = oc.createGain(); decroit(g.gain, 0.9, 1.8, 0.003);
      metal(oc, hp, 0.93); hp.connect(g); g.connect(out);
      bruit(oc, 1.8, [['highpass', 6000], ['peaking', 8000, 0.8, 4]], gg => decroit(gg, 0.4, 1.5, 0.004), out);
    }],
    tom1: [0.6, (oc, out) => tom(oc, out, 210)],
    tom2: [0.7, (oc, out) => tom(oc, out, 150)],
    tom3: [0.8, (oc, out) => tom(oc, out, 98)],
    ohat: [0.45, (oc, out) => {
      const bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 9500; bp.Q.value = 0.8;
      const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
      const g = oc.createGain(); decroit(g.gain, 1.2, 0.4, 0.002);
      metal(oc, bp); bp.connect(hp); hp.connect(g); g.connect(out);
    }],
    bell: [0.9, (oc, out) => {
      [[1.0, 0.5], [2.71, 0.25], [4.3, 0.12]].forEach(([r, v]) => { const o = oc.createOscillator(), g = oc.createGain();
        o.frequency.value = 820 * r; decroit(g.gain, v, 0.8, 0.001); o.connect(g); g.connect(out); o.start(0); });
      const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
      const g = oc.createGain(); decroit(g.gain, 0.5, 0.5); metal(oc, hp, 1.1); hp.connect(g); g.connect(out);
    }],
    china: [1.0, (oc, out) => {
      const sat = sature(oc, 4); 
      const bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3600; bp.Q.value = 1.1;
      const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2400;
      const g = oc.createGain(); decroit(g.gain, 0.6, 0.75, 0.002);
      metal(oc, sat, 0.78); sat.connect(bp); bp.connect(hp); hp.connect(g); g.connect(out);
      bruit(oc, 0.8, [['bandpass', 5000, 0.7]], gg => decroit(gg, 0.3, 0.6), out);
    }]
  };

  function tom(oc, out, f){
    const o = oc.createOscillator(), g = oc.createGain(), sat = sature(oc, 1.5);
    o.frequency.setValueAtTime(f * 1.6, 0); o.frequency.exponentialRampToValueAtTime(f, 0.04); o.frequency.exponentialRampToValueAtTime(f * 0.85, 0.5);
    decroit(g.gain, 0.9, f > 180 ? 0.45 : 0.65); o.connect(g); g.connect(sat); sat.connect(out); o.start(0);
    bruit(oc, 0.1, [['bandpass', 2500, 0.8]], gg => decroit(gg, 0.35, 0.05), out);
  }

  function preparerKit(){
    if (kitPret) return kitPret;
    const sr = getCtx().sampleRate;
    kitPret = Promise.all(Object.keys(RECETTES).map(nom => {
      const [dur, fn] = RECETTES[nom];
      const oc = new OfflineAudioContext(1, Math.ceil(sr * dur), sr);
      const out = oc.createGain(); out.connect(oc.destination);
      fn(oc, out);
      return oc.startRendering().then(b => { KIT[nom] = b; });
    }));
    return kitPret;
  }

  // Bus : compresseur (cohésion) + petite réverbe de pièce. Sert en direct et pour le rendu de démo.
  function construireBus(ctx, dest){
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.12; comp.knee.value = 6;
    const vol = ctx.createGain(); vol.gain.value = 0.7;
    comp.connect(vol); vol.connect(dest);
    const ir = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 0.7), ctx.sampleRate);
    for (let c = 0; c < 2; c++){ const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < d.length; i++){ lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = lp * Math.pow(1 - i / d.length, 3); } }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    const env = ctx.createGain(); env.gain.value = 0.22;
    env.connect(conv); conv.connect(comp);
    return { sec: comp, rev: env };
  }
  let bus = null;
  function frappe(nom, t, vel = 1, ctx = getCtx(), b = null){
    if (!KIT[nom]) return;
    if (!b){ if (!bus) bus = construireBus(ctx, ctx.destination); b = bus; }
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = KIT[nom];
    g.gain.value = vel * (0.9 + Math.random() * 0.1);
    s.connect(g); g.connect(b.sec); if (nom !== 'kick') g.connect(b.rev);
    s.start(t);
  }
  const fut = {
    kick: (t, v = 1) => frappe('kick', t, v), snare: (t, v = 1) => frappe('snare', t, v * 0.9),
    hat: t => frappe('hat', t, 0.45), ride: t => frappe('ride', t, 0.4),
    crash: t => frappe('crash', t, 0.55), china: t => frappe('china', t, 0.5)
  };
  // volumes de base par instrument pour l'onglet Jam
  const NIVEAU = { kick: 1, snare: 0.9, hat: 0.45, ohat: 0.4, ride: 0.4, bell: 0.35, crash: 0.55, china: 0.5, tom1: 0.8, tom2: 0.85, tom3: 0.9 };

  // 16 doubles croches par mesure. K grosse caisse, S caisse claire, H charleston, R ride, C crash, X china
  const RYTHMES = {
    dp8:    {K:'x.x.x.x.x.x.x.x.', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.', C:'x...............'},
    dp16:   {K:'xxxxxxxxxxxxxxxx', S:'....x.......x...', R:'x...x...x...x...', C:'x...............'},
    blast:  {K:'x.x.x.x.x.x.x.x.', S:'.x.x.x.x.x.x.x.x', R:'x.x.x.x.x.x.x.x.', C:'x...............'},
    demi:   {K:'x..x..x...x.x...', S:'........x.......', X:'x...x...x...x...'},
    gallop: {K:'x.xxx.xxx.xxx.xx', S:'....x.......x...', H:'x...x...x...x...', C:'x...............'},
    dbeat:  {K:'x.x...x.x.x...x.', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.', C:'x...............'}
  };

  // Rendu hors ligne d'un rythme (pour écouter la batterie seule, ou pour les tests)
  async function demo(nom, tempo, mesures = 2){
    await preparerKit();
    if (typeof nom === 'object') return demoSource(nom, tempo, mesures);
    const sr = getCtx().sampleRate, d16 = 60 / tempo / 4, n = 16 * mesures;
    const oc = new OfflineAudioContext(2, Math.ceil(sr * (n * d16 + 2)), sr);
    const b = construireBus(oc, oc.destination), r = RYTHMES[nom];
    for (let k = 0; k < n; k++){
      const i = k % 16, t = 0.05 + k * d16;
      if (r.K && r.K[i] === 'x') frappe('kick', t, nom === 'dp16' ? (k % 2 ? 0.8 : 1) : 1, oc, b);
      if (r.S && r.S[i] === 'x') frappe('snare', t, 0.9, oc, b);
      if (r.H && r.H[i] === 'x') frappe('hat', t, 0.45, oc, b);
      if (r.R && r.R[i] === 'x') frappe('ride', t, 0.4, oc, b);
      if (r.X && r.X[i] === 'x') frappe('china', t, 0.5, oc, b);
      if (r.C && r.C[i] === 'x' && k === 0) frappe('crash', t, 0.55, oc, b);
    }
    return oc.startRendering();
  }
  // Rendu hors ligne d'une source de batterie (style Jam) : source.coups(i) → [[nom, vélocité], …]
  async function demoSource(source, tempo, mesures){
    await preparerKit();
    const sr = getCtx().sampleRate, d16 = 60 / tempo / 4, n = 16 * mesures;
    const oc = new OfflineAudioContext(2, Math.ceil(sr * (n * d16 + 2)), sr);
    const b = construireBus(oc, oc.destination);
    for (let i = 0; i < n; i++) source.coups(i).forEach(([nom, v]) => frappe(nom, 0.05 + i * d16, v * (NIVEAU[nom] || 1), oc, b));
    return oc.startRendering();
  }

  function clic(t, fort){
    const ctx = getCtx(), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = fort ? 1760 : 1180;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fort ? 0.3 : 0.18, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.05);
  }

  /* ---------- Ordonnanceur ---------- */
  let L = null;

  function arreter(){
    jeton++;
    if (L){ clearInterval(L.id); L.minuteries.forEach(clearTimeout); if (L.source.fin) L.source.fin(); }
    L = null; couper();
    btnJouer.textContent = '▶ Jouer'; btnJouer.classList.remove('joue');
  }

  let jeton = 0;
  async function demarrer(source){
    const ctx = getCtx(); if (ctx.state === 'suspended') ctx.resume();
    arreter();
    if (!source || !source.longueur) return;
    const moi = ++jeton;
    if (RYTHMES[prAcc.value] || source.remplaceAcc) await preparerKit();
    if (moi !== jeton) return;            // un autre démarrage ou un arrêt est arrivé pendant la préparation
    const pas = source.toujoursBoucle ? 0 : +prPas.value, boucle = source.toujoursBoucle || pas !== 0;
    L = { source, boucle, pas, k: 0, etape: 0, dec: prDec.checked ? 4 * TICKS : 0, decK: 0,
          t: ctx.currentTime + 0.08, minuteries: [], fini: false };
    btnJouer.textContent = '■ Arrêter'; btnJouer.classList.add('joue');
    L.id = setInterval(tic, 25);
    tic();
  }

  // planifie une action d'interface au moment où le son joue
  function aTemps(t, fn){
    if (!L) return;
    const l = L;
    l.minuteries.push(setTimeout(() => { if (L === l) fn(); }, Math.max(0, (t - getCtx().currentTime) * 1000)));
    if (l.minuteries.length > 120) l.minuteries.splice(0, 60);
  }

  function tic(){
    const ctx = getCtx();
    while (L && !L.fini && L.t < ctx.currentTime + 0.12){
      const dt = 60 / bpm / TICKS;
      // Décompte : 4 clics
      if (L.dec > 0){
        if (L.decK % TICKS === 0) clic(L.t, L.decK === 0);
        L.decK++; L.dec--; L.t += dt; continue;
      }
      const k = L.k, src = L.source, acc = src.remplaceAcc ? 'aucun' : prAcc.value;
      // Batterie / clic
      if (acc === 'clic' && k % TICKS === 0) clic(L.t, (k / TICKS) % 4 === 0);
      if (RYTHMES[acc] && k % T16 === 0){
        const i = (k / T16) % 16, r = RYTHMES[acc];
        const kickRiff = src.kicks && (acc === 'demi' || acc === 'dp16');
        if (kickRiff){ if (src.kicks(k / T16)) fut.kick(L.t); }
        else if (r.K && r.K[i] === 'x') fut.kick(L.t, acc === 'dp16' && i % 2 ? 0.8 : 1);
        if (r.S && r.S[i] === 'x') fut.snare(L.t);
        if (r.H && r.H[i] === 'x') fut.hat(L.t);
        if (r.R && r.R[i] === 'x') fut.ride(L.t);
        if (r.X && r.X[i] === 'x') fut.china(L.t);
        if (r.C && r.C[i] === 'x' && k % (MESURE * 4) === 0) fut.crash(L.t);   // crash au début de chaque 4 mesures
      }
      // Source musicale
      const tpe = TICKS / src.pasParTemps;
      if (k % tpe === 0){
        if (L.etape >= src.longueur){
          if (!L.boucle){
            L.fini = true;
            const l = L; setTimeout(() => { if (L === l) arreter(); }, (L.t - ctx.currentTime) * 1000 + 400);
            break;
          }
          L.etape = 0;
          if (L.pas > 0){ bpm = Math.min(BPM_MAX, bpm + L.pas); placerRoue(bpm, true); sauverPratique(); document.dispatchEvent(new Event('tempo')); }
        }
        src.evenement(L.etape, L.t, 60 / bpm / src.pasParTemps, aTemps);
        L.etape++;
      }
      L.k++; L.t += dt;
    }
  }

  /* ---------- Source : gamme ---------- */
  function sourceGamme(){
    const base = cheminGamme(), sub = prSub.value === 'q' ? 4 / 3 : +prSub.value, m = midiCorde();
    const seq = (+prPas.value !== 0 && base.length > 1) ? base.slice(0, -1) : base;
    return {
      pasParTemps: sub, longueur: seq.length,
      evenement(i, t, duree, aTemps){
        const [s, f] = seq[i];
        voixEnCours.push(...jouer([freqMidi(m[s] + f)], t, Math.min(0.9, Math.max(0.12, duree * 1.5))));
        if (voixEnCours.length > 40) voixEnCours.splice(0, voixEnCours.length - 40);
        aTemps(t, () => flash(s, f));
      }
    };
  }

  btnJouer.onclick = () => {
    if (L) return arreter();
    if (vueActive === 'riffs' && window.sourceRiff) demarrer(window.sourceRiff());
    else if (vueActive === 'jam' && window.sourceJam) demarrer(window.sourceJam());
    else demarrer(sourceGamme());
  };

  window.Transport = { demarrer, arreter, enCours: () => !!L, source: () => L && L.source.nom, fut, clic, demo, preparerKit,
    frappe: (nom, t, v = 1) => frappe(nom, t, v * (NIVEAU[nom] || 1)) };
  // préparer les sons dès qu'on choisit une batterie
  prAcc.addEventListener('change', () => { if (RYTHMES[prAcc.value]) preparerKit(); });
})();
