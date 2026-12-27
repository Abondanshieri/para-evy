// Corto "Para Evy": dibujo 2D sobre pintura acrílica, con apoyo 3D (bufanda y guitarra).
// Todo es función de t (segundos). ?t=12 muestra un fotograma.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as D from './dibujo.js?v=20';
import { ola } from './ola.js?v=20';
import { pareja } from './pareja.js?v=20';
import { guitarraFinal } from './guitarra-final.js?v=20';
import { CANCIONES, tocar, pausar, seguir } from './musica.js?v=20';
import { prepararAudio, sonar, pausarAudio } from './sonido.js?v=20';
const { clamp, tramo, suave, mezcla, ruido, curva, forma, ovalo, trazo, tubo, chica } = D;

const W = 1280, H = 720, FIN = 55;
const lienzo = document.getElementById('pantalla');
const g = lienzo.getContext('2d');
D.usar(g);
function claves(t, lista) { // [[t, a, b, ...]] -> valores interpolados
  let i = 0;
  while (i < lista.length - 2 && t > lista[i + 1][0]) i++;
  const a = lista[i], b = lista[i + 1], k = suave(tramo(t, a[0], b[0]));
  return a.slice(1).map((v, j) => mezcla(v, b[j + 1], k));
}
let pulso = 0;

/* ---------- pintura acrílica ---------- */
function pintura(w, h, franjas, semilla) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  let s = semilla;
  const azar = () => ruido(s++);
  for (const [y0, y1, colores, n, largo, ang] of franjas) {
    x.fillStyle = colores[0];
    x.fillRect(0, h * y0, w, h * (y1 - y0) + 2);
    x.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const px = azar() * w, py = h * (y0 + azar() * (y1 - y0)), a = ang + (azar() - .5) * .6, l = largo * (.4 + azar());
      const gr = 6 + azar() * 20, col = colores[(azar() * colores.length) | 0];
      x.globalAlpha = .45;
      x.strokeStyle = col; x.lineWidth = gr;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l / 2, py + Math.sin(a) * l / 2 - 8, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
      x.globalAlpha = .18; x.strokeStyle = '#fff8ea'; x.lineWidth = 1.5; // empaste
      x.beginPath(); x.moveTo(px, py - gr * .35); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l - gr * .35); x.stroke();
    }
    x.globalAlpha = 1;
  }
  return c;
}
const fondoCalle = pintura(1400, 800, [
  [0, .74, ['#d9b48f', '#e8c9a0', '#c99a83', '#b9b7a4', '#f0d9b5'], 1100, 120, -.5],
  [.74, 1, ['#8d6f5c', '#a3806a', '#6f574c', '#b9967b'], 500, 110, .02]], 3);
const fondoVacio = pintura(1400, 800, [[0, 1, ['#03060a', '#08131a', '#0c1c24', '#050b10', '#101719'], 1200, 140, 1.2]], 41);
const fondoCampo = pintura(2600, 900, [
  [0, .46, ['#b7c6d6', '#d8cbd8', '#f2d3d6', '#f7e3da', '#a9bfd4'], 1300, 150, -.1],
  [.46, 1, ['#6f8a5a', '#87a06a', '#59734b', '#9fb07a', '#c7a3a0'], 1800, 70, -1.4]], 77);

/* ---------- 3D de apoyo: el plano z=0 mide igual que la pantalla en píxeles ---------- */
const render = new THREE.WebGLRenderer({ alpha: true, antialias: true });
render.setSize(W, H, false);
const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(30, W / H, 10, 6000);
camara.position.z = H / 2 / Math.tan(Math.PI / 12);
escena.add(new THREE.HemisphereLight(0xfff3e4, 0x6a5670, 2.2));
const sol = new THREE.DirectionalLight(0xffdcb0, 1.4);
sol.position.set(1, 2, 2);
escena.add(sol);
const rampa = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
rampa.needsUpdate = true;
const a3D = (x, y, z = 0) => new THREE.Vector3(x - W / 2, H / 2 - y, z);

const NU = 120, NV = 5;
const geoB = new THREE.PlaneGeometry(1, 1, NU, NV);
const colB = [];
for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
  const c = new THREE.Color(j === 0 || j === NV ? '#6d1119' : i % 13 < 2 ? '#8c1a22' : '#B3202A');
  colB.push(c.r, c.g, c.b);
}
geoB.setAttribute('color', new THREE.Float32BufferAttribute(colB, 3));
const bufanda = new THREE.Mesh(geoB, new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide, gradientMap: rampa }));
bufanda.frustumCulled = false;
escena.add(bufanda);

const { scene: modelo } = await new GLTFLoader().loadAsync('models/guitarra.glb');
const mallas = [];
modelo.traverse(o => { if (o.isMesh) mallas.push(o); });
for (const o of mallas) {
  o.material = new THREE.MeshToonMaterial({ color: o.material.color, gradientMap: rampa });
  o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 35), new THREE.LineBasicMaterial({ color: 0x2a1c18 })));
}
modelo.position.y = -.5; // centro de la guitarra en el origen
const guitarra = new THREE.Group(), giro = new THREE.Group();
giro.add(modelo); guitarra.add(giro); escena.add(guitarra);

