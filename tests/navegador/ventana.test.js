// PiPJ con un navegador de verdad: que el vídeo se vea siempre entero y que vuelva bien.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { preparar, abrir, cerrar, medidas, enteroYcentrado, espera, captura } = require('./entorno');

const prueba = (nombre, opciones, fn) => test(nombre, { timeout: 90000 }, async (t) => {
  const e = await preparar(opciones);
  t.after(e.cerrarTodo);
  await fn(e, t);
});

prueba('el siguiente vídeo no sale cortado aunque la web le pise las medidas', {}, async (e) => {
  await abrir(e);
  await enteroYcentrado(e, 'al abrir');
  for (const v of ['ancho', 'clasico', 'horizontal']) {
    await e.web(`siguiente('${v}')`);
    await espera(900);
    const m = await enteroYcentrado(e, `siguiente: ${v}`);
    assert.equal(m.video.src, v);
  }
});

prueba('ni con medidas en línea y !important, ni reponiendo los controles nativos', {}, async (e) => {
  await e.web('Object.assign(opciones, { importante: true, reponeControles: true })');
  await abrir(e);
  await e.web(`siguiente('ancho')`);
  await espera(900);
  await enteroYcentrado(e, 'con !important');
  await e.web(`(video.style.setProperty('transform', 'scale(2)', 'important'), video.style.setProperty('z-index', '99999', 'important'),
    video.style.setProperty('display', 'none', 'important'), video.hidden = true)`);
  await espera(700);
  await enteroYcentrado(e, 'con todo pisado');
  assert.equal(await e.web('video.controls'), true, 'PiPJ no toca los controles de la página');
  await captura(e, 'controles-nativos-tapados');
});

prueba('al cerrar, vuelve a su sitio con el estilo que la web tenga puesto ahora', {}, async (e) => {
  await abrir(e);
  await e.web(`siguiente('clasico')`);
  await espera(900);
  const antes = await e.web('video.style.cssText');
  await cerrar(e);
  const r = await e.web(`({ estilo: video.style.cssText, padre: video.parentElement.id, w: video.getBoundingClientRect().width,
    pausa: video.paused, hijos: document.getElementById('reproductor').childNodes.length })`);
  assert.deepEqual(r, { estilo: antes, padre: 'reproductor', w: 640, pausa: false, hijos: 1 });
});

prueba('velocidad, volumen y filtro siguen igual en el siguiente vídeo', {}, async (e) => {
  await e.web('opciones.reponeVelocidad = true');
  await abrir(e);
  for (const t of ['+', '+', 'ArrowDown', 'ArrowDown', 'd', 'd']) await e.ventana.keyboard.press(t);
  const estado = () => e.web(`(() => { const v = documentPictureInPicture.window.document.querySelector('video');
    const s = documentPictureInPicture.window.document.querySelector('#pipj').shadowRoot;
    return { vel: v.playbackRate, vol: v.volume, mudo: v.muted, filtro: [...s.querySelectorAll('div')].find((d) => d.style.transition.includes('opacity 0.15s') && d.style.background.startsWith('rgb(0, 0, 0)')).style.opacity }; })()`);
  const elegido = { vel: 1.5, vol: 0.9, mudo: false, filtro: '0.2' };
  assert.deepEqual(await estado(), elegido);
  await e.web(`siguiente('clasico')`);
  await espera(1500);
  assert.deepEqual(await estado(), elegido, 'mismo <video>');
  await e.web(`reproductorNuevo('ancho')`);
  await espera(2500);
  assert.equal((await medidas(e)).video.src, 'ancho');
  assert.deepEqual(await estado(), elegido, 'otro <video>');
});

prueba('la web hace otro <video>: la ventana lo sigue sin cerrarse', {}, async (e) => {
  await abrir(e);
  await e.web('(globalThis.viejo = video, 0)');
  await e.web(`reproductorNuevo('clasico')`);
  await espera(2000);
  let m = await enteroYcentrado(e, 'reproductor nuevo');
  assert.equal(m.video.src, 'clasico');
  assert.equal(m.videos, 1);
  assert.deepEqual(await e.web('({ pausa: viejo.paused, suelto: !viejo.isConnected })'), { pausa: true, suelto: true });

  // Y otra vez, para ver que las escuchas no se acumulan ni se quedan en el primero.
  await e.web(`reproductorNuevo('ancho')`);
  await espera(2000);
  m = await enteroYcentrado(e, 'segundo reproductor nuevo');
  assert.equal(m.video.src, 'ancho');
  await e.ventana.keyboard.press('k');
  await espera(300);
  assert.equal(await e.web('video.paused'), true, 'las teclas mandan sobre el nuevo');
  await cerrar(e);
  assert.equal(await e.web('video.parentElement.id'), 'reproductor');
});

