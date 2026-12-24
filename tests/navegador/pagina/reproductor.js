// Reproductor de mentira: hace con su <video> las mismas faenas que las webs reales.
// Con cada vídeo reescribe su estilo en píxeles, repone su velocidad o lo cambia por otro.

const caja = document.getElementById('reproductor');
let video = null;

const opciones = {
  importante: false,       // escribe las medidas con !important
  reponeVelocidad: false,  // pone 1x con cada vídeo
  reponeControles: false   // vuelve a poner los controles nativos
};

function medir(v) {
  // Como YouTube: ancho, alto y posición en píxeles, a la medida del hueco de la página.
  const r = v.videoWidth / v.videoHeight;
  const w = Math.round(Math.min(854, 480 * r)), h = Math.round(w / r);
  const prioridad = opciones.importante ? 'important' : '';
  v.style.setProperty('width', w + 'px', prioridad);
  v.style.setProperty('height', h + 'px', prioridad);
  v.style.setProperty('left', Math.round((640 - w) / 2) + 'px', prioridad);
  v.style.setProperty('top', '0px', prioridad);
}

function crear(nombre, extra = {}) {
  const v = document.createElement('video');
  v.playsInline = true;
  Object.assign(v, extra);
  v.addEventListener('loadedmetadata', () => {
    medir(v);
    if (opciones.reponeVelocidad) { v.playbackRate = 1; setTimeout(() => { v.playbackRate = 1; }, 300); }
    if (opciones.reponeControles) v.controls = true;
  });
  v.src = `videos/${nombre}.webm`;
  return v;
}

const arrancar = (v) => v.play().catch((e) => console.log('play: ' + e.name));

// Lo normal: el mismo <video> con otra fuente.
function siguiente(nombre) {
  video.src = `videos/${nombre}.webm`;
  arrancar(video);
}

// La web deja el viejo donde está y pone otro encima.
function otroEncima(nombre, extra) {
  const v = crear(nombre, extra);
  caja.append(v);
  arrancar(v);
  return v;
}

// La web tira todo el reproductor y hace otro.
function reproductorNuevo(nombre) {
  caja.replaceChildren();
  video = crear(nombre);
  caja.append(video);
  arrancar(video);
}

// Una miniatura que se reproduce sola al lado.
function miniatura(nombre) {
  const v = crear(nombre, { muted: true, loop: true });
  document.getElementById('lateral').append(v);
  v.addEventListener('loadedmetadata', () => { v.style.width = '240px'; v.style.height = '135px'; });
  arrancar(v);
  return v;
}

// Un directo: fuente por MediaSource con duración infinita.
async function directo(nombre) {
  const datos = await (await fetch(`videos/${nombre}.webm`)).arrayBuffer();
  const ms = new MediaSource();
  video.src = URL.createObjectURL(ms);
  await new Promise((r) => ms.addEventListener('sourceopen', r, { once: true }));
  const sb = ms.addSourceBuffer('video/webm; codecs="vp8,opus"');
  sb.appendBuffer(datos);
  await new Promise((r) => sb.addEventListener('updateend', r, { once: true }));
  ms.duration = Infinity;
  arrancar(video);
}

video = crear(new URLSearchParams(location.search).get('v') || 'horizontal');
caja.append(video);
arrancar(video);