function pintar3D(que) {
  bufanda.visible = que === 'bufanda';
  guitarra.visible = que === 'guitarra';
  render.render(escena, camara);
  g.drawImage(render.domElement, 0, 0, W, H);
}
// bufanda: cinta que pasa por los puntos [x, y, z]
function cinta(puntos, ancho, t, onda = 14) {
  const curva = new THREE.CatmullRomCurve3(puntos.map(p => a3D(...p)));
  const pos = geoB.attributes.position;
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, c = curva.getPoint(u), tg = curva.getTangent(u);
    const n = new THREE.Vector3(-tg.y, tg.x, 0).normalize();
    const vuelta = Math.sin(u * 7 - t * 3.2) * 1.1; // se retuerce en 3D
    const lado = n.clone().multiplyScalar(Math.cos(vuelta)).add(new THREE.Vector3(0, 0, Math.sin(vuelta)));
    c.addScaledVector(n, onda * Math.sin(u * 14 - t * 8));
    for (let j = 0; j <= NV; j++) {
      const q = c.clone().addScaledVector(lado, (j / NV - .5) * ancho);
      pos.setXYZ(j * (NU + 1) + i, q.x, q.y, q.z);
    }
  }
  pos.needsUpdate = true;
  geoB.computeVertexNormals();
  pintar3D('bufanda');
}
const RASGUEOS = [21.6, 22.8, 37, 44];
function dibujarGuitarra(x, y, escala, t, inclina = -1.24) { // (x, y) = base del cuerpo, la parte ancha
  modelo.position.y = 0;
  guitarra.rotation.order = 'XYZ';
  guitarra.position.copy(a3D(x, y));
  guitarra.scale.setScalar(escala);
  guitarra.rotation.set(-1.02, 0, inclina);
  giro.rotation.set(0, 0, 0);
  const golpe = RASGUEOS.reduce((s, q) => s + (t >= q ? Math.exp(-(t - q) * 1.8) : 0), 0);
  for (let i = 1; i <= 6; i++) {
    const c = modelo.getObjectByName('cuerda_' + i);
    c.position.x = (c.userData.x ??= c.position.x) + .008 * golpe * Math.sin(t * 80 + i * 2);
  }
  g.save(); g.translate(x, y); g.rotate(-inclina); g.fillStyle = 'rgba(30,30,18,.2)';
  g.beginPath(); g.ellipse(0, -escala * .1, escala * .24, escala * .12, 0, 0, 7); g.ellipse(0, -escala * .34, escala * .06, escala * .18, 0, 0, 7); g.fill(); g.restore();
  pintar3D('guitarra');
  if (golpe > .05) for (let i = 0; i < 3; i++) // vibración dibujada, sutil
    forma([[x - 70, y - escala * (.16 + i * .07)], [x - 20, y - escala * (.19 + i * .07)], [x + 40, y - escala * (.17 + i * .07)]], null,
      { linea: `rgba(255,248,230,${Math.min(.8, golpe) * .7})`, grosor: 2, tiembla: 5, id: 900 + i, cerrada: false });
}

/* ---------- flores y pasto ---------- */
const flores = Array.from({ length: 360 }, (_, i) => ({ x: ruido(i * 3.1) * 2600 - 660, d: ruido(i * 7.7) ** 1.6, f: ruido(i * 9.3) * 6.28 }))
  .sort((a, b) => a.d - b.d);
const tamano = f => .2 + f.d * 1.15;
// Las corolas se pintan una sola vez en una hoja de recortes (4 variantes del trazo que "hierve").
// En cada cuadro solo se pegan: nada de rehacer su degradado, relleno y dos contornos.
const VARIANTES = 4;
const corolas = (() => {
  const ancho = 1024, hoja = document.createElement('canvas'), sitios = [];
  let x = 0, y = 0, fila = 0;
  for (const [i, f] of flores.entries()) {
    const s = tamano(f), ox = Math.ceil(17 * s) + 2, oy = Math.ceil(31 * s) + 2, w = ox * 2, h = oy + Math.ceil(14 * s) + 2;
    sitios[i] = Array.from({ length: VARIANTES }, () => {
      if (x + w > ancho) { x = 0; y += fila; fila = 0; }
      const r = { x, y, w, h, ox, oy };
      x += w; fila = Math.max(fila, h);
      return r;
    });
  }
  hoja.width = ancho; hoja.height = y + fila;
  const c = hoja.getContext('2d');
  D.usar(c);
  for (let v = 0; v < VARIANTES; v++) {
    D.latir(v / 8);
    for (const [i, f] of flores.entries()) {
      const s = tamano(f), r = sitios[i][v], cx = r.x + r.ox, cy = r.y + r.oy;
      const d = c.createLinearGradient(cx, cy - 24 * s, cx, cy + 8 * s);
      d.addColorStop(0, '#fffaf4'); d.addColorStop(.55, '#fbeeee'); d.addColorStop(1, '#e58ca3');
      forma([[cx - 13 * s, cy - 20 * s], [cx - 5 * s, cy - 11 * s], [cx, cy - 26 * s], [cx + 5 * s, cy - 11 * s], [cx + 13 * s, cy - 20 * s], [cx + 11 * s, cy + 2 * s], [cx, cy + 9 * s], [cx - 11 * s, cy + 2 * s]],
        d, { linea: 'rgba(120,50,70,.75)', grosor: Math.max(.8, 1.6 * s), tiembla: s, id: i * 5 });
    }
  }
  D.latir(0); D.usar(g);
  return { hoja, sitios };
})();
function campo(t, panX, horizonte, desde = 0, hasta = 1, hueco = null) {
  for (const [i, f] of flores.entries()) {
    if (f.d < desde || f.d >= hasta) continue;
    const s = tamano(f), x = f.x - panX * (.45 + f.d), y = mezcla(horizonte + 8, H + 90, f.d);
    if (x < -90 || x > W + 90 || (hueco && ((x - hueco[0]) / hueco[2]) ** 2 + ((y - 30 * s - hueco[1]) / hueco[3]) ** 2 < 1)) continue;
    const v = Math.sin(t * 1.9 + f.f + x * .008) * 9 * s; // viento
    g.lineCap = 'round';
    g.strokeStyle = '#4f6b3f'; g.lineWidth = 4 * s;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - 34 * s, x + v, y - 62 * s); g.stroke();
    g.lineWidth = 2.5 * s; g.strokeStyle = i % 2 ? '#6f8a4f' : '#87a062';
    g.beginPath(); // las cinco hojas en un solo trazo
    for (let h = -2; h <= 2; h++) { g.moveTo(x + h * 7 * s, y + 6); g.quadraticCurveTo(x + h * 10 * s, y - 20 * s, x + h * 15 * s + v * .7, y - (30 + ruido(i + h) * 22) * s); }
    g.stroke();
    const r = corolas.sitios[i][pulso % VARIANTES];
    g.drawImage(corolas.hoja, r.x, r.y, r.w, r.h, x + v - r.ox, y - 62 * s - r.oy, r.w, r.h);
  }
}

