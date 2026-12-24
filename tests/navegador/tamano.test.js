// La ventana toma la proporción de cada vídeo. Con el programa de apoyo real en Windows y con
// uno de mentira en Linux, que comparte las cuentas y la conversación con la extensión.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { preparar, abrir, cerrar, medidas, enteroYcentrado, espera, hasta, cerca, captura, atajoGlobal, WINDOWS } = require('./entorno');

const prueba = (nombre, opciones, fn) => test(nombre, { timeout: 90000, skip: opciones.skip }, async (t) => {
  const e = await preparar(opciones);
  t.after(e.cerrarTodo);
  await fn(e, t);
});

const ratio = (m) => m.caja.w / m.caja.h;
const area = (m) => m.caja.w * m.caja.h;
const guardado = (e) => e.fondo.evaluate(() => chrome.storage.local.get(['anchoPip', 'areaPip']));

function dentroDePantalla(m) {
  assert.ok(m.fuera.x >= -1 && m.fuera.y >= -1 && m.fuera.x + m.fuera.w <= m.pantalla.w + 1 && m.fuera.y + m.fuera.h <= m.pantalla.h + 1,
    `se sale de la pantalla: ${JSON.stringify(m)}`);
}

/** Cambia de vídeo y espera a que la ventana tome su proporción. */
async function pasarA(e, video, r) {
  await e.web(`siguiente('${video}')`);
  let m;
  await hasta(async () => { m = await medidas(e); return m.video.src === video && Math.abs(ratio(m) / r - 1) < 0.012; },
    () => `la ventana toma la proporción de ${video}: ${JSON.stringify(m)}`);
  await espera(600);
  m = await enteroYcentrado(e, video);
  dentroDePantalla(m);
  return m;
}

const R = { horizontal: 854 / 480, vertical: 270 / 480, clasico: 640 / 480, ancho: 854 / 366 };

prueba('cada vídeo da su forma a la ventana, sin encoger ni crecer y sin moverse de su esquina', { apoyo: true }, async (e) => {
  await abrir(e);
  const m0 = await medidas(e);
  const antes = await guardado(e);
  for (const v of ['vertical', 'clasico', 'ancho', 'vertical', 'horizontal']) {
    const m = await pasarA(e, v, R[v]);
    await captura(e, `forma-${v}`);
    assert.ok(Math.abs(area(m) / area(m0) - 1) < 0.03, `${v}: el área pasa de ${area(m0)} a ${area(m)}`);
    assert.ok(cerca(m.fuera.x + m.fuera.w, m0.fuera.x + m0.fuera.w, 2) && cerca(m.fuera.y + m.fuera.h, m0.fuera.y + m0.fuera.h, 2), `${v}: la esquina se mueve`);
  }
  const m = await medidas(e);
  assert.ok(cerca(m.caja.w, m0.caja.w, 2) && cerca(m.caja.h, m0.caja.h, 2), 'al volver al primero, la ventana es la del principio');
  assert.deepEqual(await guardado(e), antes, 'un ajuste automático no cuenta como tamaño elegido');
});

prueba('los tamaños rápidos usan la proporción del vídeo y cuentan como elegidos', { apoyo: true }, async (e) => {
  await abrir(e);
  atajoGlobal(e, 'tam2');
  await hasta(async () => cerca((await medidas(e)).fuera.w, (await medidas(e)).pantalla.w * 0.33, 3), 'tamaño 2');
  await espera(700);
  let m = await enteroYcentrado(e, 'tamaño 2');
  assert.ok(Math.abs(ratio(m) / R.horizontal - 1) < 0.012, 'sin bandas');
  const elegida = area(m);
  assert.ok(Math.abs((await guardado(e)).areaPip / elegida - 1) < 0.02);
  m = await pasarA(e, 'vertical', R.vertical);
  const minima = 240 * 240 / R.vertical; // el navegador no baja de 240 px de ancho
  assert.ok(Math.abs(area(m) / Math.max(elegida, minima) - 1) < 0.03, 'conserva el área del tamaño rápido');
  atajoGlobal(e, 'tam3');
  await espera(1200);
  m = await enteroYcentrado(e, 'tamaño 3 vertical');
  dentroDePantalla(m);
  assert.ok(Math.abs(ratio(m) / R.vertical - 1) < 0.012, 'sin bandas en vertical');
});

