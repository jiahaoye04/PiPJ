// Lo común de las pruebas con navegador: servidor local, Chromium con la extensión
// cargada de verdad y el programa de apoyo (el real en Windows, uno de mentira en Linux).

const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..', '..');
// PIPJ_EXTENSION permite pasar las mismas pruebas a otra versión (la 2.1.0, por ejemplo).
const EXTENSION = path.resolve(process.env.PIPJ_EXTENSION || path.join(RAIZ, 'extension'));
const CAPTURAS = process.env.PIPJ_CAPTURAS || '';
const WINDOWS = process.platform === 'win32';
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webm': 'video/webm' };

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Repite `fn` hasta que devuelva algo cierto; si no llega, falla con `que` y lo último visto. */
async function hasta(fn, que, ms = 6000) {
  const fin = Date.now() + ms;
  let ultimo;
  do {
    ultimo = await fn();
    if (ultimo) return ultimo;
    await espera(80);
  } while (Date.now() < fin);
  assert.fail(`No ha llegado a pasar: ${typeof que === 'function' ? que() : que}`);
}

function servidor() {
  const srv = http.createServer((q, r) => {
    const ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const base = ruta.startsWith('/videos/') ? __dirname : path.join(__dirname, 'pagina');
    const fichero = path.join(base, ruta === '/' ? 'index.html' : ruta);
    if (!fichero.startsWith(base) || !fs.existsSync(fichero) || !fs.statSync(fichero).isFile()) {
      r.writeHead(404).end();
      return;
    }
    const datos = fs.readFileSync(fichero);
    const cab = {
      'content-type': TIPOS[path.extname(fichero)] || 'application/octet-stream',
      'accept-ranges': 'bytes',
      // Como las webs grandes: una política que prohíbe los estilos de fuera.
      'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:"
    };
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
    if (!m) { r.writeHead(200, cab).end(datos); return; }
    const a = +m[1], b = m[2] ? +m[2] : datos.length - 1;
    r.writeHead(206, { ...cab, 'content-range': `bytes ${a}-${b}/${datos.length}` }).end(datos.subarray(a, b + 1));
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

/** Mata solo el navegador de esta prueba: el que usa su carpeta de perfil temporal. */
function matar(perfil) {
  if (WINDOWS) {
    spawnSync('powershell', ['-NoProfile', '-Command',
      `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${path.basename(perfil)}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`]);
  } else spawnSync('pkill', ['-9', '-f', perfil]);
}

/** Abre el navegador con PiPJ y la página de pruebas. */
async function preparar({ apoyo = false, ocupado = '', antiguo = '', video = 'horizontal', args = [], local = {}, sync = {} } = {}) {
  const srv = await servidor();
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'pipj-'));
  const ordenes = path.join(perfil, 'ordenes');
  if (apoyo) ponerApoyo(perfil, ordenes); else quitarApoyo();
  const ctx = await chromium.launchPersistentContext(perfil, {
    headless: false,
    viewport: null,
    env: { ...process.env, PIPJ_ORDENES: ordenes, PIPJ_OCUPADO: ocupado, PIPJ_ANTIGUO: antiguo },
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`,
      '--autoplay-policy=no-user-gesture-required', ...args]
  });
  const fondo = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  // Por defecto, sin el aviso de la primera vez y con los controles ocultándose enseguida.
  await fondo.evaluate(([l, s]) => Promise.all([chrome.storage.local.set(l), chrome.storage.sync.set(s)]),
    [{ avisoTeclas: true, ...local }, { ocultarControlesMs: 500, ...sync }]);
  if (apoyo) {
    await hasta(() => fondo.evaluate(async () => (await chrome.storage.session.get('hostEstado')).hostEstado?.conectado),
      'el programa de apoyo se conecta', 15000);
  }
  const pag = ctx.pages()[0];
  const url = `http://127.0.0.1:${srv.address().port}/`;
  await pag.goto(`${url}?v=${video}`);
  const e = { ctx, pag, fondo, srv, perfil, ordenes, url, ventana: null };

  // Lo que hace la web, sin gesto del usuario (el evaluate de Playwright sí lo simula).
  const cdp = await ctx.newCDPSession(pag);
  e.web = async (codigo) => {
    const r = await cdp.send('Runtime.evaluate', { expression: `(async () => { return ${codigo} })()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  e.cerrarTodo = async () => {
    // Si la página se ha quedado bloqueada, cerrar por las buenas no termina nunca
    const cerrado = await Promise.race([ctx.close().then(() => true, () => true), espera(15000)]);
    if (!cerrado) {
      console.error('El navegador no se cerraba: se ha cortado por las malas.');
      matar(perfil);
    }
    srv.closeAllConnections();
    srv.close();
    if (apoyo) quitarApoyo();
    fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  await hasta(() => e.web('!video.paused && video.videoWidth > 0'), 'el vídeo de la página arranca');
  return e;
}

/** Alt+P en la pestaña, y espera a que la ventana esté lista. */
async function abrir(e) {
  const nueva = e.ctx.waitForEvent('page', { timeout: 8000 });
  await e.pag.keyboard.press('Alt+p');
  e.ventana = await nueva;
  await hasta(() => e.web('!!documentPictureInPicture.window?.document.querySelector("video")'), 'el vídeo está en la ventana');
  await espera(700);
}

async function cerrar(e) {
  await e.ventana.keyboard.press('Alt+p').catch(() => {}); // la ventana se va a mitad de la pulsación
  await hasta(() => e.web('!documentPictureInPicture.window'), 'la ventana se cierra');
  await espera(200);
}

/** Medidas de la ventana, del hueco del vídeo y del propio vídeo. */
const medidas = (e) => e.web(`(() => {
  const w = documentPictureInPicture.window;
  if (!w) return null;
  const v = w.document.querySelector('video');
  const c = w.document.querySelector('#pipj')?.shadowRoot?.querySelector('[data-pipj=caja]');
  const rect = (r) => ({ x: r.x, y: r.y, w: r.width, h: r.height });
  return {
    dentro: { w: w.innerWidth, h: w.innerHeight }, fuera: { x: w.screenX, y: w.screenY, w: w.outerWidth, h: w.outerHeight },
    pantalla: { w: w.screen.availWidth, h: w.screen.availHeight },
    caja: c ? rect(c.getBoundingClientRect()) : { x: 0, y: 0, w: w.innerWidth, h: w.innerHeight },
    video: v && { ...rect(v.getBoundingClientRect()), ajuste: w.getComputedStyle(v).objectFit, vw: v.videoWidth, vh: v.videoHeight,
      src: (v.currentSrc.match(/(\\w+)\\.webm/) || [])[1] || v.currentSrc.slice(0, 5) },
    videos: w.document.querySelectorAll('video').length
  };
})()`);

const cerca = (a, b, t = 1.5) => Math.abs(a - b) <= t;

/** El vídeo ocupa justo su hueco y se ve entero: por medidas y mirando los colores de sus bordes. */
async function enteroYcentrado(e, que = '') {
  const m = await medidas(e);
  assert.ok(m?.video, `${que}: no hay vídeo en la ventana`);
  assert.ok(cerca(m.video.x, m.caja.x) && cerca(m.video.y, m.caja.y) && cerca(m.video.w, m.caja.w) && cerca(m.video.h, m.caja.h),
    `${que}: el vídeo no ocupa su hueco: ${JSON.stringify(m)}`);
  assert.equal(m.video.ajuste, 'contain', que);

  const esc = Math.min(m.caja.w / m.video.vw, m.caja.h / m.video.vh);
  const w = m.video.vw * esc, h = m.video.vh * esc;
  const x = m.caja.x + (m.caja.w - w) / 2, y = m.caja.y + (m.caja.h - h) / 2;
  const d = 12 * esc; // los vídeos de prueba llevan un marco de 24 px, de un color por lado
  const puntos = { rojo: [x + d, y + h / 2], verde: [x + w - d, y + h / 2], azul: [x + w / 2, y + d], amarillo: [x + w / 2, y + h - d] };
  const mal = await hasta(async () => {
    const c = await colores(e, puntos);
    const v = {
      rojo: c.rojo[0] > 150 && c.rojo[1] < 90 && c.rojo[2] < 90,
      verde: c.verde[1] > 150 && c.verde[0] < 90 && c.verde[2] < 90,
      azul: c.azul[2] > 150 && c.azul[0] < 90 && c.azul[1] < 90,
      amarillo: c.amarillo[0] > 150 && c.amarillo[1] > 150 && c.amarillo[2] < 90
    };
    return Object.values(v).every(Boolean) || null;
  }, `${que}: se ven los cuatro bordes del vídeo`, 5000);
  return mal && m;
}

async function foto(e) {
  if (!e.ventana.__cdp) e.ventana.__cdp = await e.ctx.newCDPSession(e.ventana);
  return (await e.ventana.__cdp.send('Page.captureScreenshot', { format: 'png' })).data;
}

async function colores(e, puntos) {
  const png = await foto(e);
  return e.fondo.evaluate(async ([b64, puntos, ancho]) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const img = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
    g.drawImage(img, 0, 0);
    const k = img.width / ancho;
    return Object.fromEntries(Object.entries(puntos).map(([n, [x, y]]) => [n, [...g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data]]));
  }, [png, puntos, await e.web('documentPictureInPicture.window.innerWidth')]);
}

async function captura(e, nombre) {
  if (!CAPTURAS) return;
  fs.mkdirSync(CAPTURAS, { recursive: true });
  fs.writeFileSync(path.join(CAPTURAS, `${nombre}.png`), Buffer.from(await foto(e), 'base64'));
}

// ---------- Programa de apoyo ----------

const ID = 'com.jiahao.pipj';
// Chromium y Chrome de pruebas miran en sitios distintos; se apunta en los dos.
const CLAVES = ['Chromium', 'Google\\Chrome', 'Google\\Chrome for Testing'].map((n) => `HKCU\\Software\\${n}\\NativeMessagingHosts\\${ID}`);

function ponerApoyo(perfil) {
  const carpeta = path.join(perfil, 'apoyo');
  fs.mkdirSync(carpeta, { recursive: true });
  const manif = JSON.parse(fs.readFileSync(path.join(RAIZ, 'host', `${ID}.json`), 'utf8'));
  if (WINDOWS) {
    // El programa real, con un lanzador como el que escribe instalar.bat.
    const python = spawnSync('python', ['-c', 'import sys;print(sys.executable)'], { encoding: 'utf8' }).stdout.trim();
    manif.path = path.join(carpeta, 'pipj_host.bat');
    fs.writeFileSync(manif.path, `@echo off\r\n"${python}" -u "${path.join(RAIZ, 'host', 'pipj_host.py')}" %*\r\n`);
    const fichero = path.join(carpeta, `${ID}.json`);
    fs.writeFileSync(fichero, JSON.stringify(manif));
    for (const c of CLAVES) spawnSync('reg', ['add', c, '/ve', '/t', 'REG_SZ', '/d', fichero, '/f']);
  } else {
    manif.path = path.join(carpeta, 'apoyo.sh');
    fs.writeFileSync(manif.path, `#!/bin/sh\nexec python3 -u "${path.join(__dirname, 'apoyo_linux.py')}" "$@"\n`, { mode: 0o755 });
    const dir = path.join(perfil, 'NativeMessagingHosts');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${ID}.json`), JSON.stringify(manif));
  }
}

function quitarApoyo() {
  if (WINDOWS) for (const c of CLAVES) spawnSync('reg', ['delete', c, '/f']);
}

/** Pulsa un atajo global: con el teclado en Windows, con un fichero de órdenes en Linux. */
function atajoGlobal(e, accion) {
  if (WINDOWS) {
    const r = spawnSync('python', [path.join(__dirname, 'pulsar.py'), accion], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  } else {
    fs.appendFileSync(e.ordenes, accion + '\n');
  }
}

module.exports = { RAIZ, EXTENSION, WINDOWS, espera, hasta, preparar, abrir, cerrar, medidas, cerca, enteroYcentrado, captura, colores, atajoGlobal };