/* ---------- escenas ---------- */
function cuenta(t) { // cola de cine 3, 2, 1
  const n = 3 - Math.floor(t), k = t % 1;
  g.fillStyle = '#cdbfa6'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(60,45,35,.22)';
  g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 900, -Math.PI / 2, -Math.PI / 2 + k * 6.2832); g.fill();
  g.strokeStyle = '#2a211c'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
  for (const r of [250, 215]) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke(); }
  g.fillStyle = '#2a211c'; g.font = "800 320px 'Plus Jakarta Sans',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(n, W / 2, H / 2 + 14);
  for (let i = 0; i < 14; i++) { // rayones de película
    g.fillStyle = 'rgba(30,20,15,.35)';
    g.fillRect(ruido(i + pulso * 3) * W, ruido(i * 5 + pulso) * H, i < 3 ? 1.5 : 3, i < 3 ? 200 : 3);
  }
  for (const y of [0, H - 46]) {
    g.fillStyle = '#14100e'; g.fillRect(0, y, W, 46);
    g.fillStyle = '#cdbfa6'; for (let x = 14; x < W; x += 64) g.fillRect(x, y + 12, 30, 22);
  }
}

function paseo(t) { // 3–11: plano lejano, jugueteo, zoom, la chalina crece y la atrapa
  let [cx] = curva(t, [[3, -60], [5, 600], [5.6, 610], [6.4, 610], [6.9, 612], [7.15, 650], [7.6, 690], [8.2, 560], [8.7, 620], [9.2, 650], [11, 650]]);
  const golpe = q => t > q ? Math.exp(-(t - q) * 6) * Math.sin((t - q) * 22) : 0;
  const sacude = golpe(5.6) + golpe(6.9);
  const [z, fx, fy] = claves(t, [[3, 1, 640, 360], [5, 1.12, 640, 385], [6.9, 1.35, 640, 430], [8.3, 1.15, 610, 400], [9.5, 1.45, 555, 430], [10.3, 1.95, 620, 455], [11, 2.8, 650, 485]]);
  const pant = (x, y, d = 0) => [(x - fx) * z + W / 2, (y - fy) * z + H / 2, d * z];
  g.save(); g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-fx, -fy);
  g.drawImage(fondoCalle, -60, -40);
  for (let i = 0; i < 5; i++) forma([[i * 320 - 40, 560 + (i % 2) * 14], [i * 320 + 130, 556], [i * 320 + 260, 563]], null, { linea: 'rgba(60,40,30,.4)', id: 300 + i, cerrada: false });
  g.fillStyle = 'rgba(40,28,20,.25)'; g.beginPath(); g.ellipse(cx, 562, 38, 8, 0, 0, 7); g.fill();
  const bola = suave(tramo(t, 9.95, 10.45));
  ola(t, cx, 1);
  const anda = 1 - tramo(t, 4.7, 5) + tramo(t, 7.6, 7.9) * (1 - tramo(t, 8.3, 8.6));
  const sube = tramo(t, 5.6, 5.95) * (1 - tramo(t, 6.5, 6.8)) + tramo(t, 6.95, 7.2) * (1 - tramo(t, 7.6, 7.9)); // manos a la cabeza
  const jala = tramo(t, 8, 8.25) * (1 - tramo(t, 8.6, 8.9));
  if (bola < .6) {
    g.save(); g.translate(cx, 560); g.scale(1 - bola * .45, 1 - bola * .35); g.translate(-cx, -560);
    chica(cx, 560, 1, {
      paso: t * 10, anda, mira: t > 7.3 && t < 8 ? -1 : 1, ladeo: sacude * .12 - jala * .12, cabeza: sacude * .35,
      manoIzq: [mezcla(mezcla(-40, -26, sube), -70, jala), mezcla(mezcla(-68, -170, sube), -108, jala)],
      manoDer: [mezcla(40, 26, sube), mezcla(-68, -170, sube)], viento: Math.sin(t * 2) * .4,
    });
    g.restore();
  }
  ola(t, cx);
  g.restore();
  if (t > 4.3 && t < 9.2) {
    const sitio = s => curva(s, [[4.3, 1400, 200], [5, 800, 290], [5.6, 612, 372], [6.1, 606, 370], [6.45, 720, 300], [6.9, 628, 415], [7.25, 790, 330],
      [7.7, 350, 340], [8.2, 505, 455], [8.55, 545, 455], [9.15, 350, 545], [11, 350, 545]]);
    const [bx, by] = sitio(t);
    const libre = Array.from({ length: 7 }, (_, i) => { // la cola sigue el mismo camino con retraso
      const [x, y] = sitio(Math.max(4.3, t - i * .09));
      const quieta = t > 5.55 && t < 6.2 ? .25 : 1;
      return [x + i * 16 + Math.sin(t * 3 + i) * 14 * quieta, y + Math.sin(t * 4.2 - i * .9) * 26 * quieta + i * i * 1.1, Math.cos(t * 3 - i * .8) * 80];
    });
    cinta(libre.map(p => pant(...p)), 24 * z * (1 + tramo(t, 8.6, 9.2)), t, 6 * z);
    for (const q of [5.6, 6.9]) { // rayitas en cada choque
      const u = (t - q) / .35;
      if (u < 0 || u > 1) continue;
      const [px, py] = pant(cx, q < 6 ? 374 : 412);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.2832 + q, r = (40 + u * 34) * z;
        trazo([[px + Math.cos(a) * r, py + Math.sin(a) * r], [px + Math.cos(a) * (r + 24 * z * (1 - u)), py + Math.sin(a) * (r + 24 * z * (1 - u))]], '#fff6e6', 5 * (1 - u) + 1);
      }
    }
  }
  if (t > 10.75) { g.fillStyle = `rgba(3,6,10,${tramo(t, 10.75, 11)})`; g.fillRect(0, 0, W, H); }
}