prueba('escondida, se ajusta sin mostrarse', { apoyo: true }, async (e) => {
  await abrir(e);
  atajoGlobal(e, 'esconder');
  await espera(600);
  await e.web(`siguiente('vertical')`);
  await espera(1800);
  atajoGlobal(e, 'esconder');
  await espera(900);
  const m = await enteroYcentrado(e, 'al volver a mostrarla');
  assert.ok(Math.abs(ratio(m) / R.vertical - 1) < 0.012);
});

prueba('un corte de menos de medio segundo no mueve la ventana', { apoyo: true }, async (e) => {
  await abrir(e);
  const m0 = await medidas(e);
  await e.web(`(globalThis.cambios = 0, documentPictureInPicture.window.addEventListener('resize', () => { cambios++; }), siguiente('vertical'), 0)`);
  await espera(300);
  await e.web(`siguiente('horizontal')`);
  await espera(1500);
  assert.equal(await e.web('cambios'), 0);
  assert.deepEqual((await medidas(e)).fuera, m0.fuera);
});

prueba('se abre ya con la forma del vídeo y con el área guardada', { apoyo: true, video: 'vertical', local: { areaPip: 320 * 180 * 2 } }, async (e) => {
  await abrir(e);
  await espera(500);
  const m = await enteroYcentrado(e, 'abierta en vertical');
  assert.ok(Math.abs(ratio(m) / R.vertical - 1) < 0.012);
  assert.ok(Math.abs(area(m) / (320 * 180 * 2) - 1) < 0.03);
  // Tras ajustarse a otra forma, la siguiente apertura no hereda la anterior.
  await pasarA(e, 'horizontal', R.horizontal);
  await cerrar(e);
  await e.web(`siguiente('vertical')`);
  await espera(600);
  await abrir(e);
  await espera(600);
  assert.ok(Math.abs(ratio(await enteroYcentrado(e, 'reabierta')) / R.vertical - 1) < 0.012);
});

prueba('quien viene de la 2.1 conserva su ancho', { local: { anchoPip: 640 } }, async (e) => {
  await abrir(e);
  const m = await medidas(e);
  assert.ok(cerca(m.caja.w, 640, 2) && cerca(m.caja.h, 360, 2), JSON.stringify(m.caja));
});

prueba('sin programa de apoyo: entero, centrado y con bandas, sin errores', {}, async (e) => {
  const errores = [];
  e.pag.on('pageerror', (x) => errores.push(String(x)));
  await abrir(e);
  const m0 = await medidas(e);
  for (const v of ['vertical', 'ancho']) {
    await e.web(`siguiente('${v}')`);
    await espera(1200);
    const m = await enteroYcentrado(e, v);
    assert.deepEqual(m.fuera, m0.fuera);
  }
  await captura(e, 'bandas');
  assert.deepEqual(errores, []);
});

// En Windows, el workflow pasa todas las pruebas con la escala de verdad.
prueba('con la pantalla al 150 %', { apoyo: true, args: ['--force-device-scale-factor=1.5'], skip: WINDOWS }, async (e) => {
  await abrir(e);
  const m0 = await medidas(e);
  const m = await pasarA(e, 'vertical', R.vertical);
  assert.ok(Math.abs(area(m) / area(m0) - 1) < 0.03);
  const h = await pasarA(e, 'horizontal', R.horizontal);
  assert.ok(cerca(h.caja.w, m0.caja.w, 2));
});
