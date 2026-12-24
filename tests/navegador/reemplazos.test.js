// La web sustituye, quita, envuelve o pausa su <video> con la ventana abierta. La ventana sigue
// al que toca y, al cerrar, la página se queda con todo lo suyo.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { preparar, abrir, cerrar, medidas, enteroYcentrado, espera } = require('./entorno');

const prueba = (nombre, opciones, fn) => test(nombre, { timeout: 90000 }, async (t) => {
  const e = await preparar(opciones);
  t.after(e.cerrarTodo);
  await fn(e, t);
});

/** La página: dónde está su vídeo, cuántos hay, si suena y si queda algún resto de PiPJ. */
const pagina = (e) => e.web(`({ padre: video.parentElement?.id || null, enPagina: video.ownerDocument === document && video.isConnected,
  videos: document.querySelectorAll('video').length, pausa: video.paused, restos: caja.innerHTML.includes('<!--') })`);
const BIEN = { padre: 'reproductor', enPagina: true, videos: 1, pausa: false, restos: false };

/** ¿Sabe el fondo que la ventana se ha cerrado? Si no, el icono mandaría cerrar en vez de abrir. */
const avisado = (e) => e.fondo.evaluate(async () => !(await chrome.storage.session.get('pip')).pip);

/** Pulsa K en la ventana y comprueba que para el vídeo que tiene la página. */
async function mandaSobreEl(e) {
  await e.ventana.keyboard.press('k');
  await espera(200);
  assert.equal(await e.web('video.paused'), true, 'las teclas mandan sobre el nuevo');
  await e.ventana.keyboard.press('k');
  await espera(200);
  assert.equal(await e.web('video.paused'), false);
}

for (const [como, codigo] of Object.entries({
  'video.replaceWith(nuevo)': 'video.replaceWith(n)',
  'insertar el nuevo antes y quitar el viejo': '(video.parentNode.insertBefore(n, video), video.remove())',
  'insertar el nuevo y quitar el viejo un poco después': '(video.after(n), await new Promise((r) => setTimeout(r, 300)), viejo.remove())',
  'cambiar todo lo que cuelga del padre del vídeo': 'video.parentNode.replaceChildren(n)',
  'quitar el viejo y meter el nuevo donde estaba, más tarde': '(globalThis.p = video.parentNode, video.remove(), await new Promise((r) => setTimeout(r, 300)), p.append(n))'
})) {
  prueba(`la web sustituye el vídeo desde el propio vídeo: ${como}`, {}, async (e) => {
    await abrir(e);
    await e.web(`(async () => { globalThis.viejo = video; const n = crear('ancho'); arrancar(n); ${codigo}; video = n; })()`);
    await espera(1500);
    const m = await enteroYcentrado(e, como);
    assert.deepEqual([m.video.src, m.videos], ['ancho', 1]);
    assert.equal(await e.web('viejo.paused'), true, 'no suenan los dos');
    await mandaSobreEl(e);
    await cerrar(e);
    assert.deepEqual(await pagina(e), BIEN);
    assert.equal(await e.web('viejo.isConnected'), false, 'el que la web ha quitado no vuelve');
  });
}

prueba('sustituirlo y cerrar en el mismo instante tampoco pierde nada', {}, async (e) => {
  await abrir(e);
  await e.web(`(() => { const n = crear('ancho'); arrancar(n); video.replaceWith(n); video = n; documentPictureInPicture.window.close(); })()`);
  await espera(800);
  assert.deepEqual(await pagina(e), BIEN);
});

prueba('la web pone cosas junto al vídeo o lo envuelve: van a la página, en su orden', {}, async (e) => {
  await abrir(e);
  await e.web(`(() => { const x = (id) => Object.assign(document.createElement('div'), { id, textContent: id }); video.before(x('antes')); video.after(x('despues')); })()`);
  await espera(300);
  await enteroYcentrado(e, 'con vecinos');
  await e.web(`(() => { const d = Object.assign(document.createElement('div'), { id: 'envoltorio' }); video.parentNode.insertBefore(d, video); d.append(video); })()`);
  await espera(600);
  await enteroYcentrado(e, 'envuelto');
  await cerrar(e);
  assert.deepEqual(await e.web(`[[...caja.childNodes].map((n) => n.id), [...document.getElementById('envoltorio').childNodes].map((n) => n === video), video.paused]`),
    [['antes', 'envoltorio', 'despues'], [true], false]);
});