/* ---------- 11–17: viaje astral sobre fondo oscuro ---------- */
const hojaManos = Object.assign(document.createElement('canvas'), { width: W, height: H });
function brillo(x, y, r, color) {
  const d = g.createRadialGradient(x, y, 0, x, y, r);
  d.addColorStop(0, color); d.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2);
}
const cosas = [ // lo que flota: sus lentes, un tulipán, la púa, un hilo de la chalina, una nota
  () => { for (const l of [-1, 1]) forma(ovalo(l * 24, 0, 19, 17, 12), null, { linea: '#c9a54c', grosor: 4, tiembla: .6, id: 400 + l }); trazo([[-6, -3], [0, -7], [6, -3]], '#c9a54c', 4); },
  () => { trazo([[0, 52], [3, 24], [0, 4]], '#6f8a4f', 5); forma([[-22, -34], [-10, -20], [0, -40], [10, -20], [22, -34], [20, -2], [0, 12], [-20, -2]], '#fbeeee', { linea: '#b86a80', id: 410 }); },
  () => { forma([[-20, -16], [0, -24], [20, -16], [14, 8], [0, 24], [-14, 8]], '#B3202A', { id: 420 }); trazo([[-6, -8], [2, -12]], '#f08a86', 3); },
  () => { trazo(Array.from({ length: 9 }, (_, i) => [i * 16 - 64, Math.sin(i * 1.3 + pulso * .2) * 16]), '#B3202A', 7); },
  () => { forma(ovalo(-8, 20, 12, 9, 10), '#e9ddc6', { id: 430 }); trazo([[3, 18], [3, -28], [22, -18]], '#e9ddc6', 5); },
];
function vacio(t) {
  const cae = tramo(t, 15, 17);
  // lo que se mueve es la cabeza: la mirada recorre un brazo y luego el otro
  const [vx, vy, ladeo] = curva(t, [[11, 0, 0, 0], [12, 0, 0, 0], [12.7, 140, -120, -.07], [13.4, 110, 50, -.03], [14.1, -140, -120, .07], [14.8, -110, 50, .03], [15.4, 0, 0, 0], [17, 0, 0, 0]]);
  g.save(); g.translate(W / 2, H / 2); g.rotate(Math.sin(t * .5) * .05 + ladeo + cae * .18); g.scale(1.25 + cae * .5, 1.25 + cae * .5);
  g.drawImage(fondoVacio, -700 + vx * .25, -400 + vy * .25);
  g.restore();
  g.save(); g.translate(vx * .5, vy * .5);
  brillo(W / 2, H / 2 - 20, 430, 'rgba(120,170,175,.22)');
  for (let i = 0; i < 6; i++) { // ondas que se abren desde el centro
    const u = (t * .22 + i / 6) % 1;
    g.strokeStyle = `rgba(214,233,226,${.2 * (1 - u)})`; g.lineWidth = 2 + u * 5;
    g.beginPath(); g.ellipse(W / 2, H / 2 - 20, 40 + u * 640, 24 + u * 390, Math.sin(t * .4 + i) * .2, 0, 7); g.stroke();
  }
  for (let i = 0; i < 150; i++) { // polvo de estrellas en remolino
    const r = 60 + ruido(i * 2.7) * 700, a = ruido(i * 5.3) * 6.28 + t * 26 / r;
    g.fillStyle = `rgba(232,240,232,${.2 + .5 * Math.abs(Math.sin(t * 2 + i))})`;
    g.beginPath(); g.arc(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r * .62 - cae * cae * ruido(i) * 500, .8 + ruido(i) * 2, 0, 7); g.fill();
  }
  // su silueta lejana y el cordón de plata que la une
  const fx = W / 2 + Math.sin(t * .7) * 30, fy = H / 2 + 40 + Math.sin(t * 1.1) * 14;
  trazo(Array.from({ length: 14 }, (_, i) => { const u = i / 13; return [mezcla(W / 2, fx, u) + Math.sin(u * 7 + t * 2) * 46 * (1 - u), mezcla(H + 60, fy, u)]; }), 'rgba(215,232,240,.4)', 2.5);
  g.save(); g.translate(fx, fy); g.rotate(Math.sin(t * .6) * .5 - .2); g.globalAlpha = .22;
  chica(0, 62, .65, { manoIzq: [-58, -96], manoDer: [58, -104], viento: Math.sin(t * 1.6) });
  g.restore();
  cosas.forEach((dibujar, i) => { // objetos flotando, cada uno con su estela
    const [bx, by] = [[190, 150], [1085, 180], [640, 105], [330, 560], [960, 570]][i];
    for (let e = 3; e >= 0; e--) {
      const s = t - e * .22;
      const x = bx + Math.sin(s * .9 + i * 2) * 46 + (s - 13) * (i % 2 ? -11 : 11), y = by + Math.cos(s * 1.2 + i) * 34 - cae * cae * 500;
      if (!e) brillo(x, y, 90, 'rgba(190,225,215,.2)');
      g.save(); g.translate(x, y); g.rotate(s * (i % 2 ? -.5 : .4) + i); g.globalAlpha = e ? .2 - e * .045 : .95; dibujar(); g.restore();
    }
  });
  g.restore();
  if (cae > 0) { // la luz de la escena nueva nace en el centro
    const r = suave(cae) * 850;
    g.save(); g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.clip(); sueloArriba(t); g.restore();
    const luz = g.createRadialGradient(W / 2, H / 2, r * .6, W / 2, H / 2, r * 1.4 + 60);
    luz.addColorStop(0, 'rgba(255,240,225,0)'); luz.addColorStop(.35, `rgba(255,236,215,${.9 * (1 - cae)})`); luz.addColorStop(1, 'rgba(255,236,215,0)');
    g.fillStyle = luz; g.fillRect(0, 0, W, H);
  }
  // las manos, separadas: se mueven manos y dedos; el brazo casi nada
  const h = hojaManos.getContext('2d');
  h.clearRect(0, 0, W, H);
  D.usar(h);
  const sube = suave(tramo(t, 11.2, 12.2)), fuera = suave(tramo(t, 15.3, 16.4));
  for (const [x, lado, fase, a, b] of [[330, 1, 0, 12.2, 13.6], [950, -1, 2.3, 13.6, 15]]) {
    const activa = tramo(t, a, a + .5) * (1 - tramo(t, b - .4, b));
    const [vuelta] = curva(t, [[11, 0], [a + .3, 0], [a + .8, 1], [a + 1.1, 1], [a + 1.6, 0], [17, 0]]);
    const dedos = [0, 1, 2, 3, 4].map(i => clamp(.16 + .1 * Math.sin(t * 1.8 + i * .7 + fase) + activa * (.3 + .3 * Math.sin(t * 6 - i * 1.1))));
    h.save();
    h.translate(x + vx - lado * fuera * 130, mezcla(1050, 415, sube) + vy + Math.sin(t * 1.6 + fase) * 9 + fuera * 560);
    h.rotate(lado * .2);
    h.scale(1.05, 1.05);
    D.guante(lado, dedos, .25 + .2 * Math.sin(t * 1.7 + fase), vuelta);
    h.restore();
  }
  D.usar(g);
  g.save();
  const centro = [W / 2, H + 120];
  for (const [esc, gira, alfa] of [[1.09, .035, .09], [1.045, .018, .16]]) { // doble astral
    g.save(); g.translate(...centro); g.rotate(Math.sin(t * 1.3) * gira); g.scale(esc, esc); g.translate(-centro[0], -centro[1]);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = alfa * (1 - fuera);
    g.drawImage(hojaManos, 0, 0); g.restore();
  }
  g.globalAlpha = 1 - tramo(t, 15.8, 16.4);
  g.drawImage(hojaManos, 0, 0);
  g.restore();
}

