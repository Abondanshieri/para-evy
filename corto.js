// Corto "Para Evy": mundo 3D pintado, personajes dibujados. Todo es función de t. ?t=12 muestra un fotograma.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as D from './dibujo.js?v=9';
import { CANCIONES, tocar, pausar, seguir } from './musica.js?v=9';
const { clamp, tramo, suave, mezcla, ruido, curva, forma, trazo } = D;

const W = 1280, H = 720, FIN = 50;
const lienzo = document.getElementById('pantalla');
const principal = lienzo.getContext('2d');
let g = principal;
const usar = ctx => { g = ctx; D.usar(ctx); };
let pulso = 0;
D.usar(principal);
const hoja = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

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
const fondoVacio = pintura(1400, 800, [[0, 1, ['#0d0b12', '#1a1526', '#241a2e', '#110e1a', '#2b1720'], 1200, 140, 1.2]], 41);
const fondoCampo = pintura(2600, 900, [
  [0, .46, ['#b7c6d6', '#d8cbd8', '#f2d3d6', '#f7e3da', '#a9bfd4'], 1300, 150, -.1],
  [.46, 1, ['#6f8a5a', '#87a06a', '#59734b', '#9fb07a', '#c7a3a0'], 1800, 70, -1.4]], 77);

/* ---------- mundo 3D ---------- */
const render = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
render.setSize(W, H, false);
const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(45, W / H, .05, 200);
escena.add(new THREE.HemisphereLight(0xfff3e4, 0x6a5670, 2.2));
const sol = new THREE.DirectionalLight(0xffdcb0, 1.5);
sol.position.set(1, 3, 2);
escena.add(sol);
const rampa = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
rampa.needsUpdate = true;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const textura = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const plano = (tex, extra = {}) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, ...extra });

function cielo(colores, semilla) {
  const c = pintura(2048, 1024, [[0, .5, colores, 1500, 150, -.1], [.5, 1, [colores[0], colores[1]], 200, 120, 0]], semilla);
  const m = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), plano(textura(c), { side: THREE.BackSide }));
  escena.add(m);
  return m;
}
function suelo(colores, n, largo, ang, semilla) {
  const tex = textura(pintura(1024, 1024, [[0, 1, colores, n, largo, ang]], semilla));
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.repeat.set(9, 9);
  const m = new THREE.Mesh(new THREE.CircleGeometry(60, 64), plano(tex));
  m.rotation.x = -Math.PI / 2;
  return m;
}
const calle = new THREE.Group(), campo = new THREE.Group();
escena.add(calle, campo);
const cieloCalle = cielo(['#e2bd97', '#f0d6ae', '#cf9d88', '#b9bba8', '#f6e3c3'], 3);
const cieloCampo = cielo(['#b4c6da', '#d5cade', '#f2d0d6', '#fbe6da', '#a3bcd4'], 77);
calle.add(suelo(['#9c7a66', '#b59379', '#7c5f52', '#c6a488'], 900, 90, .1, 9));
campo.add(suelo(['#6f8a5a', '#87a06a', '#59734b', '#9fb07a', '#c7a3a0'], 2200, 45, -1.4, 55));

