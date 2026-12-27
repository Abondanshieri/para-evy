// Guitarra del final: tirada boca arriba en el pasto, con el clavijero hacia la cámara y el cuerpo hacia la pareja.
// La cámara está en el suelo, un poco detrás de la punta donde se afina.
import { capa } from './dibujo.js?v=19';

// Encuadre final (horizonte en 430): dónde cae el clavijero en pantalla, tamaño y ángulo sobre el suelo.
const CLAVIJERO = [470, 622], ESCALA = 1.56, ANGULO = .42;
const ALTO = .36, FOV = 66;
const ALABEO = -.12;              // la tapa se asoma hacia la cámara, recostada en el pasto
const U_PALA = .92; // altura sobre el modelo (mástil = +Y)

let cache = null;

function preparar({ THREE, W, H, modelo, guitarra, rampa }) {
  const F = H / 2 / Math.tan(FOV / 2 * Math.PI / 180);
  const ojo = new THREE.PerspectiveCamera(FOV, W / H, .01, 30);

  // posición en el suelo a partir de los dos puntos de pantalla
  const suelo = ([px, py], y) => { const d = F * (ALTO - y) / (py - 430); return [(px - W / 2) * d / F, -d]; };
  const s = ESCALA, pala = suelo(CLAVIJERO, .03 * s), yaw = ANGULO; // yaw: +Y del modelo apunta a la cámara
  const eje = [-Math.sin(yaw), Math.cos(yaw)]; // dirección (x, z) del cuerpo al clavijero
  const base = new THREE.Vector3(pala[0] - eje[0] * U_PALA * s, 0, pala[1] - eje[1] * U_PALA * s);
  const inclina = .034; // el clavijero baja hasta apoyar en el pasto

  // herrajes del clavijero: llaves grandes, postes y ribete (solo visibles en esta escena)
  const extras = new THREE.Group();
  const toon = color => new THREE.MeshToonMaterial({ color, gradientMap: rampa });
  const tinta = new THREE.LineBasicMaterial({ color: 0x2a1c18 });
  const borde = new THREE.MeshBasicMaterial({ color: 0x2a1c18, side: THREE.BackSide });
  const cromo = toon(0xe9e4da), sombra = toon(0x8f8a86), marfil = toon(0xf4ecdc);
  const pieza = (geo, mat, x, y, z, contorno = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (contorno) { const c = new THREE.Mesh(geo, borde); c.scale.setScalar(contorno); m.add(c); }
    extras.add(m);
    return m;
  };
  const bola = new THREE.SphereGeometry(1, 16, 12);
  const poste = new THREE.CylinderGeometry(.0046, .006, .02, 12).rotateX(Math.PI / 2);
  const eje_ = new THREE.CylinderGeometry(.0034, .0034, .05, 8).rotateZ(Math.PI / 2);
  const arandela = new THREE.TorusGeometry(.0095, .0028, 8, 18);
  const vuelta = new THREE.TorusGeometry(.0072, .0016, 6, 14);
  for (const lado of [-1, 1]) for (const [i, y] of [.887, .917, .947].entries()) {
    const x = lado * (.073 + i * .001);
    pieza(eje_, cromo, lado * .056, y, .026);
    const llave = pieza(bola, cromo, x, y, .028, 1.22);
    llave.scale.set(.0098, .0066, .0054);
    llave.rotation.x = .35;
    pieza(bola, sombra, lado * .066, y, .027, 1.2).scale.set(.0038, .0064, .0064);
    pieza(arandela, cromo, lado * .022, y, .036);
    pieza(poste, cromo, lado * .022, y, .043, 1.3);
    pieza(vuelta, sombra, lado * .022, y, .045);
    pieza(bola, cromo, lado * .022, y, .054, 1.25).scale.set(.0072, .0072, .004);
  }
  // ribete marfil siguiendo el contorno de la pala
  const contornoPala = [[-.02, .856], [-.033, .906], [-.035, .962], [-.028, .966], [.006, .974], [.042, .993], [.037, .95], [.041, .895], [.02, .856]]
    .map(([x, y]) => new THREE.Vector3(x, y, .0352));
  pieza(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(contornoPala, false, 'catmullrom', .1), 90, .0024, 6), marfil, 0, 0, 0);
  extras.traverse(o => { if (o.isMesh && o.material === marfil) o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 60), tinta)); });
  extras.visible = false;
  modelo.add(extras);

  // vértices de las piezas grandes, para la sombra de contacto
  guitarra.updateMatrixWorld(true);
  const siluetas = ['cuerpo', 'mastil', 'pala', 'clavijas'].map(n => {
    const o = modelo.getObjectByName(n), lista = new Map(); // sin vértices repetidos
    o.traverse(m => {
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position, aModelo = new THREE.Matrix4();
      for (let q = m; q && q !== modelo; q = q.parent) { q.updateMatrix(); aModelo.premultiply(q.matrix); }
      for (let i = 0; i < p.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(aModelo);
        lista.set(v.toArray().map(x => x.toFixed(5)).join(), v);
      }
    });
    return [...lista.values()];
  });
  // capas que solo cambian cuando se mueve la cámara; la sombra va a media resolución (es un borrón)
  return { F, ojo, s, yaw, base, inclina, extras, siluetas, sombra: capa(W / 2, H / 2), tabla: capa(W, H), clave: null, cascos: null };
}