// el suelo visto desde arriba, mientras caes hacia él
const sueloPintado = (() => {
  const c = pintura(1600, 1000, [[0, 1, ['#6f8a5a', '#87a06a', '#59734b', '#9fb07a', '#7c925f'], 2600, 60, -1.3]], 55);
  D.usar(c.getContext('2d'));
  for (let i = 0; i < 230; i++) {
    const x = ruido(i * 3.7) * 1600, y = ruido(i * 9.1) * 1000, r = 9 + ruido(i) * 13;
    if (Math.hypot(x - 800, y - 500) < 90) continue;
    for (let h = 0; h < 3; h++) forma([[x, y], [x + Math.cos(h * 2.1 + i) * r * 2.4, y + Math.sin(h * 2.1 + i) * r * 2.4]], null, { linea: '#4f6b3f', grosor: 5, id: i + h, cerrada: false });
    for (let p = 0; p < 5; p++) forma(ovalo(x + Math.cos(p * 1.256 + i) * r * .7, y + Math.sin(p * 1.256 + i) * r * .7, r * .62, r * .62, 8), p % 2 ? '#fbeeee' : '#fffaf4', { linea: '#c4708a', grosor: 1.6, tiembla: .5, id: i * 7 + p });
    g.fillStyle = '#e9a3b6'; g.beginPath(); g.arc(x, y, r * .4, 0, 7); g.fill();
  }
  D.usar(document.getElementById('pantalla').getContext('2d'));
  return c;
})();
function sueloArriba(t, baja = 0) { // baja 0..1: la mirada se levanta y el suelo se va quedando abajo
  const caida = tramo(t, 15, 17.1) ** 2, golpe = t > 17.1 ? Math.exp(-(t - 17.1) * 5) * Math.sin((t - 17.1) * 16) : 0;
  const z = .82 + caida * .75 + golpe * .08;
  g.save();
  g.translate(W / 2, H + baja * H * .9); g.scale(1, 1 - baja * .55); g.translate(0, -H / 2);
  g.rotate((1 - caida) * .5); g.scale(z, z);
  g.drawImage(sueloPintado, -800, -500);
  g.restore();
}

