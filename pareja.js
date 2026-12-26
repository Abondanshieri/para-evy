// La pareja en tres cuartos: miran a la izquierda, hacia la luz (no a la cámara). Él la abraza por detrás.
// Coordenadas propias: pies de ella en (0, 0); ella mide ~188, él ~236. La luz entra por la izquierda.
// Lado izquierdo de la pantalla = lado lejano del cuerpo; lado derecho = lado cercano.
import * as D from './dibujo.js?v=18';

const LINEA = '#2a1c18', LUZ = 'rgba(255,202,138,.8)', SOMBRA = 'rgba(40,16,36,.3)';
const m = D.mezcla;
const P = (a, b, k) => [m(a[0], b[0], k), m(a[1], b[1], k)];

function camino(pts) { // misma curva que forma(), sin temblor: sirve de recorte para luz y sombra
  const g = D.g, medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p = new Path2D();
  p.moveTo(...medio(pts.at(-1), pts[0]));
  pts.forEach((q, i) => p.quadraticCurveTo(...q, ...medio(q, pts[(i + 1) % pts.length])));
  p.closePath();
  return p;
}
function volumen(path, { luz = 2.6, sombra = 7 } = {}) { // filo de atardecer a la izquierda, sombra a la derecha
  const g = D.g;
  g.save(); g.clip(path); g.lineJoin = 'round';
  g.save(); g.translate(-sombra * .7, -sombra * .25); g.strokeStyle = SOMBRA; g.lineWidth = sombra * 1.5; g.stroke(path); g.restore();
  if (luz) { g.save(); g.translate(luz * .8, luz * .2); g.strokeStyle = LUZ; g.lineWidth = luz; g.stroke(path); g.restore(); }
  g.restore();
}
function pieza(pts, color, id, { grosor = 1.5, tiembla = .3, ...v } = {}) {
  D.forma(pts, color, { grosor: 0.01, tiembla: 0, id, linea: 'rgba(0,0,0,0)' });
  volumen(camino(pts), v);
  D.forma(pts, null, { grosor, tiembla, id, linea: LINEA });
}
function capsula(p, a, ra, b, rb) {
  const d = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
  p.moveTo(a[0] + Math.cos(d) * ra, a[1] + Math.sin(d) * ra);
  p.arc(a[0], a[1], ra, d, d + Math.PI);
  p.arc(b[0], b[1], rb, d + Math.PI, d + 2 * Math.PI);
  p.closePath();
}
function miembro(lista, color, { borde = 3, ...v } = {}) { // silueta única de varias piezas, un solo contorno
  const g = D.g, p = new Path2D();
  for (const [a, ra, b, rb] of lista) capsula(p, a, ra, b, rb);
  g.lineWidth = borde; g.lineJoin = 'round'; g.strokeStyle = LINEA; g.stroke(p);
  g.fillStyle = color; g.fill(p);
  if (v.luz === 0 && v.sombra === 0) return;
  g.save(); g.clip(p);
  // luz y sombra por pieza, siguiendo su eje (sin costuras en las uniones)
  for (const [a, ra, b, rb] of lista) {
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (nx + ny * .7 > 0) { nx = -nx; ny = -ny; } // la normal mira a la luz (izquierda / arriba)
    D.trazo([[a[0] - nx * ra * .75, a[1] - ny * ra * .75], [b[0] - nx * rb * .75, b[1] - ny * rb * .75]], SOMBRA, (ra + rb) * .45);
    D.trazo([[a[0] + nx * (ra - 1), a[1] + ny * (ra - 1)], [b[0] + nx * (rb - 1), b[1] + ny * (rb - 1)]], 'rgba(255,202,138,.55)', 1.6);
  }
  g.restore();
}
const degradado = (x0, x1, a, b) => { const d = D.g.createLinearGradient(x0, 0, x1, 0); d.addColorStop(0, a); d.addColorStop(1, b); return d; };
const raya = (pts, color, ancho) => D.trazo(pts, color, ancho);
function punto(x, y, r, color) { const g = D.g; g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }

