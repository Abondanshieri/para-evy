// Herramientas de dibujo y personajes. Todo se pinta sobre el contexto activo `g`.
export let g = null;
export const usar = ctx => { g = ctx; };
export let pulso = 0;
export const latir = t => { pulso = Math.floor(t * 8); };

export const clamp = x => Math.min(1, Math.max(0, x));
export const tramo = (t, a, b) => clamp((t - a) / (b - a));
export const suave = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
export const mezcla = (a, b, k) => a + (b - a) * k;
export const ruido = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// Curva continua (Catmull-Rom en el tiempo) por claves [t, v1, v2, ...]: sin frenazos ni saltos.
export function curva(t, claves) {
  let i = 0;
  while (i < claves.length - 2 && t > claves[i + 1][0]) i++;
  const k0 = claves[Math.max(0, i - 1)], k1 = claves[i], k2 = claves[i + 1], k3 = claves[Math.min(claves.length - 1, i + 2)];
  const h = k2[0] - k1[0], u = clamp((t - k1[0]) / h), u2 = u * u, u3 = u2 * u;
  return k1.slice(1).map((p1, j) => {
    const p2 = k2[j + 1];
    // si dos claves repiten valor, se queda quieto (tangente cero)
    const m1 = p1 === p2 || k0[j + 1] === p1 ? 0 : (p2 - k0[j + 1]) / (k2[0] - k0[0]) * h;
    const m2 = p1 === p2 || k3[j + 1] === p2 ? 0 : (k3[j + 1] - p1) / (k3[0] - k1[0]) * h;
    return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
  });
}

export function forma(puntos, relleno, { linea = '#2a1c18', grosor = 2.4, tiembla = 1.6, id = 1, cerrada = true } = {}) {
  const camino = pasada => {
    g.beginPath();
    const p = puntos.map(([x, y], i) => [x + (ruido(id + i * 7 + pulso * 13 + pasada * 91) - .5) * tiembla * 2,
      y + (ruido(id + i * 11 + pulso * 17 + pasada * 53) - .5) * tiembla * 2]);
    const medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (cerrada) {
      g.moveTo(...medio(p.at(-1), p[0]));
      p.forEach((q, i) => g.quadraticCurveTo(...q, ...medio(q, p[(i + 1) % p.length])));
      g.closePath();
    } else {
      g.moveTo(...p[0]);
      for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(...p[i], ...medio(p[i], p[i + 1]));
      g.lineTo(...p.at(-1));
    }
  };
  if (relleno) { camino(0); g.fillStyle = relleno; g.fill(); }
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = linea;
  g.lineWidth = grosor; camino(1); g.stroke();
  g.lineWidth = grosor * .4; camino(2); g.stroke();
}
export const ovalo = (x, y, rx, ry, n = 14) => Array.from({ length: n }, (_, i) =>
  [x + Math.cos(i / n * 6.2832) * rx, y + Math.sin(i / n * 6.2832) * ry]);
export function trazo(puntos, color, ancho) {
  g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(...puntos[0]);
  for (let i = 1; i < puntos.length - 1; i++)
    g.quadraticCurveTo(...puntos[i], (puntos[i][0] + puntos[i + 1][0]) / 2, (puntos[i][1] + puntos[i + 1][1]) / 2);
  g.lineTo(...puntos.at(-1));
  g.stroke();
}
export function tubo(puntos, color, ancho) { trazo(puntos, '#2a1c18', ancho + 4); trazo(puntos, color, ancho); }

/* ---------- ella: traje de inspiración gitana con toques formales ----------
   origen en los pies; mide ~210 unidades. p: {paso, anda, giroFalda, manoIzq:[x,y], manoDer:[x,y], cabeza, viento} */
