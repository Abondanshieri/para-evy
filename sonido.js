/* ---------- efectos y ambiente (sin música) ----------
   Cadena: ambientes + efectos -> compresor -> máster (fundidos) -> pausa -> salida.
   Todos los volúmenes largos salen del tiempo de la película, así la barra y repetir funcionan.
   Van por debajo de la música de Spotify, que suena aparte y no deja cambiar su volumen:
   las subidas y bajadas se hacen aquí, apartando los efectos en el abrazo y en los créditos. */
let audio, mezcla, master, pausaG, efectos, ruido, capas, cuerdas;
let ultimo = 0, enPausa = false;

// curvas [segundo, nivel]
// entra suave; baja al llegar el abrazo (31) y otra vez en los créditos (39), y sale sin corte hasta 55
const MASTER = [[0, 0], [.6, .3], [2.6, .85], [29, .85], [33, .5], [38.5, .45], [41, .3], [47.5, .3], [50, .2], [52.5, .09], [55, 0]];
const AMBIENTES = {
  proyector: [[0, 0], [1, .022], [2.6, .022], [3.6, 0]],
  brisa: [[2.4, 0], [4.5, .028], [8.8, .032], [10.2, .06], [11.2, 0], [16, 0], [18.2, .075], [24, .075], [26, .05], [31, .022], [49, .018], [54, 0]],
  astral: [[10.4, 0], [12.6, .016], [15, .018], [16.2, .012], [17.8, 0]],
  calor: [[30, 0], [34.6, .007], [45, .005], [50, .004], [54, 0]], // acorde sostenido: muy bajo, para no chocar con la canción
};

function curva(t, p) {
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (t < p[i][0]) {
    const [a, va] = p[i - 1], [b, vb] = p[i];
    return va + (vb - va) * (t - a) / (b - a);
  }
  return p[p.length - 1][1];
}
const nodoGain = (valor, destino) => { const v = audio.createGain(); v.gain.value = valor; v.connect(destino); return v; };
const filtroDe = (tipo, f, destino, q = .7) => {
  const b = audio.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; b.connect(destino); return b;
};
function buclRuido(destino) {
  const s = audio.createBufferSource(); s.buffer = ruido; s.loop = true; s.connect(destino); s.start(); return s;
}
function oscilador(f, destino, tipo = 'sine', desafina = 0) {
  const o = audio.createOscillator(); o.type = tipo; o.frequency.value = f; o.detune.value = desafina; o.connect(destino); o.start(); return o;
}
function acorde(notas, corte, destino) { // colchón: cada nota doblada y algo desafinada, con respiración lenta
  const salida = nodoGain(0, destino), lp = filtroDe('lowpass', corte, salida);
  const lfo = audio.createGain(); lfo.gain.value = corte * .35; lfo.connect(lp.frequency); oscilador(.13, lfo);
  notas.forEach((f, i) => [-6, 6].forEach(d => oscilador(f, nodoGain(.5 / (1 + i * .35), lp), 'triangle', d)));
  return salida;
}

// Karplus-Strong: cuerda pulsada calculada una sola vez por nota
function cuerda(f) {
  const sr = audio.sampleRate, n = Math.round(sr / f - .5), dur = 2.6;
  const buf = audio.createBuffer(1, Math.floor(sr * dur), sr), d = buf.getChannelData(0);
  let suave = 0, media = 0;
  for (let i = 0; i < n; i++) { suave += .45 * (Math.random() * 2 - 1 - suave); d[i] = suave; media += suave / n; }
  for (let i = 0; i < n; i++) d[i] -= media;
  for (let i = n; i < d.length; i++) d[i] = .996 * .5 * (d[i - n] + d[i - n + 1]);
  const cola = Math.floor(sr * .4);
  for (let i = 0; i < cola; i++) d[d.length - 1 - i] *= i / cola;
  return buf;
}
const ACORDES = {
  mi: [82.41, 123.47, 164.81, 207.65, 246.94, 329.63],
  la: [110, 164.81, 220, 246.94, 277.18, 329.63],
};