// La web ya tenía su vídeo en un envoltorio y, al no encontrarlo dentro, lo rehace donde está el vídeo:
// en la ventana. Se va a ella el reproductor entero, con la marca de PiPJ dentro.
const ENVOLVER = `(() => {
  globalThis.div = (id, ...dentro) => { const d = Object.assign(document.createElement('div'), { id }); d.append(...dentro); return d; };
  globalThis.barra = div('barra', 'controles'); globalThis.env = div('env');
  video.before(div('antes'), env, div('despues')); env.append(video, barra); arrancar(video); })()`;
const suReproductor = (e) => e.web(`({ caja: [...caja.childNodes].map((n) => n.id || n.nodeName), dentro: [...video.parentNode.childNodes].map((n) => n === video ? 'video' : n.id || n.nodeName),
  videos: document.querySelectorAll('video').length, pausa: video.paused })`);
const REHACER = {
  'con la marca dentro': { codigo: '(video.before(env), env.prepend(video))', queda: 'env' },
  'vaciándolo, y la marca se pierde': { codigo: '(video.before(env), env.replaceChildren(video, barra))', queda: 'env' },
  'metiéndolo en otro': { codigo: `(globalThis.fuera = div('fuera'), video.before(fuera), fuera.append(env), env.prepend(video))`, queda: 'fuera' },
  'cambiándolo por otro': { codigo: `(globalThis.otro = div('otro'), video.before(otro), otro.append(video, ...env.childNodes), env.remove(), env = otro)`, queda: 'otro' }
};
for (const [como, { codigo, queda }] of Object.entries(REHACER)) {
  prueba(`la web rehace el envoltorio que ya tenía su vídeo, ${como}`, {}, async (e) => {
    await e.web(ENVOLVER);
    await espera(400);
    await abrir(e);
    for (const forma of ['ancho', 'vertical']) { // lo comprueba con cada vídeo
      await e.web(`(${codigo}, siguiente('${forma}'))`);
      await espera(1500);
      const m = await enteroYcentrado(e, `${como}, ${forma}`);
      assert.deepEqual([m.video.src, m.videos], [forma, 1]);
      assert.equal(await e.web('document.contains(env) && document.contains(barra)'), true, 'el reproductor sigue en la página');
    }
    await cerrar(e);
    assert.deepEqual(await suReproductor(e), { caja: ['antes', queda, 'despues'], dentro: ['video', 'barra'], videos: 1, pausa: false });
    assert.equal(await avisado(e), true, 'el fondo sabe que se ha cerrado');
  });
}

prueba('rehacer el envoltorio y cerrar en el mismo instante tampoco pierde el reproductor', {}, async (e) => {
  await e.web(ENVOLVER);
  await espera(400);
  await abrir(e);
  await e.web('(video.before(env), env.prepend(video), documentPictureInPicture.window.close())');
  await espera(800);
  assert.deepEqual(await suReproductor(e), { caja: ['antes', 'env', 'despues'], dentro: ['video', 'barra'], videos: 1, pausa: false });
  assert.equal(await avisado(e), true, 'el fondo sabe que se ha cerrado');
});

prueba('la web rehace un reproductor con el vídeo en una raíz en la sombra', {}, async (e) => {
  await e.web(ENVOLVER);
  await e.web(`(() => { globalThis.sombra = env.attachShadow({ mode: 'open' }); sombra.append(video, barra); arrancar(video); })()`);
  await espera(400);
  await abrir(e);
  await e.web(`(video.before(env), sombra.prepend(video), siguiente('ancho'))`);
  await espera(1500);
  assert.equal((await enteroYcentrado(e, 'en la sombra')).video.src, 'ancho');
  await cerrar(e);
  assert.deepEqual(await e.web(`[[...caja.childNodes].map((n) => n.id), [...sombra.childNodes].map((n) => n === video ? 'video' : n.id), video.paused]`),
    [['antes', 'env', 'despues'], ['video', 'barra'], false]);
  assert.equal(await avisado(e), true, 'el fondo sabe que se ha cerrado');
});