export function chica(p = {}) {
  const { paso = 0, anda = 0, manoIzq = [-40, -80], manoDer = [40, -80], cabeza = 0, viento = 0 } = p;
  const bote = Math.abs(Math.cos(paso)) * 4 * anda;
  const vuelo = Math.sin(paso) * 9 * anda + viento * 10;
  g.save();
  g.translate(0, -bote);
  // zapatos
  for (const l of [-1, 1]) forma(ovalo(l * 11 + Math.sin(paso) * 9 * l * anda, -3 + bote, 9, 5, 9), '#2a1c18', { id: 5 + l, tiembla: .5 });
  function brazos() {
  for (const [mano, l] of [[manoIzq, -1], [manoDer, 1]]) {
    const hombro = [l * 17, -134], codo = [(hombro[0] + mano[0]) / 2 + l * 11, (hombro[1] + mano[1]) / 2 + 6];
    if (!p.sinBrazos) tubo([hombro, codo, mano], '#f3ead9', 9);
    forma(ovalo(hombro[0] + l * 7, hombro[1] + 5, 12, 13, 10), '#f3ead9', { id: 40 + l, grosor: 2 });
    if (p.sinBrazos) continue;
    trazo([[mano[0] - 5, mano[1] - 6], [mano[0] + 5, mano[1] - 6]], '#2a1c18', 5); // puño formal
    forma(ovalo(mano[0], mano[1] + 2, 7, 9, 9), '#B3202A', { id: 50 + l, grosor: 2, tiembla: .6 });
  }
  }
  // falda de tres volantes
  const volante = (y0, y1, a0, a1, color, id) => {
    const borde = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, x = mezcla(-a1, a1, u) + vuelo * (1 - Math.abs(u - .5));
      borde.push([x, y1 + Math.sin(u * 19 + paso * .5 + id) * 3.5]);
    }
    forma([[-a0, y0], [a0, y0], ...borde.reverse()], color, { id, tiembla: .9 });
    trazo(borde.map(([x, y]) => [x, y - 5]), '#D7A13B', 2.4);
  };
  volante(-55, -12, 30, 52, '#4d1f3f', 11);
  volante(-78, -38, 24, 44, '#7a2448', 19);
  volante(-101, -64, 17, 34, '#4d1f3f', 27);
  for (let i = -2; i <= 2; i++) trazo([[i * 6, -94], [i * 10 + vuelo * .3, -68]], 'rgba(20,8,16,.35)', 2);
  // blusa de manga abullonada, chaleco entallado y cuello formal
  const arriba = Math.min(manoIzq[1], manoDer[1]) < -138;
  if (!arriba) brazos();
  forma([[-19, -140], [19, -140], [14, -112], [17, -98], [-17, -98], [-14, -112]], '#f3ead9', { id: 31, tiembla: .8 });
  forma([[-19, -138], [-8, -140], [0, -116], [8, -140], [19, -138], [14, -112], [17, -98], [0, -91], [-17, -98], [-14, -112]], '#27303f', { id: 33, tiembla: .8 });
  for (let y = -112; y <= -100; y += 6) { g.fillStyle = '#D7A13B'; g.beginPath(); g.arc(0, y, 1.6, 0, 7); g.fill(); }
  forma([[-17, -100], [17, -100], [18, -92], [4, -88], [-18, -93]], '#B07A2A', { id: 35, tiembla: .6 }); // faja
  for (let i = -3; i <= 3; i++) { g.fillStyle = '#E0B04A'; g.beginPath(); g.arc(i * 5 + vuelo * .08, -84 + Math.sin(i + paso) * 2, 2, 0, 7); g.fill(); }
  forma([[-10, -144], [0, -137], [10, -144], [7, -149], [-7, -149]], '#fffaf0', { id: 37, tiembla: .4, grosor: 1.6 });
  trazo([[0, -138], [-6 - viento * 3, -126]], '#1c1412', 3); trazo([[0, -138], [6 - viento * 3, -125]], '#1c1412', 3);
  // cabeza
  g.save(); g.translate(0, -146); g.rotate(cabeza); g.translate(0, 146);
  forma([[-30, -186], [0, -204], [30, -186], [37 + vuelo * .5, -156], [33 + vuelo, -128], [20, -138], [-20, -138], [-33 + vuelo, -126], [-37 + vuelo * .5, -156]], '#2B1D1A', { id: 61, tiembla: 2 });
  forma(ovalo(0, -168, 22, 24), '#dfa97f', { id: 67, tiembla: .8 });
  forma([[-25, -176], [-14, -196], [14, -196], [26, -174], [8, -184], [-4, -182], [-22, -168]], '#2B1D1A', { id: 71 });
  trazo([[-23, -182], [0, -190], [23, -182]], '#7a2448', 7); // cintillo con monedas
  for (let i = -2; i <= 2; i++) { g.fillStyle = '#E0B04A'; g.beginPath(); g.arc(i * 8, -182 + Math.abs(i) * 1.5, 1.8, 0, 7); g.fill(); }
  for (const l of [-1, 1]) {
    forma(ovalo(l * 25, -156 + Math.sin(paso + l) * anda, 4.5, 5.5, 9), null, { linea: '#C99B3D', grosor: 2, tiembla: .3, id: 75 + l }); // aretes
    forma(ovalo(l * 10, -168, 8, 7.5, 12), null, { linea: '#A8863C', grosor: 2.6, tiembla: .35, id: 80 + l });             // lentes mate
  }
  trazo([[-2.5, -169], [0, -171], [2.5, -169]], '#A8863C', 2.2);
  g.restore();
  if (arriba) brazos();
  g.restore();
}