function casco(puntos) { // envolvente convexa 2D
  const p = [...puntos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const giro = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const media = lista => { const h = []; for (const q of lista) { while (h.length > 1 && giro(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...media(p), ...media([...p].reverse())];
}

export function guitarraFinal(dep, t, horizonte, acerca) {
  const { THREE, render, escena, guitarra, modelo, bufanda, g, W, H, ruido, trazo, RASGUEOS } = dep;
  const c = cache ??= preparar(dep);
  const { ojo, s, yaw, base, inclina } = c, giro = modelo.parent;

  // cámara: empieza pegada al clavijero (mirando las cuerdas) y retrocede hasta descubrirlos
  ojo.position.set(-.18 * acerca, ALTO, -.36 * acerca);
  ojo.setViewOffset(W, H, 0, H / 2 - horizonte, W, H);
  ojo.updateMatrixWorld();

  const antes = { orden: guitarra.rotation.order, pos: guitarra.position.clone(), esc: guitarra.scale.x, rot: guitarra.rotation.clone(), y: modelo.position.y };
  modelo.position.y = 0;
  guitarra.rotation.order = 'YXZ';
  // boca arriba (-90° en X), mástil hacia la cámara (yaw + 180°), tapa algo ladeada hacia quien mira
  guitarra.rotation.set(-Math.PI / 2 - inclina, Math.PI - yaw, 0);
  const antesGiro = giro.rotation.clone();
  giro.rotation.set(0, ALABEO, 0);
  guitarra.position.set(base.x, .025 * s, base.z);
  guitarra.scale.setScalar(s);
  c.extras.visible = true;

  const golpe = RASGUEOS.reduce((a, q) => a + (t >= q ? Math.exp(-(t - q) * 1.8) : 0), 0);
  const quieta = golpe < .03; // así de apagado, las cuerdas se mueven menos de un cuarto de píxel
  const cuerdas = [1, 2, 3, 4, 5, 6].map(i => modelo.getObjectByName('cuerda_' + i));
  cuerdas.forEach((o, i) => { o.userData.x ??= o.position.x; o.position.x = o.userData.x + (quieta ? 0 : .0045 * golpe * Math.sin(t * 80 + i * 2.1)); });
  guitarra.updateMatrixWorld(true);

  const v = new THREE.Vector3();
  const pant = p => { v.copy(p).project(ojo); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; };
  const enModelo = (x, y, z) => pant(modelo.localToWorld(new THREE.Vector3(x, y, z)));

  // sombra de contacto: la silueta aplastada contra el suelo, con borde suave
  const clave = horizonte + '|' + acerca; // todo lo que mueve a la cámara
  const sombra = c.sombra(clave, x => {
    x.scale(.5, .5);
    for (const [dx, dz, desenfoque, color] of [[.035, -.02, 9, 'rgba(28,38,18,.34)'], [.004, .006, 3, 'rgba(22,28,12,.55)']]) {
      x.filter = `blur(${desenfoque / 2}px)`; x.fillStyle = color; x.beginPath();
      for (const lista of c.siluetas) {
        const h = casco(lista.map(p => { const w = modelo.localToWorld(p.clone()); w.set(w.x + dx, 0, w.z + dz); return pant(w); }));
        x.moveTo(...h[0]); for (const q of h.slice(1)) x.lineTo(...q); x.closePath();
      }
      x.fill();
    }
  });
  g.drawImage(sombra, 0, 0, W, H);

  const render3D = destino => {
    const visibles = [bufanda.visible, guitarra.visible];
    bufanda.visible = false; guitarra.visible = true;
    render.render(escena, ojo);
    destino.drawImage(render.domElement, 0, 0, W, H);
    [bufanda.visible, guitarra.visible] = visibles;
  };
  // cámara quieta y cuerdas en reposo: la guitarra se pinta una sola vez
  if (quieta && (acerca === 0 || acerca === 1)) g.drawImage(c.tabla(clave, render3D), 0, 0);
  else render3D(g);

  if (golpe > .05) { // las cuerdas vibran: estelas finas y arcos sobre las pastillas
    const a = Math.min(.85, golpe);
    g.save();
    for (let i = 0; i < 6; i++) {
      const x = .0246 - i * .00985, abre = .007 * golpe * Math.sin(t * 53 + i * 1.7);
      trazo([enModelo(x, .14, .05), enModelo(x + abre, .49, .056), enModelo(x, .84, .05)], `rgba(255,248,230,${a * .45})`, 1.3);
    }
    for (let i = 0; i < 3; i++) {
      const y = .17 + i * .07, z = .09 + i * .012;
      trazo([enModelo(-.07, y, z), enModelo(0, y + .02, z + .025), enModelo(.07, y, z)], `rgba(255,248,230,${a * .65})`, 2);
    }
    g.restore();
  }

  // matas al pie del canto que mira a la cámara: la asientan en el pasto sin taparla
  g.save(); g.lineCap = 'round';
  if (c.clave !== clave) { c.clave = clave; c.cascos = c.siluetas.map(lista => casco(lista.map(p => pant(modelo.localToWorld(p.clone()))))); }
  c.cascos.forEach((h, pieza) => {
    if (pieza === 3) return; // las llaves quedan despejadas
    const medio = h.reduce((a, q) => a + q[1], 0) / h.length;
    h.forEach((a, k) => {
      const b = h[(k + 1) % h.length], n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 22);
      for (let j = 0; j < n; j++) {
        const u = (j + .5) / n, px = a[0] + (b[0] - a[0]) * u, py = a[1] + (b[1] - a[1]) * u;
        if (b[0] >= a[0] || py < medio) continue; // solo el borde de abajo
        const r = pieza * 131 + k * 17 + j, tam = Math.max(5, (py - horizonte) * .06);
        for (let i = 0; i < 4; i++) {
          const bx = px + (ruido(r * 2.1 + i) - .5) * 20, alto = tam * (.35 + ruido(r * 4.7 + i) * .75);
          const m = (ruido(r * 5.9 + i) - .5) * alto + Math.sin(t * 1.8 + r + i) * 1.5;
          g.strokeStyle = ['#4f6b3f', '#6f8a4f', '#87a062', '#9fb07a'][i]; g.lineWidth = 2.2;
          g.beginPath(); g.moveTo(bx, py + 6); g.quadraticCurveTo(bx + m * .2, py + 6 - alto * .7, bx + m, py + 6 - alto); g.stroke();
        }
      }
    });
  });
  g.restore();

  // dejar todo como estaba para las demás escenas
  c.extras.visible = false;
  giro.rotation.copy(antesGiro);
  cuerdas.forEach(o => { o.position.x = o.userData.x; });
  guitarra.rotation.order = antes.orden;
  guitarra.rotation.copy(antes.rot);
  guitarra.position.copy(antes.pos);
  guitarra.scale.setScalar(antes.esc);
  modelo.position.y = antes.y;
}