for (const [forma, preparativos] of [['vertical', '0'], ['clasico', '0'], ['ancho', '0'],
  ['horizontal', `(() => { const m = medir; medir = (v) => { m(v); v.style.width = '320px'; v.style.height = '180px'; }; })()`]]) {
  prueba(`reproductor nuevo ${preparativos === '0' ? 'con un vídeo ' + forma : 'más pequeño que el de antes'}: la ventana lo sigue`, { apoyo: true }, async (e) => {
    await abrir(e);
    await e.web(preparativos);
    await e.web(`(globalThis.viejo = video, reproductorNuevo('${forma}'))`);
    await espera(2800);
    const m = await enteroYcentrado(e, forma);
    assert.equal(await e.web(`documentPictureInPicture.window.document.querySelector('video') === video`), true);
    assert.equal(await e.web('viejo.paused'), true, 'no suenan los dos');
    assert.ok(Math.abs((m.caja.w / m.caja.h) / (m.video.vw / m.video.vh) - 1) < 0.015, 'la ventana toma su forma');
    await cerrar(e);
    assert.deepEqual(await pagina(e), BIEN);
  });
}

prueba('la página cambia de sección: una vista previa pequeña y sin sonido no se lleva la ventana', {}, async (e) => {
  await abrir(e);
  await e.web(`(caja.replaceChildren(), miniatura('clasico').loop = false)`);
  await espera(2000);
  assert.equal((await medidas(e)).video.src, 'horizontal');
  assert.equal(await e.web('video.paused'), false);
});

for (const ms of [0, 100, 1200]) {
  prueba(`la web quita su vídeo y lo vuelve a poner a los ${ms} ms`, {}, async (e) => {
    await abrir(e);
    await e.web(`(async () => { video.remove(); ${ms ? `await new Promise((r) => setTimeout(r, ${ms}));` : ''} caja.append(video); arrancar(video); })()`);
    await espera(1000);
    await enteroYcentrado(e, 'de vuelta en la ventana');
    await mandaSobreEl(e);
    await cerrar(e);
    assert.deepEqual(await pagina(e), BIEN);
  });
}

const BOTON = (id, codigo) => `(() => { const b = Object.assign(document.createElement('button'), { id: '${id}', textContent: '${id}', onclick: () => { ${codigo} } });
  b.style.cssText = 'position:fixed;top:380px;left:${id.length * 40}px'; document.body.append(b); })()`;

prueba('si el usuario pausa desde la página, otro vídeo que arranca solo no se lleva la ventana', {}, async (e) => {
  await e.web(BOTON('pausar', 'video.pause()'));
  await abrir(e);
  await e.pag.click('#pausar');
  await espera(400);
  await e.web(`(() => { const v = crear('clasico', { muted: true }); document.getElementById('lateral').append(v); arrancar(v); })()`);
  await espera(3500);
  assert.equal((await medidas(e)).video.src, 'horizontal');
  await e.pag.click('#pausar'); // un clic que no arranca nada tampoco lo cambia
  await espera(2000);
  assert.equal((await medidas(e)).video.src, 'horizontal');
});

prueba('pero si pulsa «siguiente» en la página, la ventana sí va con el nuevo', {}, async (e) => {
  await e.web(BOTON('siguiente', `video.pause(); const v = crear('clasico'); document.getElementById('lateral').append(v); arrancar(v);`));
  await abrir(e);
  await e.pag.click('#siguiente');
  await espera(3000);
  assert.equal((await medidas(e)).video.src, 'clasico');
});

prueba('pausado en la ventana y recolocado por la web: sigue siendo una pausa del usuario', {}, async (e) => {
  await abrir(e);
  await e.ventana.keyboard.press('k');
  await e.web(`(document.getElementById('lateral').append(video), 0)`);
  await espera(500);
  await e.web(`(caja.append(crear('ancho')), arrancar(caja.querySelector('video')), 0)`);
  await espera(3000);
  assert.equal((await medidas(e)).video.src, 'horizontal');
});

prueba('una web que no para de poner cosas junto al vídeo no bloquea nada ni lo tapa', {}, async (e) => {
  await abrir(e);
  await e.web(`(() => { const d = document.createElement('div'); d.id = 'capa'; d.style.cssText = 'position:absolute;inset:0;background:#f0f;z-index:9';
    const poner = () => { if (d.parentNode !== video.parentNode) video.after(d); }; new MutationObserver(poner).observe(caja, { childList: true }); poner(); setInterval(poner, 50); })()`);
  await espera(2500);
  await enteroYcentrado(e, 'con una capa insistente');
  await cerrar(e);
  assert.deepEqual(await e.web(`[video.parentElement.id, document.getElementById('capa').parentElement.id, video.paused]`), ['reproductor', 'reproductor', false]);
});
