// Las 5 canciones en orden, dentro de la página con el reproductor de Spotify (iFrame API).
export const CANCIONES = [
  '3VTzavtCcqWUhcDOe9DVl8', // El abrazo
  '1ShyiEm2kD0XMA7fNhMIVk', // Vivo
  '1Tja3miBbbENpqIOAqGWXa', // Prófugos
  '5G4qc4G1dvOJxVN2SWpOvK', // Te llevo para que me lleves
  '2TeX8rhHEbWA5u3FZZAxBX', // Nothing's gonna hurt you baby
].map(id => 'spotify:track:' + id);

let control = null, pedido = false, actual = 0, ultima = 0, sonando = false, cambiando = false;

export function tocar() { // llamar desde el toque del usuario
  pedido = true;
  if (control && !sonando) control.play();
}
export const pausar = () => { if (sonando) control?.pause(); };
export const seguir = () => { if (pedido && !sonando) control?.resume(); };

window.onSpotifyIframeApiReady = api => {
  api.createController(document.getElementById('reproductor'), { uri: CANCIONES[0], width: '100%', height: 80 }, c => {
    control = c;
    c.addListener('ready', () => c.play()); // si el navegador lo permite, suena solo al abrir
    c.addListener('playback_update', ({ data: d }) => {
      sonando = !d.isPaused;
      const fin = d.duration > 0 && (d.position >= d.duration - 700 || (d.isPaused && d.position < 500 && ultima > d.duration - 2500));
      ultima = d.position;
      if (fin && !cambiando && actual < CANCIONES.length - 1) {
        cambiando = true;
        ultima = 0;
        c.loadUri(CANCIONES[++actual]);
        setTimeout(() => { c.play(); cambiando = false; }, 900);
      }
    });
  });
};
document.head.append(Object.assign(document.createElement('script'), { src: 'https://open.spotify.com/embed/iframe-api/v1', async: true }));