// recortes pintados (árboles, casas, flores) que miran a la cámara: dan profundidad
const yaw = { value: 0 }, viento = { value: 0 };
function recortes(w, h, dibujar, sitios, mece) {
  const c = hoja(w, h);
  usar(c.getContext('2d')); D.latir(0); dibujar(); usar(principal);
  const geo = new THREE.PlaneGeometry(w / h, 1).translate(0, .5, 0);
  const mat = plano(textura(c), { alphaTest: .45, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    s.uniforms.yaw = yaw; s.uniforms.viento = viento; s.uniforms.mece = { value: mece };
    s.vertexShader = 'uniform float yaw; uniform float viento; uniform float mece;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec3 sitio = instanceMatrix[3].xyz;
      float esc = instanceMatrix[1][1];
      float v = sin(viento * 1.9 + sitio.x * 1.7 + sitio.z * 1.3) * mece * position.y * position.y;
      vec3 p = sitio + vec3(cos(yaw), 0.0, -sin(yaw)) * (position.x + v) * esc + vec3(0.0, position.y * esc, 0.0);
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mvPosition;`);
  };
  const m = new THREE.InstancedMesh(geo, mat, sitios.length);
  const o = new THREE.Object3D();
  sitios.forEach(([x, z, e], i) => { o.position.set(x, 0, z); o.scale.setScalar(e); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.frustumCulled = false;
  return m;
}
const ronda = (n, r0, r1, e0, e1, s, libre = () => true) => Array.from({ length: n * 2 }, (_, i) => {
  const a = ruido(s + i * 3.7) * 6.2832, r = Math.sqrt(mezcla(r0 * r0, r1 * r1, ruido(s + i * 7.3)));
  return [Math.cos(a) * r, Math.sin(a) * r, mezcla(e0, e1, ruido(s + i * 5.1))];
}).filter(([x, z]) => libre(x, z)).slice(0, n);

const GX = -1.35, GZ = -2.1; // la guitarra vive aquí desde el principio
const despejado = (x, z) => !(x > GX - .85 && x < GX + .75 && z > GZ - 1.5 && z < GZ + 1.1) && Math.hypot(x, z) > .5 && !(x > -.5 && x < .7 && z > -3.6 && z < -2.6);
for (const [k, base] of [['#fffaf4', '#e58ca3'], ['#fff6f0', '#d9708c'], ['#ffffff', '#f0a9bb']].entries()) {
  campo.add(recortes(128, 256, () => {
    trazo([[64, 252], [66, 180], [62, 104]], '#4f6b3f', 8);
    for (const l of [-1, 1]) forma([[64, 250], [64 + l * 20, 200], [64 + l * (40 + k * 6), 130], [64 + l * 12, 190]], l < 0 ? '#6f8a4f' : '#87a062', { id: 3 + l + k, tiembla: 2 });
    const d = g.createLinearGradient(0, 30, 0, 110);
    d.addColorStop(0, base[0] || '#fffaf4'); d.addColorStop(0, ['#fffaf4', '#fff6f0', '#ffffff'][k]); d.addColorStop(.55, '#fbeeee'); d.addColorStop(1, ['#e58ca3', '#d9708c', '#f0a9bb'][k]);
    forma([[32, 40], [48, 58], [64, 22], [80, 58], [96, 40], [92, 92], [64, 112], [36, 92]], d, { linea: '#8a4358', grosor: 3, tiembla: 2, id: 20 + k });
    trazo([[64, 46], [60, 100]], 'rgba(140,70,90,.35)', 2.5);
  }, ronda(420, .5, 13, .32, .5, 100 + k * 900, despejado), .09));
}
const mata = color => recortes(160, 128, () => {
  for (let i = 0; i < 13; i++) trazo([[80 + (i - 6) * 7, 126], [80 + (i - 6) * 10, 80 - ruido(i) * 20], [80 + (i - 6) * 13 + ruido(i + 3) * 16, 40 - ruido(i * 2) * 34]], color[i % color.length], 6);
}, ronda(1100, .4, 22, .16, .34, color.length * 331, despejado), .14);
campo.add(mata(['#6f8a4f', '#87a062', '#59734b']), mata(['#8da46a', '#a9b57c']));
const loma = color => () => forma([[0, 256], [0, 190], [90, 90], [190, 150], [300, 40], [420, 140], [512, 110], [512, 256]], color, { linea: 'rgba(60,45,60,.35)', tiembla: 6, grosor: 3 });
const lejos = (n, r, e, s) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832 + ruido(s + i); return [Math.cos(a) * r, Math.sin(a) * r, e * (.7 + ruido(s + i * 2) * .6)]; });
campo.add(recortes(512, 256, loma('#8f92b4'), lejos(22, 40, 8, 5), 0), recortes(512, 256, loma('#8aa07a'), lejos(16, 26, 3.6, 17), 0));
const casa = (muro, techo, id) => () => {
  forma([[30, 250], [30, 110], [226, 110], [226, 250]], muro, { id, tiembla: 3, grosor: 3 });
  forma([[14, 116], [128, 24], [242, 116]], techo, { id: id + 3, tiembla: 3, grosor: 3 });
  for (const x of [52]) forma([[x, 132], [x + 30, 132], [x + 30, 196], [x, 196]], '#f6e3c3', { id: id + x, tiembla: 2 });
  forma([[160, 250], [160, 186], [196, 186], [196, 250]], '#6f574c', { id: id + 9 });
};
calle.add(
  recortes(256, 256, casa('#c99a83', '#8c4a48', 40), lejos(9, 17, 4.2, 71), 0),
  recortes(256, 256, casa('#b9b7a4', '#5f6276', 80), lejos(8, 21, 4.8, 33), 0),
  recortes(512, 256, loma('#b98f86'), lejos(18, 40, 9, 8), 0),
  recortes(128, 256, () => { trazo([[64, 252], [64, 120]], '#6f574c', 14); forma(D.ovalo(64, 80, 56, 74, 16), '#8a9a72', { id: 90, tiembla: 4 }); },
    [[-4.5, -5, 2.4], [4.2, -7, 3], [-6.5, -10, 3.2], [7, -4, 2.2], [2.6, -11, 2.8], [-2.8, -13, 3]], .03),
  recortes(64, 32, () => forma(D.ovalo(32, 24, 26, 8, 8), '#7c5f52', { tiembla: 3 }), ronda(260, .6, 12, .08, .2, 9), 0));

/* ---------- figura dibujada dentro del mundo ---------- */
const hojaElla = hoja(640, 960);
const ellaTex = textura(hojaElla);
const ella = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4).translate(0, 1.1, 0), plano(ellaTex, { alphaTest: .4, side: THREE.DoubleSide }));
escena.add(ella);
function dibujarElla(pose, abraza = 0, inclina = 0) {
  const c = hojaElla.getContext('2d');
  usar(c);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 640, 960);
  c.translate(320, 920); c.scale(3, 3); c.rotate(inclina);
  D.chica(pose);
  D.abrazo(abraza);
  usar(principal);
  ellaTex.needsUpdate = true;
}

/* ---------- chalina 3D y guitarra ---------- */
const NU = 110, NV = 4;
const geoB = new THREE.PlaneGeometry(1, 1, NU, NV);
const colB = [];
for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
  const c = new THREE.Color(j === 0 || j === NV ? '#D7A13B' : i % 12 < 2 ? '#7A141C' : '#B3202A');
  colB.push(c.r, c.g, c.b);
}
geoB.setAttribute('color', new THREE.Float32BufferAttribute(colB, 3));
const chalina = new THREE.Mesh(geoB, new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide, gradientMap: rampa }));
chalina.frustumCulled = false;
escena.add(chalina);
function cinta(puntos, ancho, t, onda = .02, torsion = .9) {
  const cur = new THREE.CatmullRomCurve3(puntos);
  const pos = geoB.attributes.position;
  const haciaCam = V();
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, c = cur.getPoint(u), tg = cur.getTangent(u);
    haciaCam.copy(camara.position).sub(c).normalize();
    const lado = tg.clone().cross(haciaCam).normalize();
    lado.applyAxisAngle(tg, Math.sin(u * 6 - t * 2.4) * torsion); // se retuerce
    c.addScaledVector(lado, onda * Math.sin(u * 13 - t * 6));
    const a = ancho * (.75 + .25 * Math.sin(u * Math.PI)) * Math.min(1, .2 + u * 7, .2 + (1 - u) * 7);
    for (let j = 0; j <= NV; j++) {
      const q = c.clone().addScaledVector(lado, (j / NV - .5) * a);
      pos.setXYZ(j * (NU + 1) + i, q.x, q.y, q.z);
    }
  }
  pos.needsUpdate = true;
  geoB.computeVertexNormals();
}

const { scene: modelo } = await new GLTFLoader().loadAsync('models/guitarra.glb');
const mallas = [];
modelo.traverse(o => { if (o.isMesh) mallas.push(o); });
for (const o of mallas) {
  o.material = new THREE.MeshToonMaterial({ color: o.material.color, gradientMap: rampa });
  o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 35), new THREE.LineBasicMaterial({ color: 0x2a1c18 })));
}
// acostada: la base ancha queda cerca de quien mira y el mástil se aleja
const guitarra = new THREE.Group();
guitarra.add(modelo);
guitarra.position.set(GX, .07, GZ + .65);
guitarra.rotation.set(-Math.PI / 2, -.16, 0, 'YXZ');
guitarra.scale.setScalar(1.6);
campo.add(guitarra);
const sombra = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), new THREE.MeshBasicMaterial({ color: 0x1e2418, transparent: true, opacity: .2 }));
sombra.rotation.x = -Math.PI / 2; sombra.scale.set(.75, 1.55, 1); sombra.position.set(GX - .02, .02, GZ);
campo.add(sombra);
const RASGUEOS = [23.4, 24.6, 31.8];
function vibrar(t) {
  const golpe = RASGUEOS.reduce((s, q) => s + (t >= q ? Math.exp(-(t - q) * 1.8) : 0), 0);
  for (let i = 1; i <= 6; i++) {
    const c = modelo.getObjectByName('cuerda_' + i);
    c.position.x = (c.userData.x ??= c.position.x) + .009 * golpe * Math.sin(t * 75 + i * 2);
  }
}

function mirar(pos, obj, fov, giro = 0) {
  camara.position.set(...pos); camara.lookAt(...obj); camara.rotateZ(giro);
  camara.fov = fov; camara.updateProjectionMatrix(); camara.updateMatrixWorld();
  yaw.value = Math.atan2(camara.position.x - obj[0], camara.position.z - obj[2]);
}
function mundo(t, cual) {
  calle.visible = cieloCalle.visible = cual === 'calle';
  campo.visible = cieloCampo.visible = cual === 'campo';
  viento.value = t;
  render.render(escena, camara);
  g.drawImage(render.domElement, 0, 0, W, H);
}

/* ---------- escena 1: el jugueteo (3–13) ---------- */
// por dónde va la punta de la chalina: se posa en su cabeza, le choca, la jala y la esquiva
const RUTA = [
  [3, 3.4, 2.2, -1], [4.6, 2.2, 1.9, -.6], [5.4, .9, 2.25, .1], [6, .15, 1.9, .2], [6.4, .02, 1.5, .15], [6.9, -.02, 1.49, .15], [7.3, -.6, 2.0, .3],
  [7.75, -.02, 1.3, .28], [8.05, -.75, 1.25, .5], [8.5, .55, .95, .35], [8.9, 1.25, 1.15, .1], [9.4, 1.55, 1.5, -.3], [9.9, .5, 2.15, -.5],
  [10.3, -.7, 1.5, .25], [10.7, -.1, 1.15, -.35], [11.1, .9, 1.5, .1], [11.5, .3, 2.0, .6], [13, -.2, 2.1, .5],
];
const ELLA = [ // t, x, inclinación, cabeza, manoIzq x,y, manoDer x,y
  [3, -2.6, 0, 0, -40, -82, 40, -82], [4.8, -.25, 0, 0, -40, -82, 40, -82], [5.5, 0, -.02, -.18, -38, -90, 42, -96],
  [6.4, 0, .1, .22, -30, -190, 30, -190], [6.9, -.05, -.14, -.34, -36, -188, 22, -196], [7.35, -.05, .03, .12, -46, -120, 46, -130],
  [7.75, -.02, .02, .06, -16, -150, 18, -148], [8.05, -.3, -.26, -.36, -66, -140, 60, -160], [8.6, .15, .08, .06, -30, -90, 62, -112],
  [9.1, .75, .13, .08, -20, -96, 74, -130], [9.6, .7, -.04, -.14, -44, -100, 30, -190], [10.1, .35, -.1, -.1, -68, -150, 36, -110],
  [10.6, .1, .05, .1, -48, -108, 50, -108], [11.3, 0, 0, -.06, -54, -130, 54, -130], [13, 0, 0, 0, -30, -100, 30, -100],
];
function punta(t) {
  const [x, y, z] = curva(t, RUTA);
  return V(x + Math.sin(t * 5.3) * .04, y + Math.sin(t * 7.1) * .035, z);
}
function paseo(t) {
  const [x, inclina, cab, ix, iy, dx, dy] = curva(t, ELLA);
  const anda = t < 4.8 ? 1 : clamp(1 - tramo(t, 4.8, 5.1)) + tramo(t, 8.2, 8.5) * (1 - tramo(t, 9.2, 9.5));
  const traga = suave(tramo(t, 10.9, 12.2)), bola = suave(tramo(t, 12.2, 12.8));
  ella.position.set(x, 0, 0);
  dibujarElla({ paso: t * 9, anda, manoIzq: [ix, iy], manoDer: [dx, dy], cabeza: cab, viento: Math.sin(t * 2) * .3 }, 0, inclina);
  ella.scale.setScalar(1 - bola * .75);
  ella.position.y = bola * .55;
  ella.rotation.set(0, 0, bola * 2.6);
  // cámara: entra de lejos, rodea un poco y se acerca al abrazo final
  const [cx, cy, cz, ox, oy, fov] = curva(t, [[3, -2.8, 1.8, 5.6, -.9, 1.05, 42], [5, 1.9, .65, 4.4, -.1, 1.15, 42], [6.6, .8, 2.3, 3.5, 0, 1.2, 40],
    [7.75, -1.5, 1.1, 2.7, -.05, 1.18, 40], [9, 2.5, .95, 4.1, .5, 1.15, 42], [10.5, -2.2, 1.9, 4.3, 0, 1.05, 40], [11.6, -.5, .6, 4.2, 0, 1.1, 42], [13, .3, 1.1, 3.4, 0, .95, 38]]);
  mirar([cx, cy, cz], [ox, oy, 0], fov);
  ella.rotation.y = Math.atan2(camara.position.x - x, camara.position.z);
  const libre = Array.from({ length: 11 }, (_, i) => {
    const p = punta(t - i * .075);
    p.y = Math.max(.08, p.y - i * i * .003); // la cola cuelga
    return p;
  });
  const radio = mezcla(.55, .16, bola);
  const espiral = Array.from({ length: 11 }, (_, i) => {
    const u = i / 10, a = u * 15 + t * (2.6 + bola * 7);
    const alto = mezcla(.08 + u * 1.75 * clamp(traga * 1.6), .9 + Math.sin(a * 1.6) * radio, bola);
    const r = radio * (1.1 - .35 * Math.sin(u * Math.PI)) * mezcla(1.5, 1, traga);
    return V(x + Math.cos(a) * r, alto, Math.sin(a) * r);
  });
  const k = suave(tramo(t, 10.7, 11.7));
  cinta(libre.map((p, i) => p.lerp(espiral[i], k)), .17 + .08 * traga + .04 * bola, t, .03 * (1 - k));
  mundo(t, 'calle');
  for (const [golpe, hx, hy] of [[6.4, 0, 1.55], [7.75, 0, 1.3], [8.8, .7, 1.1]]) { // chispazo de cómic en cada choque
    const u = (t - golpe) / .38;
    if (u < 0 || u > 1) continue;
    const p = V(hx, hy, .3).project(camara), px = (p.x + 1) * W / 2, py = (1 - p.y) * H / 2;
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.2832 + golpe, r = 55 + u * 80;
      trazo([[px + Math.cos(a) * r, py + Math.sin(a) * r], [px + Math.cos(a) * (r + 45 * (1 - u)), py + Math.sin(a) * (r + 45 * (1 - u))]], i % 2 ? '#fff6e6' : '#2a1c18', 7 * (1 - u) + 1);
    }
  }
  if (t > 12.75) { g.fillStyle = `rgba(13,11,18,${tramo(t, 12.75, 13)})`; g.fillRect(0, 0, W, H); }
}

/* ---------- escena 2: el vacío, con la técnica de Spider-Verse (13–19) ----------
   animación "en doses", registro de color desfasado, semitono y estelas */
const hojaManos = hoja(W, H), hojaTinte = hoja(W, H);
const puntos = (() => {
  const c = hoja(14, 14), x = c.getContext('2d');
  x.fillStyle = '#12040a'; x.beginPath(); x.arc(4, 4, 2.6, 0, 7); x.arc(11, 11, 2.6, 0, 7); x.fill();
  return c;
})();
function manos(q, dx, dy) { // q = tiempo cuantizado
  const c = hojaManos.getContext('2d');
  usar(c);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
  c.translate(dx, dy);
  const sube = suave(tramo(q, 13.2, 14.2)), cae = suave(tramo(q, 17.3, 18.4));
  for (const [x, lado, fase] of [[335, 1, 0], [945, -1, 2.3]]) {
    const activa = tramo(q, fase ? 15.5 : 14.1, fase ? 16 : 14.6) * (1 - tramo(q, fase ? 16.8 : 15.4, fase ? 17.2 : 15.8));
    const dedos = [0, 1, 2, 3, 4].map(i => .18 + .12 * Math.sin(q * 2 + i + fase) + activa * (.55 + .45 * Math.sin(q * 7 - i * 1.1)));
    const abre = .25 + .2 * Math.sin(q * 1.7 + fase) - activa * .15;
    c.save();
    c.translate(x + lado * cae * -120, mezcla(1050, 405, sube) + Math.sin(q * 1.8 + fase) * 10 + cae * 560);
    c.rotate(lado * .2 + Math.sin(q * 1.3 + fase) * .03);
    c.scale(1.05, 1.05);
    D.guante(lado, dedos.map(clamp), abre);
    c.restore();
  }
  // semitono solo sobre el dibujo, más denso hacia abajo
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = .28; c.fillStyle = c.createPattern(puntos, 'repeat'); c.fillRect(0, H * .5, W, H * .5);
  c.globalAlpha = .13; c.fillRect(0, 0, W, H);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  usar(principal);
}
function silueta(color) {
  const c = hojaTinte.getContext('2d');
  c.globalCompositeOperation = 'copy'; c.drawImage(hojaManos, 0, 0);
  c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  return hojaTinte;
}
function vacio(t) {
  const q = Math.floor(t * 12) / 12; // en doses
  const cae = tramo(t, 17, 19);
  // la que se mueve es la cabeza: la mirada recorre un brazo y luego el otro
  const [vx, vy, giro] = curva(t, [[13, 0, 0, 0], [14, 0, 0, 0], [14.6, 150, -140, -.08], [15.4, 120, 55, -.03], [16.1, -150, -140, .08], [16.8, -120, 55, .03], [17.4, 0, 0, 0], [19, 0, 0, 0]]);
  g.save(); g.translate(W / 2, H / 2); g.rotate(giro + cae * .18); g.scale(1.25 + cae * .5, 1.25 + cae * .5);
  g.drawImage(fondoVacio, -700 + vx * .35, -400 + vy * .35);
  g.restore();
  g.save(); g.globalCompositeOperation = 'screen';
  for (const [x, y, color] of [[260, 190, 'rgba(40,150,170,.20)'], [1020, 520, 'rgba(200,30,110,.20)']]) {
    const d = g.createRadialGradient(x + vx * .5, y, 10, x + vx * .5, y, 520);
    d.addColorStop(0, color); d.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = d; g.fillRect(0, 0, W, H);
  }
  g.restore();
  for (let i = 0; i < 70; i++) { // puntos de imprenta y líneas de velocidad
    const x = ((ruido(i * 4.3) * W + vx * (.3 + ruido(i))) % W + W) % W;
    const y = ((ruido(i * 8.9) * H - (q * 14 + cae * cae * 1700)) % H + H) % H;
    g.strokeStyle = ['rgba(241,230,208,.4)', 'rgba(70,200,220,.4)', 'rgba(230,60,140,.4)'][i % 3];
    g.lineWidth = i % 9 === 0 ? 6 : 2.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + .5 + cae * 90); g.stroke();
  }
  if (cae > 0) { // la luz de la escena nueva nace en el centro
    const r = suave(cae) * 850;
    g.save(); g.beginPath();
    for (let i = 0; i <= 50; i++) {
      const a = i / 50 * 6.2832, k = r * (1 + .02 * ruido(i % 50 + Math.floor(t * 8)));
      g[i ? 'lineTo' : 'moveTo'](W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k);
    }
    g.clip(); prado(19); g.restore();
    const luz = g.createRadialGradient(W / 2, H / 2, r * .55, W / 2, H / 2, r * 1.5 + 40);
    luz.addColorStop(0, 'rgba(255,240,225,0)'); luz.addColorStop(.35, `rgba(255,236,215,${.85 * (1 - cae)})`); luz.addColorStop(1, 'rgba(255,236,215,0)');
    g.fillStyle = luz; g.fillRect(0, 0, W, H);
  }
  // estelas cuando la mirada va rápido, luego el registro desfasado y el dibujo
  const [ax] = curva(q - .09, [[13, 0], [14, 0], [14.6, 150], [15.4, 120], [16.1, -150], [16.8, -120], [17.4, 0], [19, 0]]);
  const vel = vx - ax;
  manos(q, vx, vy);
  const desfase = 5 + Math.min(14, Math.abs(vel) * .12);
  g.save();
  g.globalAlpha = .65 * (1 - tramo(t, 17.6, 18.4));
  g.drawImage(silueta('#19d3e6'), -desfase, 1);
  g.drawImage(silueta('#f0218a'), desfase, -1);
  if (Math.abs(vel) > 25) for (let i = 3; i > 0; i--) { g.globalAlpha = .14; g.drawImage(hojaManos, -vel * i * .4, 0); }
  g.restore();
  g.globalAlpha = 1 - tramo(t, 17.6, 18.4);
  g.drawImage(hojaManos, 0, 0);
  g.globalAlpha = 1;
}

/* ---------- escena 3: el campo en primera persona (19–28.6) ---------- */
function prado(t) {
  const resp = Math.sin(t * 1.6) * .012;
  // hacia dónde mira: ángulo horizontal (0 = al frente, + = izquierda), inclinación y campo visual
  const [giro, inclina, fov] = curva(t, [[19, 0, -.08, 55], [19.8, 0, -.08, 55], [21, -.8, -.1, 52], [22.2, .2, -.22, 50], [23.2, .58, -.53, 46], [25.4, .58, -.55, 44], [26.4, .2, .45, 52], [27.4, -.05, .25, 55], [28.6, 0, -.3, 55]]);
  const ojo = [0, 1.5 + resp, .3];
  mirar(ojo, [ojo[0] - Math.sin(giro) * Math.cos(inclina), ojo[1] + Math.sin(inclina), ojo[2] - Math.cos(giro) * Math.cos(inclina)], fov);
  ella.visible = false;
  chalina.visible = t > 25.5;
  if (chalina.visible) { // vuelve jugando en el aire hasta tu cuello
    const llega = suave(tramo(t, 27.1, 28.5));
    const aire = Array.from({ length: 9 }, (_, i) => {
      const s = t - i * .09, [x, y, z] = curva(s, [[25.5, 3.5, 2.6, -3], [26.3, .9, 3.0, -2.6], [26.9, -1.0, 2.4, -2.2], [27.5, .5, 1.6, -1.6], [28.5, 0, 1.3, -.7]]);
      return V(x, y + Math.sin(s * 6) * .1, z);
    });
    const cuello = Array.from({ length: 9 }, (_, i) => {
      const a = mezcla(-2.5, 2.5, i / 8);
      return V(Math.sin(a) * .3, 1.2 - Math.cos(a) * .1, .3 - Math.cos(a) * .34);
    });
    cinta(aire.map((p, i) => p.lerp(cuello[i], llega)), mezcla(.2, .12, llega), t, .03 * (1 - llega));
  }
  vibrar(t);
  mundo(t, 'campo');
}

/* ---------- escena 4: desde el suelo, detrás de la guitarra (28.6–) ---------- */
function final(t) {
  const [cx, cy, cz, ox, oy, fov] = curva(t, [[28.6, -2.1, .5, -.1, -.6, .55, 50], [32.6, -1.83, .46, -.55, -.42, .62, 43], [36, -1.8, .46, -.6, -.4, .64, 42], [FIN, -1.77, .46, -.65, -.38, .66, 41]]);
  mirar([cx, cy, cz], [ox, oy, -3.1], fov, .045); // con cierto ángulo, como mirada desde el piso
  const k = tramo(t, 29.6, 32.8);
  ella.visible = true;
  ella.scale.setScalar(1); ella.position.set(.1, 0, -3.1);
  ella.rotation.set(0, Math.atan2(cx - .1, cz + 3.1), 0);
  const cierra = suave(tramo(t, 31.5, 33));
  dibujarElla({ manoIzq: [-38, mezcla(-84, -104, cierra)], manoDer: [38, mezcla(-84, -104, cierra)], cabeza: .14 * cierra, viento: Math.sin(t * 1.9) * .5, sinBrazos: k > .3 }, k, -.03 * cierra);
  // la chalina en su cuello se va deshaciendo en brazos
  chalina.visible = k < .65;
  const queda = 1 - tramo(k, .1, .65);
  if (chalina.visible) {
    const frente = V(0, 0, 1).applyQuaternion(ella.quaternion), lado = V(1, 0, 0).applyQuaternion(ella.quaternion);
    const p = (x, y, z) => ella.position.clone().addScaledVector(lado, x).addScaledVector(frente, z).setY(y);
    const s = Math.sin(t * 2.4);
    cinta([p(-.62 - .1 * s, .72 + .1 * s, .1), p(-.3, .98, .14), p(-.12, 1.04, .06), p(0, 1.05, -.1), p(.12, 1.04, .06), p(.11, .9, .12), p(.15, .7 + .05 * s, .13)],
      .15 * queda + .004, t, .01, .15);
  }
  vibrar(t);
  mundo(t, 'campo');
  desenfocar(tramo(t, 33.4, 35));
  if (t > 34) creditos(t);
}

const chico2 = hoja(W / 2, H / 2); // desenfoque barato: reducir y volver a ampliar
function desenfocar(k) {
  if (k <= 0) return;
  chico2.getContext('2d').drawImage(lienzo, 0, 0, W / 2, H / 2);
  g.save(); g.globalAlpha = k; g.imageSmoothingQuality = 'high';
  g.drawImage(chico2, 0, 0, W, H); g.restore();
}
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
function creditos(t) {
  const a = tramo(t, 34, 35.3);
  const velo = g.createLinearGradient(W * .45, 0, W, 0);
  velo.addColorStop(0, 'rgba(30,18,22,0)'); velo.addColorStop(.45, `rgba(30,18,22,${.62 * a})`);
  g.fillStyle = velo; g.fillRect(W * .45, 0, W * .55, H);
  g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8;
  g.globalAlpha = a; g.fillStyle = '#F1E6D0'; g.font = "600 34px 'Dancing Script',cursive";
  g.fillText('Feliz cumpleaños, Evy', W - 44, 62);
  const paso = 1.45, ini = 35;
  const i = Math.min(notas.length - 1, Math.max(0, Math.floor((t - ini) / paso)));
  const desde = Math.floor(i / 3) * 3; // tres por página, en orden
  for (let j = desde; j <= i; j++) {
    const [titulo, texto] = notas[j], y = 240 + (j - desde) * 130;
    g.globalAlpha = tramo(t, ini + j * paso, ini + j * paso + .5);
    g.fillStyle = '#f2a9b4'; g.font = "800 23px 'Plus Jakarta Sans',sans-serif"; g.fillText(titulo, W - 44, y);
    g.fillStyle = '#F1E6D0'; g.font = "400 20px 'DM Sans',sans-serif"; g.fillText(texto, W - 44, y + 34);
    g.fillStyle = '#9DBFAF'; g.fillRect(W - 104, y + 56, 60, 2);
  }
  g.globalAlpha = 1; g.shadowBlur = 0;
}


function cuadro(t) {
  D.latir(t); pulso = Math.floor(t * 8);
  usar(principal);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  ella.visible = chalina.visible = t >= 3 && t < 13;
  if (t < 3) cuenta(t);
  else if (t < 13) paseo(t);
  else if (t < 19) vacio(t);
  else if (t < 28.6) prado(t);
  else final(t);
}

/* ---------- efectos y ambiente (sin música) ---------- */
let audio, viento_, filtro;
function prepararAudio() {
  if (audio) return audio.resume();
  if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // para no cortar Spotify en iPhone
  audio = new AudioContext();
  const buf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  audio.ruido = buf;
  const src = audio.createBufferSource(); src.buffer = buf; src.loop = true;
  filtro = audio.createBiquadFilter(); filtro.type = 'lowpass';
  viento_ = audio.createGain(); viento_.gain.value = 0;
  src.connect(filtro).connect(viento_).connect(audio.destination); src.start();
}
function tono(f, dur, vol, tipo = 'sine', f2 = f) {
  const o = audio.createOscillator(), v = audio.createGain(), a = audio.currentTime;
  o.type = tipo; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f2, a + dur);
  v.gain.setValueAtTime(vol, a); v.gain.exponentialRampToValueAtTime(.001, a + dur);
  o.connect(v).connect(audio.destination); o.start(); o.stop(a + dur);
}
function soplo(f, f2, dur, vol) {
  const s = audio.createBufferSource(), b = audio.createBiquadFilter(), v = audio.createGain(), a = audio.currentTime;
  s.buffer = audio.ruido; b.type = 'bandpass'; b.Q.value = 1.4;
  b.frequency.setValueAtTime(f, a); b.frequency.exponentialRampToValueAtTime(f2, a + dur);
  v.gain.setValueAtTime(.001, a); v.gain.exponentialRampToValueAtTime(vol, a + dur * .4); v.gain.exponentialRampToValueAtTime(.001, a + dur);
  s.connect(b).connect(v).connect(audio.destination); s.start(); s.stop(a + dur);
}
function rasgueo() { [82.4, 123.5, 164.8, 196, 246.9, 329.6].forEach((f, i) => setTimeout(() => tono(f, 1.6, .05, 'sawtooth'), i * 45)); }
const sucesos = [
  ...[0, 1, 2].map(s => [s + .02, () => tono(880, .12, .12, 'square')]),
  ...Array.from({ length: 6 }, (_, i) => [3.2 + i * .28, () => soplo(300, 180, .09, .12)]),
  [4.6, () => soplo(400, 2200, .9, .25)], [6.3, () => tono(520, .2, .12, 'sine', 180)], [7.1, () => soplo(2000, 500, .5, .2)],
  [7.75, () => tono(200, .25, .2, 'sine', 70)], [8.4, () => soplo(500, 1900, .7, .2)], [9.6, () => soplo(1600, 700, .5, .2)], [10.4, () => soplo(700, 2400, .5, .25)],
  [11.2, () => soplo(900, 250, 1.4, .32)], [12.5, () => tono(420, .25, .18, 'sine', 90)],
  [13.4, () => tono(110, 3.4, .06, 'sine', 140)], [14.6, () => soplo(1200, 1600, .35, .08)], [15.9, () => soplo(1600, 1100, .35, .08)],
  [17, () => soplo(200, 3000, 2, .35)], [18.8, () => tono(1320, 1.4, .05)],
  ...[20, 21.4, 26.4, 33.5, 37, 43].map(s => [s, () => [0, 160, 320].forEach(m => setTimeout(() => tono(2600, .09, .025, 'sine', 3600), m))]),
  [23.4, rasgueo], [24.6, rasgueo], [25.6, () => soplo(500, 2600, 1.1, .3)], [28, () => soplo(1400, 300, .7, .25)],
  [29.8, () => soplo(700, 350, 1.8, .18)], [31.8, rasgueo],
];
function sonar(antes, ahora) {
  if (!audio) return;
  for (const [s, f] of sucesos) if (s > antes && s <= ahora) f();
  const fuerte = ahora < 3 ? .015 : ahora < 13 ? .03 : ahora < 19 ? .012 : .07;
  viento_.gain.setTargetAtTime(fuerte * (1 + .5 * Math.sin(ahora * 1.3)), audio.currentTime, .3);
  filtro.frequency.setTargetAtTime(ahora < 19 ? 350 : 700, audio.currentTime, .3);
}

/* ---------- reproductor ---------- */
const barra = document.getElementById('barra'), linea = document.getElementById('linea'), pausa = document.getElementById('pausa');
const portada = document.getElementById('portada'), empezar = document.getElementById('empezar');
let t = 0, andando = false, previo = null, enMarcha = false;
function bucle(ahora) {
  const dt = previo === null ? 0 : Math.min(.1, (ahora - previo) / 1000);
  previo = ahora;
  if (andando) {
    const antes = t;
    t += dt;
    sonar(antes, t);
  }
  linea.value = Math.min(t, FIN);
  cuadro(t); // después de los créditos el pasto sigue moviéndose
  requestAnimationFrame(bucle);
}
function alternar(valor = !andando) {
  andando = valor;
  pausa.textContent = andando ? '❚❚' : '▶';
  if (audio) andando ? audio.resume() : audio.suspend();
  andando ? seguir() : pausar();
}
pausa.onclick = () => { if (t >= FIN) { t = 0; alternar(true); } else alternar(); };
linea.oninput = () => { t = +linea.value; };
document.addEventListener('visibilitychange', () => { if (document.hidden && andando) alternar(false); });
document.getElementById('spotify').href = 'https://open.spotify.com/track/' + CANCIONES[0].split(':')[2];
await document.fonts.ready;
empezar.disabled = false;
empezar.textContent = '▶ Toca para empezar';
empezar.onclick = () => {
  tocar();
  portada.hidden = true; barra.hidden = false;
  document.getElementById('musica').classList.add('oculto');
  prepararAudio(); t = 0; previo = null; alternar(true);
  if (!enMarcha) { enMarcha = true; requestAnimationFrame(bucle); }
};
const fijo = new URLSearchParams(location.search).get('t');
if (fijo !== null) { portada.hidden = true; cuadro(+fijo); }
window.corto = cuadro;
