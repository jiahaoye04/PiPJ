// PiPJ con un navegador de verdad: que el vídeo se vea siempre entero y que vuelva bien.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { preparar, abrir, cerrar, medidas, enteroYcentrado, espera } = require('./entorno');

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