/* mano con dedos: muñeca en `w`, apunta según `ang`, `curva` dobla los dedos; lado = dónde va el pulgar */
function mano(w, ang, color, { t = 1, curva = .5, lado = -1, abre = .08 } = {}) {
  const g = D.g;
  g.save(); g.translate(...w); g.rotate(ang); g.scale(t, t * lado);
  const piezas = [[[0, 0], 4.6, [7, 0], 5.6]], surcos = [];
  [[-4.2, 8.2], [-1.4, 10], [1.5, 9.6], [4.2, 7.6]].forEach(([y, largo], i) => {
    const a0 = (i - 1.5) * abre, base = [8, y];
    const medio = [8 + Math.cos(a0) * largo * .6, y + Math.sin(a0) * largo * .6];
    const fin = [medio[0] + Math.cos(a0 + curva) * largo * .5, medio[1] + Math.sin(a0 + curva) * largo * .5];
    piezas.push([base, 1.9, medio, 1.7], [medio, 1.7, fin, 1.45]);
    if (i) surcos.push([[9, y - 1.4], [medio[0], medio[1] - 1.5], [fin[0] - .5, fin[1] - 1.2]]);
  });
  piezas.push([[2, 4], 2.8, [7, 8], 2.2], [[7, 8], 2.2, [11.5, 8.6], 1.7]); // pulgar
  miembro(piezas, color, { borde: 2.1, luz: 0, sombra: 0 });
  for (const s of surcos) raya(s, 'rgba(30,20,18,.55)', .65);
  raya([[1, -3.4], [8, -4.6]], 'rgba(255,225,180,.55)', 1.2);
  raya([[-.5, -3.6], [-.8, 3.6]], 'rgba(30,20,18,.45)', 1.1); // borde del guante
  g.restore();
}