// 17–26: primera persona; levanta la vista, mira a los lados, descubre la guitarra, mira al cielo
function prado(t) {
  const [pan, alto] = claves(t, [[17, 760, 620], [17.5, 760, 620], [19.1, 760, 0], [20.1, 1180, -20], [21.4, 200, 60], [22.2, 200, 140], [23, 200, 140], [24.4, 760, -430], [26, 760, -450]]);
  const horizonte = 370 - alto;
  g.fillStyle = '#6f8a5a'; g.fillRect(0, 0, W, H);
  g.drawImage(fondoCampo, -pan * .5 - 60, horizonte - 414);
  if (horizonte > 414) g.drawImage(fondoCampo, 0, 0, 2600, 414, -pan * .5 - 60, 0, 2600, horizonte);
  if (horizonte + 486 < H) g.drawImage(fondoCampo, 0, 414, 2600, 486, -pan * .5 - 60, horizonte + 470, 2600, H - horizonte);
  const xg = 560 - pan, yg = 790 - alto, abre = suave(tramo(t, 21.3, 22.5));
  campo(t, pan - 660, horizonte, 0, .55);
  if (xg > -760 && yg < H + 420) {
    dibujarGuitarra(xg, yg, 600, t);
    matorral(t, xg, yg, abre); // el pasto alto la esconde hasta que te acercas
  }
  campo(t, pan - 660, horizonte, .55, 1, [xg + 270, yg - 110, 430 * abre + 1, 210 * abre + 1]);
  const baja = suave(tramo(t, 17.5, 19.1));
  if (baja < 1) { g.save(); g.globalAlpha = 1 - tramo(t, 18.2, 19.1); sueloArriba(t, baja); g.restore(); }
}
function matorral(t, x, y, abre) {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const u = ruido(i * 2.3), bx = x - 90 + u * 760 + (u < .5 ? -1 : 1) * abre * (330 - Math.abs(u - .5) * 240), by = y - 30 + ruido(i * 6.1) * 90;
    const alto = (120 + ruido(i * 4.9) * 150) * (1 - abre * .55), v = Math.sin(t * 1.9 + i) * 10 + (u < .5 ? -1 : 1) * abre * 90;
    g.strokeStyle = ['#6f8a4f', '#87a062', '#59734b', '#9fb07a'][i % 4]; g.lineWidth = 5 + ruido(i) * 6;
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + v * .2, by - alto * .6, bx + v, by - alto); g.stroke();
  }
  g.restore();
}
function regreso(t) { // la chalina vuelve desde el cielo hasta tu cuello
  prado(t);
  const juega = tramo(t, 23.6, 25.2), llega = suave(tramo(t, 24.9, 26));
  const aire = Array.from({ length: 7 }, (_, i) => [mezcla(1700, 500, juega) - i * 85 + Math.sin(t * 3 + i) * 40,
    250 + Math.sin(t * 4 - i) * 110, Math.sin(t * 2 + i) * 160 - 120]);
  const cuello = [[180, 780, 200], [300, 600, 260], [500, 690, 330], [660, 730, 360], [850, 680, 330], [1020, 600, 260], [1120, 800, 200]];
  cinta(aire.map((p, i) => p.map((v, j) => mezcla(v, cuello[i][j], llega))), mezcla(56, 120, llega), t, 18 * (1 - llega));
}