// Los brazos que nacen de la chalina: solo mangas y guantes jade, por delante de ella. k: 0..1
export function abrazo(k) {
  if (k <= 0) return;
  const tono = tramo(k, .45, .95);
  const color = `rgb(${mezcla(179, 116, tono)},${mezcla(32, 108, tono)},${mezcla(42, 98, tono)})`;
  const avance = suave(tramo(k, 0, .8));
  const brazo = (pts, quitar) => { // la manga crece desde el hombro hacia la mano
    const n = 24, linea = [];
    for (let i = 0; i <= n * avance * quitar; i++) {
      const u = i / n, v = 1 - u;
      linea.push([v * v * v * pts[0][0] + 3 * v * v * u * pts[1][0] + 3 * v * u * u * pts[2][0] + u ** 3 * pts[3][0],
        v * v * v * pts[0][1] + 3 * v * v * u * pts[1][1] + 3 * v * u * u * pts[2][1] + u ** 3 * pts[3][1]]);
    }
    if (linea.length < 3) return null;
    trazo(linea, '#2a1c18', 25); trazo(linea, color, 20);
    return linea;
  };
  const manos = [
    brazo([[-28, -150], [-100, -134], [-52, -86], [16, -106]], 1),
    brazo([[28, -150], [102, -154], [60, -110], [-14, -126]], 1),
  ];
  manos.forEach((linea, i) => {
    if (!linea) return;
    const [x, y] = linea.at(-1), [ax, ay] = linea.at(-3);
    g.save(); g.translate(x, y); g.rotate(Math.atan2(y - ay, x - ax)); g.scale(1.35, 1.35); g.globalAlpha = tramo(k, .35, .7);
    const dedos = [[-7, 15], [-2.3, 18], [2.4, 17], [7, 13]];
    for (const [dy, l] of dedos) trazo([[5, dy], [5 + l, dy * 1.12]], '#2a1c18', 7.5);
    trazo([[0, -6], [8, -13]], '#2a1c18', 8);
    forma(ovalo(2, 0, 10, 10, 10), '#9DBFAF', { id: 130 + i, grosor: 2, tiembla: .5 });
    for (const [dy, l] of dedos) trazo([[5, dy], [5 + l, dy * 1.12]], '#9DBFAF', 4.2);
    trazo([[0, -6], [8, -13]], '#9DBFAF', 4.5);
    trazo([[-7, -9], [-7, 9]], '#6f9686', 4);
    g.restore();
  });
}

/* ---------- guante en primera persona (dorso), con dedos articulados ----------
   dedos: flexión 0..1 de [meñique, anular, medio, índice, pulgar]; lado: 1 izquierda, -1 derecha */
