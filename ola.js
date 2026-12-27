// La chalina toma forma de ola, la envuelve y se hace ovillo. Todo es función de t.
// Coordenadas de mundo: suelo y=560, ella en x=cx. capa 1 = detrás de ella, capa 0 = delante.
import * as D from './dibujo.js?v=20';
const { clamp, tramo, suave, mezcla, ruido, curva, forma, ovalo, trazo } = D;

const N = 60, SUELO = 560;
const ROJO = '#B3202A', HONDO = '#7d151e', REVES = '#6a1424', TINTA = '#35101a', ORO = '#e2b45c', CREMA = '#f1dcc0';

// Catmull-Rom por una lista de puntos, u en 0..1
function spline(P, u) {
  const n = P.length - 1, i = Math.min(n - 1, Math.floor(u * n)), v = u * n - i;
  const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(n, i + 2)]];
  return [0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * v + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * v * v + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v ** 3));
}
const muestrear = P => Array.from({ length: N + 1 }, (_, i) => spline(P, i / N));

// la ola: borde de fuera (lomo, cresta, labio) y borde de dentro (cara cóncava), relativos a (cx, suelo)
const OLA_F = muestrear([[-352, 4], [-268, -36], [-204, -108], [-146, -196], [-62, -262], [42, -276], [128, -244], [170, -180], [162, -112], [120, -84]]);
const OLA_D = muestrear([[-66, 10], [-118, -28], [-134, -90], [-108, -156], [-50, -198], [24, -209], [78, -192], [106, -158], [103, -128], [78, -114]]);
// la ola cerrándose: el labio baja por delante y la abraza
const CIE_F = muestrear([[-290, 4], [-222, -40], [-170, -128], [-118, -216], [-28, -266], [72, -252], [134, -192], [146, -112], [114, -40], [56, 0]]);
const CIE_D = muestrear([[-50, 10], [-96, -30], [-110, -92], [-84, -164], [-30, -204], [38, -203], [78, -166], [86, -108], [66, -62], [22, -40]]);

// la cinta pequeña tal como está en t = 9.2 (misma ruta que paseo), para nacer desde ella
const sitio = s => curva(s, [[4.3, 1400, 200], [5, 800, 290], [5.6, 612, 372], [6.1, 606, 370], [6.45, 720, 300], [6.9, 628, 415], [7.25, 790, 330],
  [7.7, 350, 340], [8.2, 505, 455], [8.55, 545, 455], [9.15, 350, 545], [11, 350, 545]]);
