/* Transport commun : une seule horloge (12 « ticks » par temps) pilote la batterie,
   le clic et la source musicale (gamme ou riff). Les changements de tempo agissent au tick suivant. */
(function(){
  const TICKS = 12;

  /* ---------- Batterie synthétisée ---------- */
  let bruit = null, bus = null;
  function prep(){
    const ctx = getCtx();
    if (!bruit){
      bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = bruit.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (!bus){ bus = ctx.createGain(); bus.gain.value = 0.75; bus.connect(ctx.destination); }
    return ctx;
  }
  function souffle(t, dur, filtres, vol){
    const ctx = prep(), src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = bruit;
    let n = src;
    filtres.forEach(([type, f, q]) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; n.connect(b); n = b; });
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(g); g.connect(bus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }
  const fut = {
    kick(t, v = 1){
      const ctx = prep(), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.07);
      g.gain.setValueAtTime(1.1 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.25);
      souffle(t, 0.012, [['highpass', 2500]], 0.35 * v);      // claquement de batteur (le « click » métal)
    },
    snare(t){
      const ctx = prep(), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.05);
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.1);
      souffle(t, 0.17, [['bandpass', 2200, 0.6]], 0.9);
    },
    hat(t){ souffle(t, 0.045, [['highpass', 7500]], 0.28); },
    crash(t){ souffle(t, 1.1, [['highpass', 3500], ['peaking', 6000, 1]], 0.32); },
    china(t){ souffle(t, 0.5, [['bandpass', 4200, 1.4]], 0.45); }
  };

  // 16 doubles croches par mesure. K kick, S caisse claire, H charleston, C crash, X china
  const RYTHMES = {
    dp8:    {K:'x.x.x.x.x.x.x.x.', S:'....x.......x...', H:'x...x...x...x...', C:'x...............'},
    dp16:   {K:'xxxxxxxxxxxxxxxx', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.', C:'x...............'},
    blast:  {K:'x.x.x.x.x.x.x.x.', S:'.x.x.x.x.x.x.x.x', H:'x.x.x.x.x.x.x.x.', C:'x...............'},
    demi:   {K:'x..x..x...x.x...', S:'........x.......', X:'x...x...x...x...'},
    gallop: {K:'x.xxx.xxx.xxx.xx', S:'....x.......x...', H:'x...x...x...x...', C:'x...............'},
    dbeat:  {K:'x.x...x.x.x...x.', S:'....x.......x...', H:'x.x.x.x.x.x.x.x.', C:'x...............'}
  };

  function clic(t, fort){
    const ctx = prep(), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = fort ? 1760 : 1180;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(fort ? 0.3 : 0.18, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.05);
  }

  /* ---------- Ordonnanceur ---------- */
  let L = null;

  function arreter(){
    if (L){ clearInterval(L.id); L.minuteries.forEach(clearTimeout); if (L.source.fin) L.source.fin(); }
    L = null; couper();
    btnJouer.textContent = '▶ Jouer'; btnJouer.classList.remove('joue');
  }

  function demarrer(source){
    const ctx = getCtx(); if (ctx.state === 'suspended') ctx.resume();
    arreter();
    if (!source || !source.longueur) return;
    const pas = +prPas.value, boucle = pas !== 0;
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
      const k = L.k, src = L.source, acc = prAcc.value;
      // Batterie / clic
      if (acc === 'clic' && k % TICKS === 0) clic(L.t, (k / TICKS) % 4 === 0);
      if (RYTHMES[acc] && k % 3 === 0){
        const i = (k / 3) % 16, r = RYTHMES[acc];
        const kickRiff = src.kicks && (acc === 'demi' || acc === 'dp16');
        if (kickRiff){ if (src.kicks(k)) fut.kick(L.t); }
        else if (r.K && r.K[i] === 'x') fut.kick(L.t);
        if (r.S && r.S[i] === 'x') fut.snare(L.t);
        if (r.H && r.H[i] === 'x') fut.hat(L.t);
        if (r.X && r.X[i] === 'x') fut.china(L.t);
        if (r.C && r.C[i] === 'x' && (k / 48) % 4 === 0) fut.crash(L.t);   // crash au début de chaque 4 mesures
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
    const base = cheminGamme(), sub = +prSub.value, m = midiCorde();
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
    else demarrer(sourceGamme());
  };

  window.Transport = { demarrer, arreter, enCours: () => !!L, fut, clic };
})();