prueba('la web deja el viejo parado y pone otro encima', {}, async (e) => {
  await abrir(e);
  // Terminado: se cambia y el viejo vuelve a su marca.
  await e.web(`(video.currentTime = 19.8, 0)`);
  await espera(700);
  await e.web(`(globalThis.otro = otroEncima('corto'), 0)`);
  await espera(1200);
  assert.equal((await medidas(e)).video.src, 'corto');
  assert.equal(await e.web('video.parentElement.id'), 'reproductor');
  // El corto se acaba y la web retoma el primero: la ventana vuelve con él.
  await espera(1500);
  await e.web(`(video.currentTime = 1, arrancar(video), 0)`);
  await espera(1500);
  assert.equal((await medidas(e)).video.src, 'horizontal');
  await enteroYcentrado(e, 'de vuelta al primero');
});

prueba('ni una miniatura, ni un anuncio corto, ni nada en pausa del usuario roban la ventana', {}, async (e) => {
  await abrir(e);
  await e.web(`(miniatura('clasico'), 0)`);
  await e.web(`(video.pause(), globalThis.anuncio = otroEncima('clasico'), 0)`); // 20 s encima del vídeo en pausa
  await espera(3000);
  assert.equal((await medidas(e)).video.src, 'horizontal', 'anuncio');
  await e.web(`(anuncio.remove(), arrancar(video), 0)`);
  await espera(500);
  await e.ventana.keyboard.press('k');
  await e.web(`(() => { const v = otroEncima('ancho'); v.style.cssText = ''; document.getElementById('lateral').append(v); arrancar(v); })()`);
  await espera(3000);
  assert.equal((await medidas(e)).video.src, 'horizontal', 'pausa del usuario');
});

prueba('la web recoloca su <video>: vuelve a la ventana y luego a su sitio nuevo', {}, async (e) => {
  await abrir(e);
  await e.web(`(document.getElementById('lateral').append(video), 0)`);
  await espera(500);
  await enteroYcentrado(e, 'recolocado');
  assert.equal(await e.web('video.paused'), false);
  await cerrar(e);
  assert.equal(await e.web('video.parentElement.id'), 'lateral');
  assert.equal(await e.web('video.paused'), false);
});

prueba('la web tira el vídeo mientras la ventana está abierta: al cerrar no queda sonando', {}, async (e) => {
  await abrir(e);
  await e.web(`(document.getElementById('reproductor').replaceChildren(), 0)`);
  await espera(500);
  assert.equal(await e.web('video.paused'), false, 'mientras no haya otro, sigue en la ventana');
  await cerrar(e);
  assert.deepEqual(await e.web('({ pausa: video.paused, suelto: !video.isConnected })'), { pausa: true, suelto: true });
});

prueba('abrir y cerrar varias veces seguidas', {}, async (e) => {
  for (let i = 0; i < 4; i++) {
    await abrir(e);
    await enteroYcentrado(e, `vuelta ${i}`);
    await cerrar(e);
  }
  // Sin esperar entre pulsaciones: no debe quedar nada a medias.
  for (let i = 0; i < 7; i++) await e.pag.keyboard.press('Alt+p');
  await espera(1500);
  if (await e.web('!!documentPictureInPicture.window')) await e.web('documentPictureInPicture.window.close()');
  await espera(500);
  assert.deepEqual(await e.web(`({ padre: video.parentElement.id, hijos: document.getElementById('reproductor').childNodes.length, pausa: video.paused })`),
    { padre: 'reproductor', hijos: 1, pausa: false });
  await abrir(e);
  await enteroYcentrado(e, 'después del aporreo');
});

prueba('un directo se ve, se marca como tal y no da errores', {}, async (e) => {
  await abrir(e);
  await e.web(`directo()`);
  await espera(900);
  await enteroYcentrado(e, 'directo');
  const texto = await e.web(`documentPictureInPicture.window.document.querySelector('#pipj').shadowRoot.textContent`);
  assert.match(texto, /EN DIRECTO/);
  await e.ventana.keyboard.press('ArrowRight');
  await cerrar(e);
});

prueba('la pestaña se recarga o se cierra con la ventana abierta: el fondo se entera', {}, async (e) => {
  const pip = () => e.fondo.evaluate(async () => (await chrome.storage.session.get('pip')).pip || null);
  await abrir(e);
  assert.ok(await pip());
  await e.pag.reload();
  await espera(800);
  assert.equal(await pip(), null, 'recarga');
  await abrir(e);
  assert.ok(await pip());
  await e.ctx.newPage();
  await e.pag.close();
  await espera(500);
  assert.equal(await pip(), null, 'pestaña cerrada');
});