let cintaBase;
function cinta0() {
  return cintaBase ??= (() => {
    const eje = muestrear(Array.from({ length: 7 }, (_, i) => {
      const s = 9.2 - i * .09, [x, y] = sitio(s);
      return [x + i * 16 + Math.sin(9.2 * 3 + i) * 14, y + Math.sin(9.2 * 4.2 - i * .9) * 26 + i * i * 1.1];
    }));
    const f = [], d = [];
    eje.forEach((p, i) => {
      const a = eje[Math.max(0, i - 1)], b = eje[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, w = 8 + 14 * Math.abs(Math.cos(i / N * 7 - 9.2 * 3.2));
      f.push([p[0] + nx * w, p[1] + ny * w]); d.push([p[0] - nx * w, p[1] - ny * w]);
    });
    return { f, d };
  })();
}

const entre = (a, b, k) => [mezcla(a[0], b[0], k), mezcla(a[1], b[1], k)];
// punto de la tela: i a lo largo, f a lo ancho (0 = borde de fuera)
const en = (F, Dn, i, f) => entre(F[i], Dn[i], f);
const linea = (F, Dn, f, a = 0, b = N) => Array.from({ length: b - a + 1 }, (_, j) => en(F, Dn, a + j, typeof f === 'function' ? f((a + j) / N) : f));
function relleno(pts, color) {
  g().fillStyle = color; g().beginPath(); pts.forEach((p, i) => i ? g().lineTo(...p) : g().moveTo(...p)); g().closePath(); g().fill();
}
const g = () => D.g;

// pliegue: franja de sombra o luz que nace y muere en punta a lo largo de la tela
function pliegue(F, Dn, a, b, f, ancho, color, onda = .03) {
  const i0 = Math.round(a * N), i1 = Math.round(b * N);
  const lado = s => u => clamp(f + Math.sin(u * 8 + f * 9) * onda + s * ancho / 2 * Math.sin(Math.PI * clamp((u - a) / (b - a))));
  relleno([...linea(F, Dn, lado(-1), i0, i1), ...linea(F, Dn, lado(1), i0, i1).reverse()], color);
}

// puntos del tejido: pequeñas "v" siguiendo el hilo
function tejido(F, Dn, color) {
  const c = g(); c.strokeStyle = color; c.lineWidth = 1.3; c.lineCap = c.lineJoin = 'round'; c.beginPath();
  for (let i = 2; i < N - 1; i += 2) for (let j = 0; j < 11; j++) {
    const f = (j + .5 + (i % 4 ? .25 : -.25)) / 11.2, p = en(F, Dn, i, f), q = en(F, Dn, i + 1, f);
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l;
    c.moveTo(p[0] - ty * 3, p[1] + tx * 3); c.lineTo(p[0] + tx * 4, p[1] + ty * 4); c.lineTo(p[0] + ty * 3, p[1] - tx * 3);
  }
  c.stroke();
}

// flecos anudados en un extremo recto de la tela
function flecos(F, Dn, extremo, largo, t) {
  const i = extremo ? N : 0, j = extremo ? N - 3 : 3, a = en(F, Dn, j, .5), b = en(F, Dn, i, .5);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
  const n = Math.max(5, Math.round(Math.hypot(F[i][0] - Dn[i][0], F[i][1] - Dn[i][1]) / 12));
  for (let k = 0; k < n; k++) {
    const p = en(F, Dn, i, (k + .5) / n), L = largo * (.75 + ruido(k * 5 + i) * .5), s = Math.sin(t * 5 + k * 1.3) * 3.5;
    const m = [p[0] + tx * L * .55 - ty * s, p[1] + ty * L * .55 + tx * s], q = [p[0] + tx * L - ty * s * 2, Math.min(SUELO + 8, p[1] + ty * L + L * .25)];
    trazo([p, m, q], TINTA, 5.2); trazo([p, m, q], k % 4 === 1 ? ORO : ROJO, 2.8);
    forma(ovalo(...entre(p, m, .5), 2.6, 2.6, 7), HONDO, { grosor: 1, tiembla: .2, id: k + i });
  }
}

function franja(F, Dn, u, color, ancho) { trazo(Array.from({ length: 9 }, (_, j) => en(F, Dn, Math.round(u * N), j / 8)), color, ancho); }

// un paño de la chalina entre dos bordes
function pano(F, Dn, t, { atras = false, vuelta = 1, detalle = 1 } = {}) {
  const c = g();
  const xs = [...F, ...Dn].map(p => p[0]), ys = [...F, ...Dn].map(p => p[1]);
  const d = c.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  d.addColorStop(0, atras ? '#7c1826' : '#d23b40'); d.addColorStop(.55, atras ? '#5c1020' : ROJO); d.addColorStop(1, atras ? '#48101c' : '#8a1722');
  const borde = [...F, ...[...Dn].reverse()];
  forma(borde, d, { linea: TINTA, grosor: 3, tiembla: .6, id: atras ? 720 : 710 });
  c.save(); c.globalAlpha *= detalle;
  // pliegues largos, como tela que se junta
  pliegue(F, Dn, .03, .86, .36, .17, 'rgba(74,6,22,.5)', .05);
  pliegue(F, Dn, .14, .97, .66, .2, 'rgba(74,6,22,.42)', .06);
  pliegue(F, Dn, .08, .78, .19, .12, 'rgba(255,128,108,.34)', .04);
  pliegue(F, Dn, .2, .92, .52, .09, 'rgba(255,128,108,.26)', .06);
  pliegue(F, Dn, 0, .52, .84, .13, 'rgba(255,128,108,.24)', .05);
  tejido(F, Dn, atras ? 'rgba(214,110,110,.22)' : 'rgba(255,176,150,.34)');
  for (const [f, a, b] of [[.43, .06, .7], [.73, .2, .94], [.27, .34, .9]]) trazo(linea(F, Dn, u => f + Math.sin(u * 8 + f * 9) * .05, Math.round(a * N), Math.round(b * N)), 'rgba(58,6,20,.6)', 1.7);
  // cenefa del borde: pespunte claro
  c.setLineDash([7, 7]); trazo(linea(F, Dn, .055, 1, N - 1), 'rgba(241,220,192,.7)', 1.8); c.setLineDash([]);
  // franjas solo cerca de los extremos (nada de anillos)
  for (const u of [.885, .075]) { franja(F, Dn, u, CREMA, 6); franja(F, Dn, u + (u > .5 ? .045 : -.035), ORO, 3); franja(F, Dn, u - (u > .5 ? .035 : -.035), HONDO, 8); }
  // el orillo se dobla y enseña el revés
  if (!atras && vuelta > 0) {
    const a = Math.round(.24 * N), b = Math.round(.82 * N);
    const dobla = u => 1 - .34 * vuelta * Math.sin(Math.PI * clamp((u - .24) / .58)) ** .8;
    const pts = linea(F, Dn, dobla, a, b);
    relleno([...pts, ...linea(F, Dn, 1, a, b).reverse()], REVES);
    for (let i = a + 3; i < b - 2; i += 3) trazo([en(F, Dn, i, mezcla(dobla(i / N), 1, .25)), en(F, Dn, i + 2, mezcla(dobla((i + 2) / N), 1, .8))], 'rgba(226,130,130,.3)', 1.4);
    trazo(pts, TINTA, 2.2);
    trazo(linea(F, Dn, u => dobla(u) - .035, a + 2, b - 2), 'rgba(255,170,150,.7)', 2.4);
  }
  c.restore();
}

/* ---------- vueltas: la chalina alrededor de ella y luego el ovillo ---------- */
// [x, y (desde el suelo), radio x, radio y, inclinación, ancho]
const ENVUELTA = [[0, -28, 68, 14, -.24, 60], [-2, -62, 58, 9, .4, 58], [2, -96, 52, 10, -.42, 56], [2, -134, 42, 9, .34, 48], [0, -54, 60, 16, -.6, 0], [0, -24, 56, 12, .2, 0], [0, -82, 52, 18, .7, 0], [0, -112, 48, 14, -.2, 0], [0, -70, 50, 16, .5, 0]];
const OVILLO = [[0, -42, 80, 24, -.16, 48], [4, -70, 84, 26, .44, 48], [-6, -98, 78, -14, -.46, 46], [0, -116, 60, -24, .14, 42], [0, -22, 58, 13, .18, 36], [-6, -78, 76, 32, 1.18, 34], [16, -76, 70, -30, -1.22, 40], [2, -56, 78, 18, -.36, 32], [14, -72, 66, 42, -1.25, 36]];
const R = 76, CY = -74;

// media vuelta de cinta plana; delante: th de 0 a π, detrás: de π a 2π
function vuelta([x, y, rx, ry, a, w], cx, delante, avance, id, atras) {
  if (w < 15 || avance < .34) return;
  w *= Math.min(1, avance * 1.5); // nace fina y se ensancha, sin palitos
  const c = Math.cos(a), s = Math.sin(a), M = 22;
  const pto = (i, f) => {
    const th = (delante ? 0 : Math.PI) + Math.PI * (i / M) * avance;
    const px = Math.cos(th) * rx, py = Math.sin(th) * ry + (f - .5) * w * (.9 + .1 * Math.sin(th * 3 + id));
    return [cx + x + px * c - py * s, SUELO + y + px * s + py * c];
  };
  const hilera = f => Array.from({ length: M + 1 }, (_, i) => pto(i, f));
  const F = hilera(0), Dn = hilera(1);
  forma([...F, ...[...Dn].reverse()], atras ? REVES : [ROJO, '#bd2830', '#a31c28'][id % 3], { linea: TINTA, grosor: 2.6, tiembla: .5, id: 740 + id });
  relleno([...hilera(.6), ...hilera(.95).reverse()], 'rgba(74,6,22,.38)');
  relleno([...hilera(.1), ...hilera(.3).reverse()], 'rgba(255,128,108,.3)');
  trazo(hilera(.48), 'rgba(58,6,20,.55)', 1.6);
  const k = g(); k.strokeStyle = 'rgba(255,176,150,.32)'; k.lineWidth = 1.2; k.beginPath();
  for (let i = 1; i < M; i++) for (const f of [.2, .42, .68, .85]) { const p = pto(i, f), q = pto(i + .35, f + .07), r = pto(i + .7, f); k.moveTo(...p); k.lineTo(...q); k.lineTo(...r); }
  k.stroke();
  k.setLineDash([5, 6]); trazo(hilera(.12), 'rgba(241,220,192,.65)', 1.5); k.setLineDash([]);
  if (delante && avance > .8 && (id === 1 || id === 7)) for (const [i, col, gr] of [[15, CREMA, 5], [17, ORO, 2.6]]) trazo([pto(i, .02), pto(i, .5), pto(i, .98)], col, gr);
}

const bulto = (cx, cy, r) => Array.from({ length: 36 }, (_, i) => {
  const a = i / 36 * 6.2832, q = r * (1 + .045 * Math.sin(i * 1.4) + .03 * Math.sin(i * 3.1));
  return [cx + Math.cos(a) * q * 1.04, cy + Math.sin(a) * q * .97];
});

// cabo suelto con flecos que asoma del ovillo
function cabo(P, anchoA, anchoB, t) {
  const eje = muestrear(P), F = [], Dn = [];
  eje.forEach((p, i) => {
    const a = eje[Math.max(0, i - 1)], b = eje[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, w = mezcla(anchoA, anchoB, i / N) / 2;
    F.push([p[0] + nx * w, p[1] + ny * w]); Dn.push([p[0] - nx * w, p[1] - ny * w]);
  });
  forma([...F, ...[...Dn].reverse()], ROJO, { linea: TINTA, grosor: 2.6, tiembla: .5, id: 790 });
  pliegue(F, Dn, 0, 1, .66, .36, 'rgba(74,6,22,.4)');
  pliegue(F, Dn, 0, 1, .24, .22, 'rgba(255,128,108,.3)');
  tejido(F, Dn, 'rgba(255,176,150,.16)');
  franja(F, Dn, .8, CREMA, 5); franja(F, Dn, .9, ORO, 2.5);
  flecos(F, Dn, true, 17, t);
}

export function ola(t, cx, capa = 0) {
  if (t < 9.2) return; // hasta aquí se ve la cinta pequeña
  const crece = tramo(t, 9.2, 9.75), cierra = suave(tramo(t, 9.76, 10.08));
  const recoge = suave(tramo(t, 10.04, 10.3)), bola = suave(tramo(t, 10.2, 10.48)), rueda = suave(tramo(t, 10.42, 10.75));

  if (recoge < 1) { // la ola
    const base = cinta0();
    const armar = (A, C, lado) => A.map((p, i) => {
      const u = i / N, k = suave(clamp(crece * 1.35 - u * .35));
      let q = entre(p, C[i], cierra);
      const mar = Math.sin(t * 6 - u * 9 + lado) * 5 * Math.sin(Math.PI * u);
      q = [cx + q[0] + mar * .6, SUELO + q[1] + mar];
      q = entre(base[lado ? 'd' : 'f'][i], q, k);
      return entre(q, [cx + (q[0] - cx) * .34, SUELO - 80 + (q[1] - SUELO + 80) * .42], recoge);
    });
    const F = armar(OLA_F, CIE_F, 0), Dn = armar(OLA_D, CIE_D, 1);
    if (capa) { // segundo paño detrás, por el revés: asoma sobre la cresta
      const sale = suave(tramo(crece, .35, 1)) * (1 - recoge);
      if (sale > 0) {
        const lejos = (L, e) => L.map((p, i) => {
          const u = i / N, x = cx + (p[0] - cx) * e - 6, y = SUELO + (p[1] - SUELO) * e + Math.sin(t * 5 - u * 8) * 5;
          return entre(p, [x, y], sale);
        });
        const Fa = lejos(F, 1.065), Da = lejos(Dn, .9);
        pano(Fa, Da, t, { atras: true });
        flecos(Fa, Da, true, 16 * sale, t + 1);
      }
    } else {
      pano(F, Dn, t, { vuelta: suave(tramo(crece, .45, 1)), detalle: tramo(crece, 0, .45) });
      flecos(F, Dn, false, mezcla(4, 20, crece) * (1 - recoge), t);
      flecos(F, Dn, true, mezcla(6, 25, crece) * (1 - recoge), t);
      const salta = tramo(crece, .6, 1) * (1 - recoge); // hebras sueltas, como espuma
      for (let i = 0; i < 9 && salta > 0; i++) {
        const p = F[24 + i * 4], u = (t * 1.6 + ruido(i * 3)) % 1;
        const x = p[0] + 10 + ruido(i) * 16 + u * 20, y = p[1] - 8 - ruido(i + 4) * 16 + u * u * 22;
        g().save(); g().globalAlpha = salta * (1 - u);
        trazo([[x, y], [x + 5, y - 3], [x + 11, y + 1]], i % 3 ? ROJO : ORO, 2.6); g().restore();
      }
    }
  }

  // las vueltas que la envuelven y se aprietan en ovillo
  const aparece = tramo(t, 9.9, 10.22);
  if (aparece <= 0) return;
  const lista = ENVUELTA.map((v, i) => v.map((n, j) => mezcla(n, OVILLO[i][j], bola)));
  const salto = t > 10.45 ? Math.exp(-(t - 10.45) * 9) * Math.sin((t - 10.45) * 24) : 0;
  const c = g(), oy = SUELO + CY;
  const lleno = suave(tramo(t, 10.22, 10.42));
  const aplasta = () => { c.translate(cx, SUELO); c.scale(1 + salto * .1, 1 - salto * .12); c.translate(-cx, -SUELO); };
  const rodar = () => { c.translate(cx, oy); c.rotate(rueda * .28); c.translate(-cx, -oy); };
  const av = i => suave(clamp(aparece * 2.25 - i * .15));
  c.save(); aplasta();
  if (capa) {
    if (bola < .7) { rodar(); lista.forEach((v, i) => vuelta(v, cx, false, av(i), i, true)); }
  } else {
    if (lleno > 0) { // cabos sueltos y el corazón del ovillo
      cabo([[cx + 36, SUELO - 24], [cx + 70, SUELO - 6], [cx + mezcla(78, 108, lleno), SUELO - 9], [cx + mezcla(90, 138, lleno), SUELO - 4]], 36, 48, t);
      cabo([[cx - 34, SUELO - 126], [cx - 72, SUELO - 140], [cx - 92, SUELO - 112], [cx - 96, SUELO - 80 + 5 * Math.sin(t * 6)]], 28, 40, t);
    }
    rodar();
    const orilla = bulto(cx, oy, R * mezcla(.75, 1, lleno));
    if (lleno > 0) {
      c.save(); c.globalAlpha = lleno;
      forma(orilla, '#8e1723', { linea: TINTA, grosor: 3, tiembla: .6, id: 770 });
      c.restore();
    }
    c.save();
    if (bola > 0) { c.beginPath(); bulto(cx, oy, mezcla(220, R + 1, bola)).forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.clip(); }
    lista.forEach((v, i) => vuelta(v, cx, true, av(i), i, false));
    if (bola > .5) { // volumen redondo
      const d = c.createRadialGradient(cx - 24, oy - 28, 10, cx, oy, R + 8);
      d.addColorStop(0, `rgba(255,190,150,${.2 * bola})`); d.addColorStop(.55, 'rgba(0,0,0,0)'); d.addColorStop(1, `rgba(46,4,18,${.45 * bola})`);
      c.fillStyle = d; c.fillRect(cx - R - 12, oy - R - 12, R * 2 + 24, R * 2 + 24);
    }
    c.restore();
    if (bola > .85) forma(orilla, null, { linea: TINTA, grosor: 3, tiembla: 1.4, id: 780 });
  }
  c.restore();
}
