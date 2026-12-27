// Las 5 canciones en orden, dentro de la página con el reproductor de Spotify (iFrame API).
// Durante el corto suena solo la primera ("El abrazo"): si se acaba antes (sin sesión, Spotify solo da un
// adelanto de 30 s) se repite. Con el corto terminado, cada canción que acaba da paso a la siguiente.
// La iFrame API no deja cambiar el volumen: las subidas y bajadas se cuidan en la mezcla de sonido.js.
export const CANCIONES = [
  '3VTzavtCcqWUhcDOe9DVl8', // El abrazo
  '1ShyiEm2kD0XMA7fNhMIVk', // Vivo
  '1Tja3miBbbENpqIOAqGWXa', // Prófugos
  '5G4qc4G1dvOJxVN2SWpOvK', // Te llevo para que me lleves
  '2TeX8rhHEbWA5u3FZZAxBX', // Nothing's gonna hurt you baby
].map(id => 'spotify:track:' + id);

const caja = document.getElementById('musica'), controles = document.getElementById('controles-musica');
const pausaMusica = document.getElementById('pausa-musica'), linea = document.getElementById('linea');
const acabado = () => document.body.classList.contains('fin'); // la clase la pone corto.js al llegar al final

let control = null, actual = 0, espera = 0;
let pedido = false, quiere = false, sonando = false; // pedido: ya se tocó "empezar"; quiere: debe estar sonando
let haSonado = false, armada = false, elegida = false; // armada: ya se la oyó avanzar, así que puede "acabarse"
let ultima = 0, largo = 0, salto = null, pausadaEn = 0;

const pintar = () => { pausaMusica.textContent = quiere ? '❚❚' : '▶'; };
const arrancar = () => haSonado ? control.resume() : control.play();

function ayuda(ver) { // si el navegador no la deja sonar, se muestra el reproductor para tocarlo a mano
  if (!pedido) return; // en la portada ya está a la vista
  caja.classList.toggle('oculto', !ver);
  caja.classList.toggle('ayuda', ver);
}
function vigilar() {
  clearTimeout(espera);
  espera = setTimeout(() => {
    if (!quiere || sonando) return;
    arrancar(); // segundo intento
    espera = setTimeout(() => ayuda(quiere && !sonando), 2500);
  }, 1500);
}
function cargar(i) {
  actual = i;
  ultima = largo = 0; salto = null; sonando = haSonado = armada = false;
  control.loadUri(CANCIONES[i]); // al cargar llega 'ready', que le da play
  vigilar();
}
function desdeCero() {
  ultima = 0; sonando = haSonado = armada = false;
  control.restart();
  vigilar();
}

export function tocar() { // desde el toque del usuario (empezar o repetir): "El abrazo" desde el principio
  pedido = quiere = true; elegida = false; salto = null; pintar();
  if (!control) return; // sonará al cargar el reproductor
  controles.hidden = false;
  if (actual) cargar(0);
  else if (haSonado) desdeCero(); // ya sonaba en la portada: vuelve a empezar junto con el corto
  else { control.play(); vigilar(); }
}
export function pausar() {
  quiere = false; pausadaEn = performance.now();
  clearTimeout(espera); ayuda(false); pintar();
  control?.pause();
}
export function seguir() {
  if (!pedido || quiere) return;
  quiere = true; pintar();
  if (!control) return;
  arrancar(); vigilar();
}

function saltar() { // lleva la canción al segundo pedido (el adelanto de 30 s va en bucle, como al sonar)
  let s = Math.floor(salto);
  if (largo > 5) s %= Math.floor(largo);
  salto = null; ultima = 0; armada = false;
  s ? control.seek(s) : control.restart();
  vigilar();
}
function mover(s) { // al soltar la barra de tiempo la canción va al mismo segundo que el corto
  if (!pedido || !control || s >= +linea.max) return;
  if (actual) {
    if (elegida) return; // la cambiaron a mano durante el corto: se respeta
    cargar(0); // se volvió al corto desde el final: regresa "El abrazo"
  }
  salto = s;
  if (sonando) saltar();
}

function alActualizar({ data: d }) {
  sonando = !d.isPaused;
  largo = d.duration / 1000 || largo;
  if (sonando) {
    if (pedido && !quiere) {
      if (performance.now() - pausadaEn < 3000) return control.pause(); // un play que venía en camino
      quiere = true; pintar(); // le dieron play desde el propio reproductor o desde el celular
    }
    haSonado = true; ayuda(false);
    if (d.position < d.duration - 3000) armada = true;
    if (salto !== null) return saltar();
  }
  // Acabó sola: llegó al final; o se detuvo y volvió al inicio; o se detuvo donde corta el adelanto de 30 s.
  const cortada = d.isPaused && (d.position < 500 ? ultima > Math.min(d.duration - 2500, 27000) : d.position > 28500 && d.position < 31000);
  const fin = armada && quiere && d.duration > 0 && (d.position >= d.duration - 700 || cortada);
  ultima = d.position;
  if (!fin) return;
  armada = false;
  if (!acabado()) desdeCero(); // a mitad del corto nunca se cambia de canción sola
  else if (actual < CANCIONES.length - 1) { elegida = false; cargar(actual + 1); }
  else { quiere = false; pausadaEn = performance.now(); pintar(); }
}

document.getElementById('siguiente').onclick = () => {
  if (!control) return;
  elegida = !acabado(); quiere = true; pintar();
  cargar((actual + 1) % CANCIONES.length); // después de la última vuelve a "El abrazo"
};
pausaMusica.onclick = () => quiere ? pausar() : seguir();
linea.addEventListener('change', () => mover(+linea.value));

window.onSpotifyIframeApiReady = api => {
  api.createController(document.getElementById('reproductor'), { uri: CANCIONES[0], width: '100%', height: 80 }, c => {
    control = c;
    c.addListener('ready', () => { if (!pedido || quiere) c.play(); }); // si el navegador lo permite, suena solo al abrir
    c.addListener('playback_update', alActualizar);
    if (pedido) { controles.hidden = false; vigilar(); } // tocaron "empezar" antes de que cargara
  });
};
document.head.append(Object.assign(document.createElement('script'), { src: 'https://open.spotify.com/embed/iframe-api/v1', async: true }));