function pradera(c, horizonte) { // cielo, pasto pintado y sol del final
  c.fillStyle = '#6f8a5a'; c.fillRect(0, 0, W, H);
  c.drawImage(fondoCampo, 0, 0, 2600, 414, -500, -90, 2600, horizonte + 100);
  c.drawImage(fondoCampo, 0, 414, 2600, 486, -500, horizonte, 2600, H - horizonte + 20);
  const sol2 = c.createRadialGradient(330, horizonte - 120, 20, 330, horizonte - 120, 620);
  sol2.addColorStop(0, 'rgba(255,214,150,.8)'); sol2.addColorStop(1, 'rgba(255,214,150,0)');
  c.fillStyle = sol2; c.fillRect(0, 0, W, H);
}
const capaPradera = D.capa(W, H), capaPareja = D.capa(W, H);

function final(t) { // 26–55: la cámara empieza en las cuerdas, se retira y descubre el abrazo
  const q = suave(tramo(t, 27.2, 31)), k = tramo(t, 30.6, 34.6);
  const horizonte = mezcla(250, 430, q);
  const x = mezcla(1090, 880, q) - 10 * tramo(t, 31, 55), s = mezcla(1.7, 2.3, q), y = horizonte + 185;
  if (q === 0 || q === 1) g.drawImage(capaPradera(horizonte, c => pradera(c, horizonte)), 0, 0); // cámara quieta
  else pradera(g, horizonte);
  campo(t, 0, horizonte, 0, .42);
  g.fillStyle = 'rgba(30,40,20,.3)'; g.beginPath(); g.ellipse(x + 34, y + 4, 105, 15, 0, 0, 7); g.fill();
  if (k < 1) pareja(x, y, s, k, t);
  else { // ya abrazados casi no se mueven: se repintan 16 veces por segundo (el doble que el hervor del trazo)
    const tp = Math.floor(t * 16) / 16;
    g.drawImage(capaPareja(tp, c => { D.usar(c); pareja(880 - 10 * tramo(tp, 31, 55), y, s, 1, tp); D.usar(g); }), 0, 0);
  }
  if (k < .75) { // la chalina en su cuello baja y se vuelve los brazos
    const baja = suave(tramo(k, .1, .65)), o = Math.sin(t * 2), largo = (a, b) => [mezcla(a[0], b[0], baja), mezcla(a[1], b[1], baja)];
    cinta([[[46 + 10 * o, -112 + 8 * o], [52, -172]], [[28, -128], [58, -140]], [[9, -142], [52, -124]], [[-9, -143], [36, -118]], [[-7, -135], [20, -115]], [[5, -122], [4, -114]], [[15 + 4 * o, -96], [-12, -114]]]
      .map(([a, b], i) => { const [ux, uy] = largo(a, b); return [x + ux * s, y + uy * s, i % 3 * 10]; }), (1 - tramo(k, .35, .75)) * 34 + 1, t, 3);
  }
  campo(t, 0, horizonte, .42, .6, [x, y - 10, 210, 150]);
  guitarraFinal({ THREE, render, escena, guitarra, modelo, bufanda, rampa, g, W, H, ruido, trazo, RASGUEOS }, t, horizonte, 1 - q);
  hierba(t);
  desenfocar(tramo(t, 38.6, 40) * .45);
  if (t > 39) creditos(t);
}
function hierba(t) { // briznas grandes pegadas a la cámara
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const x = ruido(i * 3.9) * (W + 200) - 100, lado = x > 180 && x < 820 ? .22 : 1; // no tapar la guitarra
    const alto = (50 + ruido(i * 8.3) * 180) * lado, v = Math.sin(t * 1.7 + i * .6) * 16;
    g.strokeStyle = ['#4f6b3f', '#6f8a4f', '#87a062', '#3f5834'][i % 4]; g.lineWidth = 5 + ruido(i) * 9;
    g.beginPath(); g.moveTo(x, H + 30); g.quadraticCurveTo(x + v * .3, H - alto * .6, x + v + (ruido(i + 5) - .5) * 60, H - alto); g.stroke();
  }
  g.restore();
}

const chico2 = document.createElement('canvas'); // desenfoque barato: reducir y volver a ampliar
chico2.width = W / 2; chico2.height = H / 2;
function desenfocar(k) {
  if (k <= 0) return;
  chico2.getContext('2d').drawImage(lienzo, 0, 0, W / 2, H / 2);
  g.save(); g.globalAlpha = k; g.imageSmoothingQuality = 'high';
  g.drawImage(chico2, 0, 0, W, H); g.restore();
}