/* ---------- él ---------- */
const JADE = '#9dbdad', ROJO = '#b0222b';
function cuerpoEl(v, respira) {
  const g = D.g;
  // piernas: la lejana (izquierda) un poco más atrás
  for (const [cadera, rodilla, tobillo, color, id] of [
    [[22, -112], [15, -62], [12, -15], '#2e3c55', 101],
    [[38, -110], [41, -59], [42, -12], '#3c4e6c', 103]]) {
    miembro([[cadera, 11.5, rodilla, 8.2], [rodilla, 8.2, tobillo, 6]], color);
    raya([[rodilla[0] - 6, rodilla[1] - 2], [rodilla[0], rodilla[1] + 1], [rodilla[0] + 5, rodilla[1] - 4]], 'rgba(20,24,40,.5)', 1.1);
    raya([[tobillo[0] - 5, tobillo[1] - 5], [tobillo[0] + 1, tobillo[1] - 2], [tobillo[0] + 6, tobillo[1] - 6]], 'rgba(20,24,40,.5)', 1.1);
    const [x, y] = tobillo;
    pieza([[x - 5, y - 2], [x + 6, y - 3], [x + 9, y + 5], [x + 8, y + 11], [x - 8, y + 13], [x - 18, y + 11], [x - 18, y + 6], [x - 10, y + 3]], '#ece3d2', id + 20, { sombra: 4 });
    raya([[x - 17, y + 9], [x - 7, y + 10], [x + 8, y + 8]], '#9a9083', 1.5);
    for (const i of [0, 1]) raya([[x - 7 + i * 3, y + 2 + i * -1.6], [x - 3 + i * 3, y + 4.5 + i * -1.6]], '#8a8175', .9);
  }
  // suéter
  pieza([[10, -188], [23, -193], [40, -190], [56, -181], [62, -166], [56, -142], [51, -124], [53, -106], [36, -102], [13, -105], [12, -126], [4, -148], [-6, -166], [-4, -180]],
    degradado(-6, 62, '#8aa1ac', '#4e6370'), 105, { sombra: 12, grosor: 1.7 });
  raya([[14, -112], [32, -108], [52, -113]], '#43555f', 3.2); // pretina
  for (let x = 17; x < 52; x += 4.5) raya([[x, -110], [x + .5, -105]], 'rgba(150,172,184,.55)', .8);
  raya([[46, -172], [50, -150], [45, -128]], 'rgba(36,48,58,.45)', 1.4);
  raya([[20, -128], [32, -120], [48, -124]], 'rgba(36,48,58,.4)', 1.2);
  // cuello y cabeza, inclinada hacia ella
  miembro([[[23, -200], 6.6, [26, -191], 7.2]], '#c99069', { borde: 2.6, sombra: 1, luz: 1 });
  pieza([[17, -191], [22, -186], [28, -185.5], [34, -189], [36, -184], [29, -179.5], [21, -180], [15, -186]], '#6b8290', 107, { sombra: 4, luz: 1.2 });
  g.save(); g.translate(20, -210 + respira * .4); g.rotate(-.17);
  pieza([[-13, -12], [-15, -5], [-15.5, -2], [-19, 5], [-15, 7], [-15.5, 11], [-14, 17], [-9, 21], [-2, 19], [9, 12], [15, 3], [16, -10], [8, -19], [-4, -20]],
    degradado(-18, 16, '#eab690', '#bd845e'), 111, { sombra: 6, luz: 1.8, grosor: 1.4, tiembla: .2 });
  pieza([[-15, -9], [-16, -17], [-9, -24], [3, -27], [15, -23], [21, -14], [21, -2], [16, 9], [11, 11], [10, 3], [8, -5], [4, -4], [3, 3], [1, -7], [-4, -13], [-10, -10]],
    degradado(-16, 21, '#6a4b39', '#2b1d17'), 117, { sombra: 6, tiembla: .5 });
  raya([[-11, -18], [0, -23], [13, -19]], 'rgba(196,146,104,.6)', 1.3);
  raya([[-3, -17], [9, -14], [15, -4]], 'rgba(160,116,84,.5)', 1.1);
  g.save(); g.translate(7, 1); g.rotate(-.15);
  pieza(D.ovalo(0, 0, 3.6, 5.6, 10), '#d29b75', 113, { sombra: 2, luz: 0, grosor: 1.2, tiembla: .15 });
  raya([[1, -2.5], [-1, 0], [.5, 2.5]], '#8d5a40', .9);
  g.restore(); g.restore();
}
function brazoEl(hombro, codo, muneca, lejano) {
  const c = lejano ? '#5c727f' : '#77909c';
  miembro([[hombro, lejano ? 9 : 7.4, codo, lejano ? 7 : 8.6], [codo, lejano ? 7 : 9, muneca, lejano ? 5 : 6.2]], c, { borde: 3.2 });
  const puno = P(codo, muneca, .84);
  miembro([[puno, lejano ? 5.6 : 6.8, muneca, lejano ? 5.2 : 6.4]], '#465a66', { borde: 1.6, sombra: 1, luz: 1 });
  for (const k of [-.1, .08]) { // pliegues en el codo
    const a = P(codo, hombro, .12 + k), b = P(codo, muneca, .12 - k);
    raya([a, [codo[0] - 1, codo[1] - 1], b], 'rgba(36,48,58,.4)', 1);
  }
}

