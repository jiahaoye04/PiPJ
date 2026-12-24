// La chuleta de teclas: al lado del vídeo, sin moverlo, y con los atajos de la configuración.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { preparar, abrir, cerrar, medidas, enteroYcentrado, espera, hasta, cerca, captura, atajoGlobal, WINDOWS } = require('./entorno');

const prueba = (nombre, opciones, fn) => test(nombre, { timeout: 90000, skip: opciones.skip }, async (t) => {
  const e = await preparar(opciones);
  t.after(e.cerrarTodo);
  await fn(e, t);
});

const PANEL = `documentPictureInPicture.window.document.querySelector('#pipj').shadowRoot.querySelector('[data-pipj=chuleta]')`;
const texto = (e) => e.web(`${PANEL}?.innerText || ''`);
const panel = (e) => e.web(`(() => { const r = ${PANEL}?.getBoundingClientRect(); return r ? { x: r.x, w: r.width } : null; })()`);
const guardado = (e) => e.fondo.evaluate(() => chrome.storage.local.get(['anchoPip', 'areaPip']));

/** Dónde se ve el vídeo en la pantalla: es lo que no debe cambiar (salvo el redondeo a píxeles). */
const sitio = (m) => ({ x: m.fuera.x + m.caja.x, y: m.fuera.y, w: m.caja.w, h: m.caja.h });
const mismoSitio = (a, b, que) => assert.ok(['x', 'y', 'w', 'h'].every((k) => cerca(a[k], b[k], 2.5)), `${que}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`);

prueba('junto al borde derecho sale a la izquierda, y al cerrarla todo queda igual', { apoyo: true }, async (e) => {
  await abrir(e);
  const antes = await medidas(e), g = await guardado(e);
  for (const tecla of ['h', '?', 'h']) {
    await e.ventana.keyboard.press(tecla);
    await espera(900);
    const m = await enteroYcentrado(e, 'con chuleta');
    mismoSitio(sitio(antes), sitio(m), 'el vídeo no se mueve');
    assert.deepEqual(await panel(e), { x: 0, w: 240 });
    assert.ok(cerca(m.dentro.w, antes.dentro.w + 240));
    await captura(e, 'chuleta-izquierda');
    await e.ventana.keyboard.press(tecla);
    await espera(900);
    assert.deepEqual((await medidas(e)).fuera, antes.fuera, 'como estaba');
    assert.equal(await panel(e), null);
  }
  assert.deepEqual(await guardado(e), g, 'su ancho no cuenta como tamaño elegido');
});

prueba('con sitio a la derecha sale a la derecha', { apoyo: true }, async (e) => {
  await abrir(e);
  // Llevarla a la izquierda: se ensancha por ese lado y se encoge por el otro.
  await e.fondo.evaluate(async () => {
    enviarHost({ type: 'pip-tamano', mas: 600, ancla: 'derecha' });
    await new Promise((r) => setTimeout(r, 200));
    enviarHost({ type: 'pip-tamano', mas: -600, ancla: 'izquierda' });
  });
  await espera(900);
  const antes = await medidas(e);
  await e.ventana.keyboard.press('h');
  await espera(900);
  const m = await enteroYcentrado(e, 'con chuleta');
  mismoSitio(sitio(antes), sitio(m), 'el vídeo no se mueve');
  assert.deepEqual(await panel(e), { x: m.caja.w, w: 240 });
  await e.ventana.keyboard.press('h');
  await espera(900);
  assert.deepEqual((await medidas(e)).fuera, antes.fuera);
});

prueba('con la chuleta abierta, el siguiente vídeo y los tamaños rápidos no cuentan su ancho', { apoyo: true }, async (e) => {
  await abrir(e);
  const area0 = 480 * 270;
  await e.ventana.keyboard.press('h');
  await espera(900);
  await e.web(`siguiente('vertical')`);
  await espera(1800);
  let m = await enteroYcentrado(e, 'vertical con chuleta');
  assert.ok(Math.abs((m.caja.w / m.caja.h) / (270 / 480) - 1) < 0.012, JSON.stringify(m.caja));
  assert.ok(Math.abs(m.caja.w * m.caja.h / area0 - 1) < 0.03);
  assert.ok(cerca(m.dentro.w, m.caja.w + 240));
  await e.web(`siguiente('horizontal')`);
  await espera(1800);
  atajoGlobal(e, 'tam2');
  await espera(1200);
  m = await enteroYcentrado(e, 'tamaño 2 con chuleta');
  assert.ok(cerca(m.fuera.w - 240, m.pantalla.w * 0.33, 3), JSON.stringify(m));
  assert.ok(cerca((await guardado(e)).anchoPip, m.caja.w, 2));
  // Filtro: solo sobre el vídeo
  await e.ventana.keyboard.press('d');
  assert.ok(await e.web(`(() => { const c = documentPictureInPicture.window.document.querySelector('#pipj').shadowRoot.querySelector('[data-pipj=caja]');
    return !c.contains(${PANEL}) && getComputedStyle(c).overflow === 'hidden'; })()`));
  // Se cierra la ventana con la chuleta abierta: la siguiente no hereda su ancho
  await cerrar(e);
  await abrir(e);
  await espera(600);
  const otra = await medidas(e);
  assert.ok(cerca(otra.caja.w, m.caja.w, 3) && cerca(otra.caja.h, m.caja.h, 3), JSON.stringify([m.caja, otra.caja]));
});