export function prepararAudio() {
  if (audio) return audio.resume();
  if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // para no cortar Spotify en iPhone
  audio = new AudioContext();

  pausaG = nodoGain(1, audio.destination);
  master = nodoGain(0, pausaG);
  const comp = audio.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .3;
  comp.connect(master);
  mezcla = nodoGain(.8, comp);
  efectos = nodoGain(1, mezcla);

  ruido = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // proyector: chasquido rítmico a 16 cuadros por segundo
  const proyector = nodoGain(0, mezcla), aleteo = nodoGain(.5, proyector);
  const prof = audio.createGain(); prof.gain.value = .5; prof.connect(aleteo.gain); oscilador(16, prof);
  buclRuido(filtroDe('bandpass', 1800, aleteo, .9));
  // brisa: ruido filtrado, las ráfagas se mueven con el tiempo de la película
  const brisa = nodoGain(0, mezcla), brisaLp = filtroDe('lowpass', 500, brisa);
  buclRuido(filtroDe('highpass', 120, brisaLp));
  capas = {
    proyector, brisa, brisaLp,
    astral: acorde([110, 164.81, 246.94, 277.18], 700, mezcla),
    calor: acorde([82.41, 164.81, 207.65, 246.94], 600, mezcla),
  };
  cuerdas = Object.fromEntries(Object.entries(ACORDES).map(([k, notas]) => [k, notas.map(cuerda)]));
}

/* --- sonidos sueltos: siempre con ataque y caída, programados en el reloj de audio --- */
function envolvente(a, ataque, dur, vol) {
  const v = nodoGain(0, efectos);
  v.gain.setValueAtTime(0, a);
  v.gain.linearRampToValueAtTime(vol, a + ataque);
  v.gain.exponentialRampToValueAtTime(vol * .01, a + dur - .02);
  v.gain.linearRampToValueAtTime(0, a + dur);
  return v;
}
function tono(a, f, dur, vol, { f2 = f, ataque = .02, tipo = 'sine' } = {}) {
  const o = audio.createOscillator();
  o.type = tipo; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f2, a + dur);
  o.connect(envolvente(a, ataque, dur, vol)); o.start(a); o.stop(a + dur);
}
function soplo(a, f, f2, dur, vol, pico = .45) {
  const s = audio.createBufferSource(), b = filtroDe('bandpass', f, envolvente(a, dur * pico, dur, vol), 1.2);
  s.buffer = ruido; s.loop = true;
  b.frequency.setValueAtTime(f, a); b.frequency.exponentialRampToValueAtTime(f2, a + dur);
  s.connect(b); s.start(a, Math.random() * 2); s.stop(a + dur);
}
function rasgueo(a, nombre, vol) {
  cuerdas[nombre].forEach((buf, i) => {
    const s = audio.createBufferSource(), v = audio.createGain(), lp = filtroDe('lowpass', 2600, efectos);
    s.buffer = buf; v.gain.value = vol * (1 - i * .07);
    s.connect(v).connect(lp); s.start(a + i * .042);
  });
}
function pajaro(a, base, vol) {
  [0, .15, .34].forEach((d, i) => tono(a + d, base * (1 + i * .06), .11, vol, { f2: base * 1.35, ataque: .025 }));
}
function campanita(a, f, vol, dur = 2.4) {
  tono(a, f, dur, vol, { ataque: .08 });
  tono(a, f * 2.005, dur * .6, vol * .25, { ataque: .08 });
}
function latido(a, vol) {
  [[0, 1], [.24, .65]].forEach(([d, k]) => {
    tono(a + d, 105, .24, vol * k, { f2: 52, ataque: .03 });
    tono(a + d, 160, .14, vol * k * .3, { f2: 90, ataque: .03 }); // armónico: el celular no reproduce los graves
  });
}