const notas = [ // significado de las cosas y de las canciones (texto propio, editable)
  ['La bufanda', 'Lo que juega contigo y, al final, te abriga.'],
  ['Los guantes rojos', 'Tus manos, listas para empezar otra vez.'],
  ['La guitarra', 'El sonido que sigue ahí aunque nadie la toque.'],
  ['Los tulipanes', 'Un comienzo limpio.'],
  ['El abrazo · Encanto al Alma', 'Lo primero: que llegues y te sientas a salvo.'],
  ['Vivo · Gustavo Cerati', 'Seguir aquí, con ganas.'],
  ['Prófugos · Soda Stereo', 'Escaparse un rato de todo, de a dos.'],
  ['Te llevo para que me lleves · Cerati', 'Ir juntos, sin saber quién guía.'],
  ["Nothing's gonna hurt you baby · Cigarettes After Sex", 'La calma de saberse cuidada.'],
];
const capaCreditos = D.capa(W, H);
function creditos(t) { // el texto con sombra es caro: solo se repinta mientras algo está apareciendo
  const paso = 1.45, ini = 39.6;
  const i = Math.min(notas.length - 1, Math.max(0, Math.floor((t - ini) / paso)));
  const desde = Math.floor(i / 3) * 3; // tres por página, en orden
  const alfas = Array.from({ length: i - desde + 1 }, (_, j) => tramo(t, ini + (desde + j) * paso, ini + (desde + j) * paso + .5));
  const a = tramo(t, 39, 40.2);
  g.drawImage(capaCreditos([a, desde, ...alfas].join(), c => pintarCreditos(c, a, desde, alfas)), 0, 0);
}
function pintarCreditos(g, a, desde, alfas) {
  const velo = g.createLinearGradient(W * .55, 0, 0, 0);
  velo.addColorStop(0, 'rgba(30,18,22,0)'); velo.addColorStop(.45, `rgba(30,18,22,${.62 * a})`);
  g.fillStyle = velo; g.fillRect(0, 0, W * .55, H);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8;
  g.globalAlpha = a; g.fillStyle = '#F1E6D0'; g.font = "600 34px 'Dancing Script',cursive";
  g.fillText('Feliz cumpleaños, Evy', 44, 62);
  for (const [k, alfa] of alfas.entries()) {
    const [titulo, texto] = notas[desde + k], y = 170 + k * 115;
    g.globalAlpha = alfa;
    g.fillStyle = '#f2a9b4'; g.font = "800 23px 'Plus Jakarta Sans',sans-serif"; g.fillText(titulo, 44, y);
    g.fillStyle = '#F1E6D0'; g.font = "400 20px 'DM Sans',sans-serif"; g.fillText(texto, 44, y + 34);
    g.fillStyle = '#9DBFAF'; g.fillRect(44, y + 52, 60, 2);
  }
}

function cuadro(t) {
  pulso = Math.floor(t * 8); D.latir(t);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  if (t < 3) cuenta(t);
  else if (t < 11) paseo(t);
  else if (t < 17) vacio(t);
  else if (t < 23.6) prado(t);
  else if (t < 26) regreso(t);
  else final(t);
}

/* ---------- reproductor ---------- */
const barra = document.getElementById('barra'), linea = document.getElementById('linea'), pausa = document.getElementById('pausa');
const portada = document.getElementById('portada'), empezar = document.getElementById('empezar');
let t = 0, andando = false, previo = null, enMarcha = false, terminado = false;
function marcar() { // al acabar el corto el botón pasa a "repetir"; la clase "fin" le avisa a la música
  terminado = t >= FIN;
  pausa.textContent = terminado ? '↻' : andando ? '❚❚' : '▶';
  pausa.setAttribute('aria-label', terminado ? 'Repetir el corto' : 'Pausar o seguir');
  document.body.classList.toggle('fin', terminado);
}
function bucle(ahora) {
  requestAnimationFrame(bucle);
  if (previo !== null && ahora - previo < 10) return; // en pantallas de 120 Hz bastan 60 cuadros: menos calor y batería
  const dt = previo === null ? 0 : Math.min(.1, (ahora - previo) / 1000);
  previo = ahora;
  if (andando) {
    const antes = t;
    t += dt;
    sonar(antes, t);
  }
  if ((t >= FIN) !== terminado) {
    marcar();
    if (!terminado) andando ? seguir() : pausar(); // volvieron al corto con la barra: la canción va con él
  }
  linea.value = Math.min(t, FIN);
  cuadro(t); // después de los créditos el pasto sigue moviéndose
}
function alternar(valor = !andando) {
  andando = valor;
  marcar();
  pausarAudio(!andando);
  andando ? seguir() : pausar();
}
pausa.onclick = () => { if (t >= FIN) { t = 0; tocar(); alternar(true); } else alternar(); }; // repetir: canción desde el principio
linea.oninput = () => { t = +linea.value; };
// Al ocultar la pestaña el corto se pausa; si ya terminó, las canciones siguen sonando.
document.addEventListener('visibilitychange', () => { if (document.hidden && enMarcha && t < FIN) alternar(false); });
document.getElementById('spotify').href = 'https://open.spotify.com/track/' + CANCIONES[0].split(':')[2];
await document.fonts.ready;
const fijo = new URLSearchParams(location.search).get('t');
// Ensayo detrás de la portada: compila el 3D, sube las pinturas y arma las piezas del final antes de empezar,
// para que no se trabe la primera vez que aparece cada escena.
if (fijo === null) for (const s of [1, 5, 10, 14, 20, 24, 28, 40, 0]) {
  cuadro(s);
  await new Promise(listo => { requestAnimationFrame(listo); setTimeout(listo, 200); });
}
empezar.disabled = false;
empezar.textContent = '▶ Toca para empezar';
empezar.onclick = () => {
  tocar();
  portada.hidden = true; barra.hidden = false;
  document.getElementById('musica').classList.add('oculto');
  prepararAudio(); t = 0; previo = null; alternar(true);
  if (!enMarcha) { enMarcha = true; requestAnimationFrame(bucle); }
};
if (fijo !== null) { portada.hidden = true; document.getElementById('musica').hidden = true; cuadro(+fijo); }
window.corto = cuadro;
