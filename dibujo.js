// Trazo dibujado y personajes. Todo se pinta sobre el contexto `g`.
export let g = null;
export const usar = ctx => { g = ctx; };
export let pulso = 0;
export const latir = t => { pulso = Math.floor(t * 8); }; // el trazo "hierve" 8 veces por segundo

export const clamp = x => Math.min(1, Math.max(0, x));
export const tramo = (t, a, b) => clamp((t - a) / (b - a));
export const suave = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
export const mezcla = (a, b, k) => a + (b - a) * k;
export const ruido = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// Capa guardada: solo se vuelve a pintar cuando cambia su clave (lo que está quieto no se repinta en cada cuadro).
export function capa(w, h) {
  const lienzo = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = lienzo.getContext('2d');
  let clave;
  return (nueva, pintar) => {
    if (nueva !== clave) { clave = nueva; c.clearRect(0, 0, w, h); c.save(); pintar(c); c.restore(); }
    return lienzo;
  };
}

// Curva continua (Catmull-Rom) por claves [t, v1, v2, ...]: sin frenazos en cada clave.
export function curva(t, claves) {
  let i = 0;
  while (i < claves.length - 2 && t > claves[i + 1][0]) i++;
  const k0 = claves[Math.max(0, i - 1)], k1 = claves[i], k2 = claves[i + 1], k3 = claves[Math.min(claves.length - 1, i + 2)];
  const h = k2[0] - k1[0], u = clamp((t - k1[0]) / h), u2 = u * u, u3 = u2 * u;
  return k1.slice(1).map((p1, j) => {
    const p2 = k2[j + 1];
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
const punto = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

/* ---------- ella: bohemia-gitana actual con un toque formal (blazer corto) ----------
   pies en (x, y); manos en coordenadas propias; partes: 'todo' | 'cuerpo' | 'brazos' */
export function chica(x, y, s, { paso = 0, anda = 0, manoIzq = [-40, -68], manoDer = [40, -68], mira = 1, ladeo = 0, cabeza = 0, viento = 0, partes = 'todo' } = {}) {
  g.save(); g.translate(x, y); g.scale(s, s); g.rotate(ladeo);
  const p = Math.sin(paso) * 12 * anda, vuelo = Math.sin(paso) * 7 * anda + viento * 9;
  const brazos = () => {
    for (const [mano, l, id] of [[manoIzq, -1, 40], [manoDer, 1, 44]]) {
      const hombro = [l * 20, -116], codo = [(hombro[0] + mano[0]) / 2 + l * 10, (hombro[1] + mano[1]) / 2 + 4];
      tubo([hombro, codo], '#2f3d46', 12);                                   // manga del blazer
      const puno = [mezcla(codo[0], mano[0], .82), mezcla(codo[1], mano[1], .82)];
      tubo([codo, puno], '#2f3d46', 10);
      trazo([puno, [mezcla(codo[0], mano[0], .93), mezcla(codo[1], mano[1], .93)]], '#f4ecdc', 11); // puño de la blusa
      forma(ovalo(mano[0], mano[1] + 3, 6.5, 9, 9), '#B3202A', { id: id + 6, grosor: 2, tiembla: .6 });
      trazo([[mano[0] - l * 4, mano[1]], [mano[0] - l * 9, mano[1] + 5]], '#B3202A', 4);
    }
  };
  if (partes === 'brazos') { brazos(); g.restore(); return; }
  // pelo largo suelto (detrás)
  g.save(); g.translate(0, -140); g.rotate(cabeza); g.translate(0, 140);
  forma([[-24, -182], [0, -190], [26, -182], [36, -158], [33 + vuelo * .6, -126], [42 + vuelo, -100], [20 + vuelo * .6, -106], [12, -128], [-14, -128], [-24 + vuelo * .5, -100], [-40 + vuelo, -108], [-33 + vuelo * .6, -134], [-35, -162]], '#2B1D1A', { id: 61, tiembla: 2 });
  g.restore();
  // botines
  for (const [l, id] of [[-1, 11], [1, 23]]) {
    const px = l * 11 + l * p * .4 - p * .6 * l;
    tubo([[l * 8, -34], [px, -10]], '#e3b08a', 8);
    forma([[px - 6, -18], [px + 6, -18], [px + 7, -5], [px + 14, -3], [px + 13, 2], [px - 7, 2]], '#3b2a26', { id, grosor: 2, tiembla: .5 });
  }
  // falda larga asimétrica con vuelo y abertura
  forma([[-17, -88], [17, -88], [28 + vuelo * .4, -52], [38 + vuelo, -14], [20 + vuelo, -18], [4 + vuelo * .8, -28], [-14 + vuelo * .7, -34], [-33 + vuelo * .8, -38], [-27 + vuelo * .3, -62]], '#7a2740', { id: 31, tiembla: 1 });
  forma([[-6, -84], [12, -84], [24 + vuelo * .7, -44], [30 + vuelo, -18], [20 + vuelo, -19], [8 + vuelo * .6, -46]], '#94354a', { id: 33, grosor: 1.6, tiembla: .8 });
  trazo([[-32 + vuelo * .8, -42], [-12 + vuelo * .7, -39], [6 + vuelo * .8, -32], [21 + vuelo, -23], [36 + vuelo, -19]], '#e2b45c', 2);
  for (let i = 0; i < 16; i++) punto(-18 + ruido(i * 3) * 34 + vuelo * .5, -76 + ruido(i * 5) * 38, 1.3, 'rgba(240,214,160,.75)');
  // blusa marfil, blazer corto entallado y cinturón fino
  forma([[-16, -124], [16, -124], [13, -100], [17, -86], [-17, -86], [-13, -100]], '#f4ecdc', { id: 71, tiembla: .7 });
  for (const l of [-1, 1]) {
    forma([[l * 7, -125], [l * 22, -119], [l * 20, -100], [l * 17, -92], [l * 7, -90], [l * 4, -106]], '#2f3d46', { id: 75 + l, tiembla: .7 });
    forma([[l * 7, -125], [l * 14, -116], [l * 9, -112], [l * 4, -105]], '#3f515b', { id: 79 + l, grosor: 1.4, tiembla: .3 }); // solapa
  }
  trazo([[-17, -89], [0, -87], [17, -89]], '#c9932f', 4);
  trazo([[6, -87], [10 + vuelo * .3, -72], [9 + vuelo * .5, -64]], '#c9932f', 2);
  punto(9 + vuelo * .5, -62, 3, '#c9932f');
  trazo([[-7, -124], [0, -112], [7, -124]], '#c9932f', 1.4);
  trazo([[-9, -123], [0, -103], [9, -123]], '#c9932f', 1); punto(0, -101, 2.4, '#8fb8a6');
  if (partes === 'todo') brazos();
  // cabeza
  g.save(); g.translate(0, -126); g.rotate(cabeza); g.translate(0, 126);
  tubo([[0, -127], [0, -120]], '#e3b08a', 9);
  forma(ovalo(mira * 3, -148, 23, 25), '#e3b08a', { id: 67, tiembla: .9 });
  forma([[-27, -156], [-18, -180], [2, -188], [22, -180], [28, -158], [20, -166], [mira * 10, -172], [mira * 2, -164], [-12, -162], [-22, -148]], '#2B1D1A', { id: 73, tiembla: 1.2 });
  const tz = -mira * 25; // trenza suelta a un lado
  for (let i = 0; i < 5; i++) forma(ovalo(tz + Math.sin(i * 1.6) * 2 + vuelo * i * .08, -146 + i * 10, 5 - i * .4, 6.5, 8), '#3a2723', { id: 90 + i, grosor: 1.6, tiembla: .5 });
  punto(tz + vuelo * .4, -96, 3, '#c9932f');
  for (const l of [-1, 1]) {
    forma(ovalo(mira * 3 + l * 23, -138, 4, 5.5, 9), null, { linea: '#c9932f', grosor: 1.8, tiembla: .3, id: 85 + l });
    forma(ovalo(mira * 6 + l * 10.5, -148, 8.5, 8, 12), null, { linea: '#A8863C', grosor: 2.8, tiembla: .4, id: 80 + l });
  }
  trazo([[mira * 6 - 3, -149], [mira * 6, -151], [mira * 6 + 3, -149]], '#A8863C', 2.4);
  g.restore();
  g.restore();
}

/* ---------- guante en primera persona ----------
   dedos: flexión 0..1 de [meñique, anular, medio, índice, pulgar]; lado 1 izquierda, -1 derecha;
   vuelta 0 = dorso, 1 = palma (gira solo la mano, no el brazo) */
function capsula(p, a, ra, b, rb) { // falange que se afina
  const d = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
  p.moveTo(a[0] + Math.cos(d) * ra, a[1] + Math.sin(d) * ra);
  p.arc(a[0], a[1], ra, d, d + Math.PI);
  p.arc(b[0], b[1], rb, d + Math.PI, d + 2 * Math.PI);
  p.closePath();
}
export function guante(lado, dedos, abre, vuelta = 0) {
  g.save(); g.scale(lado, 1);
  // antebrazo: manga del blazer y puño de la blusa (no giran)
  const manga = new Path2D(); capsula(manga, [-4, 190], 46, [-30, 700], 78);
  g.lineWidth = 9; g.strokeStyle = '#120c0c'; g.stroke(manga); g.fillStyle = '#2f3d46'; g.fill(manga);
  trazo([[-22, 250], [-38, 430], [-46, 640]], '#45565f', 14);
  trazo([[24, 280], [22, 420]], '#202b32', 9);
  forma([[-52, 150], [46, 150], [56, 214], [20, 202], [-6, 220], [-30, 204], [-60, 214]], '#f4ecdc', { id: 250, grosor: 4, linea: '#120c0c', tiembla: 1 });
  const c = Math.cos(vuelta * Math.PI), dorso = c >= 0;
  g.save(); g.scale(Math.sign(c || 1) * Math.max(.22, Math.abs(c)), 1);
  const mano = new Path2D(), cadenas = [];
  [[-47, -22, -.3, 104], [-20, -36, -.1, 132], [10, -38, .05, 146], [39, -28, .22, 128]].forEach(([x, y, a0, largo], i) => {
    let a = a0 * (1 + abre), px = x, py = y;
    const pts = [[px, py]], radios = [16.5, 14.5, 12.5, 10.5];
    for (const [parte, giro] of [[.43, .3], [.32, .75], [.25, .6]]) {
      const f = dedos[i];
      a += f * giro * .42;
      const l = largo * parte * (1 - f * giro * .6); // escorzo al doblar
      px += Math.sin(a) * l; py -= Math.cos(a) * l;
      pts.push([px, py]);
    }
    for (let j = 0; j < 3; j++) capsula(mano, pts[j], radios[j], pts[j + 1], radios[j + 1]);
    cadenas.push(pts);
  });
  const f = dedos[4], a = 1.0 + abre * .35 - f * .55, p0 = [30, 62];
  const p1 = [p0[0] + Math.sin(a) * 56, p0[1] - Math.cos(a) * 56], a2 = a - .4 - f * .7;
  const p2 = [p1[0] + Math.sin(a2) * 46, p1[1] - Math.cos(a2) * 46];
  capsula(mano, p0, 28, p1, 16); capsula(mano, p1, 16, p2, 11);
  cadenas.push([p0, p1, p2]);
  const palma = new Path2D();
  palma.moveTo(-60, -18); palma.bezierCurveTo(-52, -52, 36, -58, 52, -26); palma.bezierCurveTo(62, 8, 60, 40, 44, 92);
  palma.bezierCurveTo(38, 116, 40, 140, 42, 168); palma.lineTo(-48, 168); palma.bezierCurveTo(-44, 130, -46, 108, -54, 84); palma.bezierCurveTo(-68, 46, -66, 8, -60, -18);
  g.strokeStyle = '#120c0c'; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke(mano); g.stroke(palma);
  const luz = g.createLinearGradient(-80, -150, 90, 150);
  luz.addColorStop(0, dorso ? '#e0454a' : '#ea6a66'); luz.addColorStop(.45, dorso ? '#B3202A' : '#c43a42'); luz.addColorStop(1, '#6e101a');
  g.fillStyle = luz; g.fill(palma); g.fill(mano);
  g.globalAlpha = .55;
  for (const pts of cadenas.slice(0, 4)) {
    trazo(pts.slice(0, 4).map(([x, y]) => [x - 6, y + 2]), '#f08a86', 4);            // brillo
    trazo(pts.slice(0, 3).map(([x, y]) => [x + 9, y + 3]), '#5a0b14', 5);            // sombra
    for (const k of [1, 2]) trazo([[pts[k][0] - 8, pts[k][1] + 2], [pts[k][0], pts[k][1] - 2], [pts[k][0] + 8, pts[k][1] + 2]], '#4d0810', 2.4);
  }
  g.globalAlpha = 1;
  if (dorso) for (let i = 0; i < 3; i++) trazo([[-22 + i * 22, -18], [-16 + i * 18, 34], [-14 + i * 14, 78]], '#6d121b', 3);
  else {
    g.globalAlpha = .7;
    trazo([[-50, 14], [-14, -2], [40, -8]], '#5a0b14', 3); trazo([[-46, 42], [-6, 30], [30, 20]], '#5a0b14', 2.6);
    trazo([[34, 14], [4, 56], [2, 108]], '#5a0b14', 3);
    g.globalAlpha = 1;
  }
  trazo([[30, 20], [46, 46], [40, 84]], '#6d121b', 3);
  g.restore();
  // correa de la muñeca con hebilla
  trazo([[-46, 134], [-4, 148], [40, 134]], '#120c0c', 20); trazo([[-46, 134], [-4, 148], [40, 134]], '#8d1a24', 13);
  forma(ovalo(14, 144, 8, 8, 10), '#d9a93f', { id: 260, grosor: 2.5, tiembla: .4 });
  g.restore();
}