export function guante(lado, dedos, abre) {
  g.save(); g.scale(lado, 1);
  const bases = [[-62, -34, -.34, 100], [-28, -52, -.12, 128], [10, -56, .06, 140], [46, -44, .24, 122]];
  const cadenas = bases.map(([x, y, a, largo], i) => {
    let ang = a * (1 + abre * .9), px = x, py = y;
    const pts = [[px, py]];
    for (const [parte, curva_] of [[.42, .35], [.33, .7], [.25, .6]]) {
      const f = dedos[i];
      ang += f * curva_ * .5;
      const l = largo * parte * (1 - f * curva_ * .55); // escorzo al doblar
      px += Math.sin(ang) * l; py -= Math.cos(ang) * l;
      pts.push([px, py]);
    }
    return { pts, ancho: [34, 38, 39, 38][i] };
  });
  const f = dedos[4], a = 1.05 + abre * .3 - f * .55;
  const pulgar = [[48, 28], [48 + Math.sin(a) * 52, 28 - Math.cos(a) * 52]];
  pulgar.push([pulgar[1][0] + Math.sin(a - .35 - f * .7) * 42, pulgar[1][1] - Math.cos(a - .35 - f * .7) * 42]);
  cadenas.push({ pts: pulgar, ancho: 44 });
  const palma = [[-78, -40], [-30, -62], [28, -62], [68, -34], [74, 30], [46, 88], [30, 118], [-44, 118], [-62, 76], [-82, 14]];
  const dibujarPalma = (relleno) => { g.beginPath(); palma.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); relleno ? g.fill() : g.stroke(); };
  g.lineJoin = 'round';
  // contorno único: primero todo en negro y grueso, luego el color encima
  g.strokeStyle = '#1a0a0c'; g.lineWidth = 14; dibujarPalma(false);
  const dedo = (c, color, extra) => c.pts.slice(1).forEach((q, k) => trazo([c.pts[k], q], color, c.ancho * [1, .88, .74][k] + extra));
  const musculo = [[20, -4], [64, 2], [86, 40], [56, 96], [14, 70]];
  forma(musculo, '#B3202A', { linea: '#1a0a0c', grosor: 11, tiembla: .5, id: 210 });
  for (const c of cadenas) dedo(c, '#1a0a0c', 11);
  g.fillStyle = '#B3202A'; g.strokeStyle = '#B3202A'; g.lineWidth = 3; dibujarPalma(true); dibujarPalma(false);
  for (const c of cadenas) dedo(c, '#B3202A', 0);
  g.fillStyle = '#B3202A'; g.beginPath(); musculo.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.fill();
  trazo([[22, 0], [34, 44], [28, 84]], '#6d121b', 3);
  g.save(); g.globalAlpha = .4; trazo([[52, 18], [60, 42], [46, 66]], '#f07a80', 13); trazo([[-52, -18], [-20, -34], [20, -36]], '#f07a80', 12); g.restore();
  // separación entre dedos, nudillos, costuras, sombra y brillo (sombreado plano de cómic)
  for (const c of cadenas) {
    const [a0, a1, a2] = c.pts;
    g.save(); g.globalAlpha = .55; trazo(c.pts.map(([x, y]) => [x + c.ancho * .28, y]), '#5d0f17', c.ancho * .3); g.restore();
    g.save(); g.globalAlpha = .5; trazo([[a0[0] - c.ancho * .18, a0[1]], [a1[0] - c.ancho * .18, a1[1]]], '#e8636a', 4); g.restore();
    trazo([[a1[0] - 11, a1[1] + 2], [a1[0], a1[1] - 3], [a1[0] + 11, a1[1] + 2]], '#6d121b', 2.6);
    if (a2) trazo([[a2[0] - 9, a2[1] + 2], [a2[0], a2[1] - 2], [a2[0] + 9, a2[1] + 2]], '#6d121b', 2);
  }
  for (let i = 0; i < 3; i++) {
    const x = -36 + i * 36;
    trazo([[x - 8, -36], [x - 3, 14], [x - 6, 56]], '#6d121b', 3.4);
    g.setLineDash([5, 7]); trazo([[x, -34], [x + 5, 14], [x + 2, 56]], '#e8a0a0', 1.6); g.setLineDash([]);
  }
  g.save(); g.globalAlpha = .5; trazo([[62, -22], [64, 30], [40, 92]], '#5d0f17', 26); g.restore();
  // puño con correa y botón
  forma([[-52, 108], [-6, 122], [38, 108], [46, 164], [-4, 180], [-58, 164]], '#7A141C', { id: 240, grosor: 5, linea: '#1a0a0c' });
  trazo([[-50, 132], [-6, 146], [39, 132]], '#1a0a0c', 17); trazo([[-50, 132], [-6, 146], [39, 132]], '#9b1d26', 11);
  g.fillStyle = '#E0B04A'; g.beginPath(); g.arc(18, 140, 7, 0, 7); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#1a0a0c'; g.stroke();
  // antebrazo con manga blanca
  forma([[-50, 172], [-4, 188], [40, 172], [78, 640], [-84, 640]], '#f3ead9', { id: 250, grosor: 5, tiembla: 1 });
  trazo([[-24, 220], [-40, 420], [-44, 600]], '#cbbd9f', 9); trazo([[18, 240], [30, 430]], '#cbbd9f', 6);
  g.restore();
}