prueba('sin programa de apoyo: encima junto al borde; al lado si cabe', {}, async (e) => {
  await abrir(e);
  const antes = await medidas(e);
  await e.ventana.keyboard.press('h');
  await espera(400);
  let m = await medidas(e);
  assert.deepEqual(m.fuera, antes.fuera, 'nada se mueve');
  assert.deepEqual(m.caja, antes.caja);
  assert.match(await texto(e), /El programa de apoyo no está conectado/);
  await captura(e, 'chuleta-encima');
  await e.ventana.keyboard.press('h');
  assert.equal(await panel(e), null);
  // La página puede correrla hacia la izquierda ensanchándola y encogiéndola
  await e.ventana.evaluate(() => resizeBy(300, 0));
  await espera(300);
  await e.ventana.evaluate(() => resizeBy(-300, 0));
  await espera(900);
  const corrida = await medidas(e);
  await e.ventana.keyboard.press('h');
  await espera(900);
  m = await enteroYcentrado(e, 'al lado sin programa de apoyo');
  mismoSitio(sitio(corrida), sitio(m), 'el vídeo no se mueve');
  assert.ok(cerca(m.dentro.w, corrida.dentro.w + 240));
  // Varias veces: el redondeo del navegador en pantallas escaladas no se acumula
  for (let i = 0; i < 7; i++) {
    await e.ventana.keyboard.press('h');
    await espera(700);
  }
  assert.equal(await panel(e), null);
  mismoSitio(sitio(corrida), sitio(await medidas(e)), 'como estaba tras abrirla y cerrarla cuatro veces');
});

prueba('con el programa de apoyo de la 2.1: encima, con bandas y sin errores', { apoyo: true, antiguo: '1', skip: WINDOWS }, async (e) => {
  await abrir(e);
  const antes = await medidas(e);
  await e.ventana.keyboard.press('h');
  await espera(400);
  assert.deepEqual((await medidas(e)).fuera, antes.fuera);
  assert.doesNotMatch(await texto(e), /no está conectado/, 'los atajos globales siguen valiendo');
  await e.ventana.keyboard.press('h');
  await e.web(`siguiente('vertical')`);
  await espera(1500);
  assert.deepEqual((await enteroYcentrado(e, 'vertical')).fuera, antes.fuera);
});

prueba('enseña los atajos de la configuración, no unos fijos', { apoyo: true, sync: { atajoVolMas: '', atajoTam1: 'Ctrl+Shift+F9', pasoSegundos: 10, tam2: 40 } }, async (e) => {
  await abrir(e);
  await e.ventana.keyboard.press('h');
  await espera(700);
  const lineas = async () => (await texto(e)).replace(/\n+/g, '|');
  let t = await lineas();
  assert.match(t, /En la ventana.*Desde cualquier programa.*Ratón/);
  assert.match(t, /Avanzar 10 s\|→\|L/);
  assert.match(t, /Tamaño 1 25 %\|Ctrl\+Shift\+F9/);
  assert.match(t, /Tamaño 2 40 %/);
  assert.doesNotMatch(t, /Ctrl\+Alt\+↑/, 'los desactivados no salen');
  assert.match(t, /Ctrl\+Alt\+↓/);
  assert.match(t, /Abrir \/ cerrar\|Alt\+P/);
  await e.fondo.evaluate(() => chrome.storage.sync.set({ atajoEsconder: 'Ctrl+Alt+F2', atajoPestana: '' }));
  await espera(400);
  t = await lineas();
  assert.match(t, /Ctrl\+Alt\+F2/, 'cambia con la ventana abierta');
  assert.doesNotMatch(t, /Abrir \/ cerrar/);
});

prueba('un atajo ocupado por otro programa sale con el motivo', { apoyo: true, ocupado: 'tam3', skip: WINDOWS }, async (e) => {
  await abrir(e);
  await e.ventana.keyboard.press('h');
  await espera(700);
  assert.match((await texto(e)).replace(/\n+/g, '|'), /Tamaño 3 50 %\|Ctrl\+Alt\+3\|Ocupado por otro programa/);
  assert.equal((await texto(e)).match(/Ocupado/g).length, 1);
});

prueba('el botón ? también la abre, y la rueda sobre ella no cambia el volumen', {}, async (e) => {
  await abrir(e);
  await e.ventana.mouse.move(200, 100);
  await e.ventana.locator('[data-pipj=boton-teclas]').click();
  await espera(400);
  assert.ok(await panel(e));
  const m = await medidas(e);
  await e.ventana.mouse.move(m.dentro.w - 60, 120);
  await e.ventana.mouse.wheel(0, 200);
  await espera(300);
  assert.equal(await e.web('video.volume'), 1);
  assert.ok(await e.web(`${PANEL}.scrollTop`) > 0);
  assert.equal(await e.web('video.paused'), false, 'el clic no llega al vídeo');
});

prueba('el aviso de la primera vez sale una sola vez', { local: { avisoTeclas: false } }, async (e) => {
  const osd = () => e.web(`[...documentPictureInPicture.window.document.querySelector('#pipj').shadowRoot.querySelectorAll('div')].some((d) => d.textContent === 'H: ver las teclas' && d.style.opacity === '1')`);
  await abrir(e);
  await hasta(osd, 'sale el aviso', 2000);
  await captura(e, 'aviso-primera-vez');
  await cerrar(e);
  await abrir(e);
  assert.equal(await osd(), false);
});