const sucesos = [ // [segundo de película, sonido(momento de audio)]
  ...[0, 1, 2].map(s => [s + .02, a => tono(a, 660, .3, .028 + s * .008)]), // 3, 2, 1
  ...Array.from({ length: 6 }, (_, i) => [3.2 + i * .33, a => soplo(a, 320, 190, .14, .07, .25)]), // pasos
  [4.35, a => soplo(a, 450, 2000, 1.1, .11)], // entra la chalina
  [5.6, a => tono(a, 460, .28, .08, { f2: 190 })], [6.3, a => soplo(a, 1700, 520, .6, .08)], // cabezazo y vuelo
  [6.9, a => tono(a, 230, .32, .12, { f2: 75 })], [7.3, a => soplo(a, 550, 1700, .8, .085)],
  [8.2, a => soplo(a, 700, 2200, .55, .11, .7)], // tirón
  [9, a => { soplo(a, 260, 1400, 1.9, .16, .8); tono(a, 110, 1.9, .045, { f2: 220, ataque: 1.3 }); }], // la envuelve
  [10.55, a => tono(a, 260, .55, .1, { f2: 65, ataque: .05 })],
  ...[[11.9, 880], [12.9, 1108.73], [13.6, 987.77], [14.5, 1318.51]].map(([s, f]) => [s, a => campanita(a, f, .018)]), // lo que flota
  [15, a => { soplo(a, 220, 2800, 2.4, .13, .85); tono(a, 220, 2.3, .022, { f2: 659.25, ataque: 1.8 }); }], // cae hacia la luz
  [17, a => { campanita(a, 659.25, .032, 2.8); campanita(a + .12, 987.77, .022, 2.6); }], // llega al prado
  ...[[17.9, 2500], [19.3, 3000], [20.7, 2250], [24.5, 2800], [28.4, 2400], [39, 2700], [46, 2300]]
    .map(([s, f], i) => [s, a => pajaro(a, f, i < 4 ? .019 : .01)]),
  [21.6, a => rasgueo(a, 'mi', .11)], [22.8, a => rasgueo(a, 'la', .1)],
  [23.7, a => soplo(a, 500, 2300, 1.3, .12)], [25.4, a => soplo(a, 1300, 320, 1, .1)], // vuelve la chalina
  [27, a => rasgueo(a, 'mi', .06)],
  [30.7, a => soplo(a, 650, 340, 2.4, .07)], // se vuelve abrazo
  ...[33.6, 34.75, 35.9, 37.1, 38.35, 39.65, 41].map((s, i) => [s, a => latido(a, .085 - i * .008)]),
  [37, a => rasgueo(a, 'mi', .05)], [44, a => rasgueo(a, 'la', .045)], // apenas, acompañan a las cuerdas que vibran
  [47.6, a => [329.63, 415.3, 493.88].forEach((f, i) => campanita(a + i * .22, f, .02, 4.5))], // resolución
];

function cortarEfectos() { // al saltar en la línea de tiempo, las colas anteriores se apagan sin chasquido
  const viejo = efectos, a = audio.currentTime;
  viejo.gain.setTargetAtTime(0, a, .025);
  const reloj = audio.createConstantSource();
  reloj.onended = () => viejo.disconnect();
  reloj.connect(viejo); reloj.offset.value = 0; reloj.start(); reloj.stop(a + .2);
  efectos = nodoGain(1, mezcla);
}

export function sonar(antes, ahora) {
  if (!audio) return;
  if (Math.abs(antes - ultimo) > .001) cortarEfectos();
  ultimo = ahora;
  const a = audio.currentTime;
  for (const [s, f] of sucesos) if (s > antes && s <= ahora) f(a + .02);
  master.gain.setTargetAtTime(curva(ahora, MASTER), a, .08);
  const rafaga = 1 + .3 * Math.sin(ahora * 1.3) + .15 * Math.sin(ahora * 2.9);
  for (const [nombre, puntos] of Object.entries(AMBIENTES))
    capas[nombre].gain.setTargetAtTime(curva(ahora, puntos) * (nombre === 'brisa' ? rafaga : 1), a, .2);
  capas.brisaLp.frequency.setTargetAtTime((ahora < 16 ? 420 : 850) * rafaga, a, .4);
}

export function pausarAudio(pausado) {
  if (!audio) return;
  enPausa = pausado;
  const a = audio.currentTime;
  pausaG.gain.cancelScheduledValues(a);
  if (!pausado) { audio.resume(); pausaG.gain.setTargetAtTime(1, a, .06); return; }
  pausaG.gain.setTargetAtTime(0, a, .025);
  const reloj = audio.createConstantSource(); // suspende cuando ya bajó el volumen
  reloj.offset.value = 0; reloj.connect(pausaG);
  reloj.onended = () => { if (enPausa) audio.suspend(); };
  reloj.start(); reloj.stop(a + .15);
}