/* ---------- ella ---------- */
function cuerpoElla(v, respira) {
  // pelo largo, detrás de la espalda
  pieza([[-13, -172], [-4, -183], [10, -181], [18, -169], [19, -152], [24 + v * .3, -132], [31 + v, -108], [23 + v * .8, -112], [22 + v, -98], [12 + v * .5, -112], [2, -128], [-12, -142], [-17, -158]], '#2b1c19', 61, { sombra: 8, tiembla: .6 });
  raya([[10, -160], [16 + v * .3, -138], [23 + v * .8, -114]], '#4d342c', 1.4);
  // piernas y botines
  for (const [dx, dy, id] of [[8, -4, 11], [-8, 0, 23]]) {
    miembro([[[dx + 1, -44], 4.6, [dx, -14 + dy], 3.6]], '#d9a37d', { borde: 2.4, sombra: 1, luz: 1 });
    pieza([[dx - 4.5, -21 + dy], [dx + 4.5, -21 + dy], [dx + 4.5, -10 + dy], [dx + 6.5, -2 + dy], [dx + 5, 3 + dy], [dx - 2, 3 + dy], [dx - 11, 4 + dy], [dx - 14, 1 + dy], [dx - 11, -4 + dy], [dx - 5, -8 + dy]], '#43302b', id, { sombra: 4, luz: 1.8 });
    raya([[dx - 4, -17 + dy], [dx, -16 + dy], [dx + 4, -17 + dy]], '#c9932f', 1);
    raya([[dx - 13, 2 + dy], [dx - 2, 3 + dy]], '#1d1412', 1.4);
  }
  // falda larga asimétrica: corta delante-izquierda, larga atrás, con vuelo
  const falda = [[-12, -104], [0, -102], [14, -104], [20, -84], [25 + v * .4, -58], [33 + v, -34], [40 + v, -13], [32 + v, -15], [24 + v, -12], [13 + v * .8, -22], [2 + v * .6, -24], [-9 + v * .4, -34], [-19 + v * .3, -38], [-28 + v * .3, -38], [-22, -60], [-18, -84]];
  pieza(falda, degradado(-28, 40, '#94304d', '#571a2e'), 31, { sombra: 10, tiembla: .45, grosor: 1.7 });
  pieza([[2, -100], [11, -101], [18, -74], [24 + v * .7, -44], [31 + v, -17], [20 + v, -17], [12 + v * .6, -36], [6, -68]], '#99394f', 33, { sombra: 5, luz: 1.4, grosor: 1.1 });
  for (const [a, b, c] of [[-10, -17, -20], [-3, -6, -8], [10, 16, 21]])
    raya([[a, -96], [b + v * .2, -68], [c + v * .5, -38]], 'rgba(58,12,30,.55)', 1.4);
  raya([[-27 + v * .3, -42], [-17 + v * .3, -41], [-8 + v * .4, -37], [3 + v * .6, -28], [13 + v * .8, -26], [24 + v, -17], [38 + v, -18]], '#d9a94f', 1.6);
  for (let i = 0; i < 22; i++) punto(-17 + D.ruido(i * 3) * 33 + v * .4, -76 + D.ruido(i * 5) * 40, .85, 'rgba(240,214,160,.7)');
  // cuello, blusa marfil, blazer corto petróleo
  miembro([[[-2, -153], 4.6, [0, -141], 5.4]], '#d9a37d', { borde: 2.2, sombra: 1, luz: 1 });
  pieza([[-9, -143], [-1, -139], [8, -144], [15, -138], [14, -122], [11, -112], [14, -101], [-12, -101], [-10, -112], [-15, -126], [-16, -137]], '#f4ecdc', 71, { sombra: 6, luz: 1.6 });
  for (const x of [-5, 3]) raya([[x, -108], [x - 1, -102]], 'rgba(150,126,100,.5)', .9);
  pieza([[-9, -143], [-17, -139], [-19, -128], [-16, -112], [-11, -110], [-9, -122], [-6, -132]], '#2f4650', 75, { sombra: 4 });
  pieza([[7, -144], [18, -140], [23, -132], [19, -118], [18, -108], [6, -109], [2, -117], [2, -128]], degradado(2, 23, '#3b5864', '#233740'), 76, { sombra: 6, luz: 1.4 });
  pieza([[7, -144], [10, -134], [6, -128], [8, -126], [1, -118], [2, -130]], '#4a6976', 79, { sombra: 2, luz: 1, grosor: 1 });
  pieza([[-9, -143], [-8, -134], [-10, -130], [-7, -123], [-9, -124], [-12, -134]], '#4a6976', 81, { sombra: 1, luz: 1, grosor: 1 });
  raya([[-7, -141], [-3, -131], [-1, -129]], '#b08b45', 1); raya([[5, -141], [1, -132], [-1, -129]], '#b08b45', 1);
  punto(-1, -128, 2, '#8fb8a6');
  // cinturón fino y su caída
  raya([[-12, -101], [0, -99], [14, -102]], LINEA, 4.6); raya([[-12, -101], [0, -99], [14, -102]], '#c9932f', 2.8);
  punto(-4, -100, 2.6, '#8a6420'); punto(-4, -100, 1.2, '#e2bd6a');
  raya([[-4, -99], [-7 + v * .2, -86], [-5 + v * .4, -76]], '#c9932f', 1.4); punto(-5 + v * .4, -75, 2, '#c9932f');
}
function brazoElla(hombro, codo, muneca, lejano) {
  miembro([[hombro, lejano ? 5.6 : 6.6, codo, lejano ? 4.6 : 5.4], [codo, lejano ? 4.6 : 5.4, muneca, 3.6]], lejano ? '#2a414b' : '#36525e', { borde: 2.6 });
  miembro([[P(codo, muneca, .83), 4, muneca, 3.7]], '#f4ecdc', { borde: 1.4, sombra: 0, luz: 0 });
}
function cabezaElla(v, respira) {
  const g = D.g;
  g.save(); g.translate(-4, -164 + respira * .35); g.rotate(-.04);
  // rostro de tres cuartos, hacia la izquierda, sin facciones
  pieza([[-11, -10], [-13.5, -3], [-13, 0], [-15.5, 4], [-13, 6], [-13, 10], [-10, 15], [-4, 17], [4, 13], [11, 6], [13, -6], [8, -14], [-4, -16]],
    degradado(-15, 13, '#edbb94', '#c98d68'), 67, { sombra: 5, luz: 1.6, grosor: 1.3, tiembla: .2 });
  // casquete con flequillo de lado
  pieza([[-13, -5], [-15, -13], [-8, -20], [3, -22], [13, -18], [18, -8], [17, 6], [12, 14], [8, 8], [8, -1], [5, -6], [1, -10], [-6, -8], [-9, -7]],
    degradado(-15, 18, '#46302a', '#22161a'), 73, { sombra: 6, tiembla: .4 });
  raya([[-8, -15], [2, -18], [12, -12]], 'rgba(170,112,80,.65)', 1.3);
  raya([[0, -19], [-4, -13], [-9, -10]], '#1a100f', .9);
  // lentes dorado mate (sin brillos)
  const ORO = '#9a8148';
  for (const [x, y, rx, ry, id] of [[-11.2, .6, 3, 4.3, 80], [-1.6, .4, 5.2, 4.6, 81]])
    D.forma(D.ovalo(x, y, rx, ry, 12), 'rgba(190,200,190,.14)', { linea: ORO, grosor: 1.5, tiembla: .12, id });
  raya([[-8.3, -.6], [-7.4, -1.8], [-6.6, -.6]], ORO, 1.3);
  raya([[3.6, -.6], [7, -1.4], [9.5, .5]], ORO, 1.3);
  // oreja con arete de aro
  pieza(D.ovalo(9.5, 2.5, 2.7, 4.2, 10), '#d9a37d', 84, { sombra: 1.5, luz: 0, grosor: 1, tiembla: .1 });
  D.forma(D.ovalo(9 + v * .06, 10, 2.6, 3.8, 10), null, { linea: '#c9932f', grosor: 1.3, tiembla: .1, id: 85 });
  // mechón suelto junto a la mejilla
  raya([[7, -8], [6, 1], [5, 10], [7 + v * .2, 17]], '#2b1c19', 1.9);
  g.restore();
}
function trenza(v, respira) { // cae desde la nuca sobre el hombro cercano
  const g = D.g, dy = respira * .35;
  const eje = [[9, -158 + dy], [13.5, -152 + dy], [15.5, -146], [15.5 + v * .1, -140], [14 + v * .15, -134]];
  eje.forEach(([x, y], i) => {
    g.save(); g.translate(x, y); g.rotate((i % 2 ? .45 : -.45));
    pieza(D.ovalo(0, 0, 4.4 - i * .35, 5.6 - i * .2, 9), '#3a2521', 90 + i, { sombra: 2.5, luz: 1.2, grosor: 1.1, tiembla: .2 });
    g.restore();
  });
  const [x, y] = eje.at(-1);
  raya([[x - 2.5, y + 4.5], [x + 2.5, y + 4.5]], '#c9932f', 2.2);
  raya([[x, y + 5], [x - 2 + v * .1, y + 9]], '#2b1c19', 2.6); raya([[x, y + 5], [x + 2 + v * .2, y + 8.5]], '#2b1c19', 1.8);
}

const hoja = document.createElement('canvas'); // él se pinta aparte para aparecer sin costuras
function conAlfa(alfa, f) {
  if (alfa <= 0) return;
  if (alfa >= 1) return f();
  const g = D.g, c = g.canvas;
  if (hoja.width !== c.width || hoja.height !== c.height) { hoja.width = c.width; hoja.height = c.height; }
  const h = hoja.getContext('2d');
  h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, hoja.width, hoja.height); h.setTransform(g.getTransform());
  D.usar(h); f(); D.usar(g);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha *= alfa; g.drawImage(hoja, 0, 0); g.restore();
}

export function pareja(x, y, s, k, t) { // pies de ella en (x, y); k = 0..1 la chalina se vuelve abrazo
  const v = (.6 + .4 * Math.sin(t * 1.9)) * 7, respira = Math.sin(t * 1.5) * 1.2;
  const el = D.tramo(k, 0, .55), abraza = D.suave(D.tramo(k, .15, .9)), toca = D.suave(D.tramo(k, .65, 1));
  const g = D.g;
  g.save(); g.translate(x, y); g.scale(s, s);

  // brazos de él: de colgar a rodearla
  const hl = [0, -175], cl = P([-10, -140], [-32, -145], abraza), ml = P([-14, -106], [-28, -133], abraza);
  const hc = [46, -171], cc = P([58, -136], [55, -126], abraza), mc = P([60, -106], [1, -111], abraza);

  // su mano lejana va detrás de ella mientras baja el brazo; solo al abrazar pasa a sujetarle el brazo
  const manoLejana = () => mano(ml, m(1.5, .3, abraza), '#8cad9d', { t: .92, curva: .8, lado: 1, abre: .1 });
  conAlfa(el, () => { brazoEl(hl, cl, ml, true); manoLejana(); cuerpoEl(v, respira); });
  cuerpoElla(v, respira);

  // brazo lejano de ella
  const hle = [-13, -137], cle = P([-20, -114], [-22, -113], toca), mle = P([-21, -92], [-14, -118], toca);
  brazoElla(hle, cle, mle, true);
  // su mano jade asoma abrazándole el brazo de atrás
  conAlfa(el * D.tramo(abraza, .75, .95), manoLejana);
  // brazo cercano de él, por delante
  conAlfa(el, () => {
    brazoEl(hc, cc, mc, false);
    mano(mc, m(1.6, Math.PI + .06, abraza), JADE, { t: 1.12, curva: m(.6, .35, abraza), lado: m(1, -1, abraza) < 0 ? -1 : 1 });
  });
  // sus manos rojas sobre el brazo de él
  const dirL = Math.atan2(mle[1] - cle[1], mle[0] - cle[0]);
  mano(mle, m(dirL, -.05, toca), '#921b25', { t: .72, curva: m(.45, .8, toca), lado: 1 });
  const hce = [15, -137], cce = P([23, -113], [29, -116], toca), mce = P([24, -90], [19, -119], toca);
  brazoElla(hce, cce, mce, false);
  const dirC = Math.atan2(mce[1] - cce[1], mce[0] - cce[0]);
  mano(mce, m(dirC, Math.PI - .12, toca), ROJO, { t: .82, curva: m(.45, -.75, toca), lado: -1 });
  trenza(v, respira);
  cabezaElla(v, respira);
  g.restore();
}
