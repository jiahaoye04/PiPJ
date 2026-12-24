// PiPJ — página: saca el <video> a una ventana Document Picture-in-Picture con controles propios.

(() => {
  'use strict';
  if (globalThis.__pipjCargado) return;
  globalThis.__pipjCargado = true;

  const D = globalThis.PIPJ_DEFAULTS;
  const A = globalThis.PIPJ_ACCIONES;
  const ES_TOP = window.top === window;
  let cfg = { ...D };
  let atajoPestana = null;
  const ANCHO_MINIMO = 240; // el navegador no hace la ventana más estrecha
  // Área del vídeo (px²) en el último tamaño que eligió el usuario. Se guarda el área y no el
  // ancho para que un vídeo vertical no salga enorme ni el siguiente horizontal, diminuto.
  let areaGuardada = 480 * 270;
  const filtro = { activo: false, nivel: 60 }; // nivel 10–90 %, se recuerda entre ventanas
  let st = null; // estado de la ventana flotante activa en este frame
  let abriendo = false; // esperando a que el navegador abra la ventana

  // ---------- Configuración ----------

  const cargarAtajo = () => {
    try { atajoPestana = globalThis.pipjParsearAtajo(cfg.atajoPestana); } catch { atajoPestana = null; }
  };
  cargarAtajo();
  try {
    chrome.storage.sync.get(D, (v) => { cfg = { ...D, ...v }; cargarAtajo(); });
    chrome.storage.local.get({ anchoPip: 480, areaPip: 0, filtroActivo: false, filtroNivel: 60 }, (v) => {
      // Hasta la 2.1 solo se guardaba el ancho: se toma como el de un vídeo 16:9.
      areaGuardada = Number(v.areaPip) || Math.max(ANCHO_MINIMO, Number(v.anchoPip) || 480) ** 2 * 9 / 16;
      filtro.activo = !!v.filtroActivo;
      filtro.nivel = Math.min(90, Math.max(10, Number(v.filtroNivel) || 60));
    });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== 'sync') return;
      for (const k in ch) cfg[k] = ch[k].newValue ?? D[k];
      cargarAtajo();
      st?.ui?.refrescar();
      st?.ui?.pintarChuleta();
    });
  } catch { /* contexto de extensión invalidado */ }

  const enviar = (m) => {
    try { const p = chrome.runtime.sendMessage(m); if (p?.catch) p.catch(() => {}); } catch {}
  };

  const coincide = (e, a) => !!a && e.ctrlKey === a.ctrl && e.altKey === a.alt &&
    e.shiftKey === a.shift && e.metaKey === a.meta && a.codes.includes(e.code);

  // ---------- Atajo en la pestaña ----------

  // La ventana flotante es un about:blank y el navegador también carga ahí este fichero. Esa
  // copia no debe tocar nada: de sus teclas se encarga la que abrió la ventana.
  const esLaVentana = () => !!document.getElementById('pipj');

  window.addEventListener('keydown', (e) => {
    if (esLaVentana()) return;
    if (!e.isTrusted || e.repeat || !coincide(e, atajoPestana)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    alternar(false);
  }, true);

  chrome.runtime.onMessage.addListener((m) => {
    if (esLaVentana()) return;
    if (m?.cmd === 'alternar') alternar(!!m.desdeIcono);
    else if (m?.cmd === 'cerrar') cerrar();
    else if (m?.cmd === 'apoyo') cambiaApoyo(m.estado);
    else if (m?.cmd === 'ajustado') ajustado(m);
    else if (m?.cmd) accion(m.cmd);
  });

  // ---------- Elegir vídeo ----------

  function videos(raiz = document, out = []) {
    for (const v of raiz.querySelectorAll('video')) out.push(v);
    for (const el of raiz.querySelectorAll('*')) if (el.shadowRoot) videos(el.shadowRoot, out);
    return out;
  }

  function elegirVideo() {
    let mejor = null, puntos = -1;
    for (const v of videos()) {
      if (v.readyState === 0 && !v.currentSrc) continue;
      const r = v.getBoundingClientRect();
      const area = Math.max(0, r.width) * Math.max(0, r.height);
      const sonando = !v.paused && !v.ended;
      if (area < 2000 && !sonando) continue;
      const p = area + (sonando ? 1e9 : 0);
      if (p > puntos) { puntos = p; mejor = v; }
    }
    return mejor;
  }

  // ---------- Abrir / cerrar ----------

  async function alternar(desdeIcono) {
    if (st) return cerrar();
    if (abriendo) return; // dos pulsaciones seguidas: la primera ya está en marcha
    abriendo = true;
    try { await abrir(desdeIcono); } finally { abriendo = false; }
  }

  async function abrir(desdeIcono) {
    const v = elegirVideo();
    if (!v) {
      if (ES_TOP) aviso(`No encuentro ningún vídeo en esta página. Si está incrustado, haz clic sobre él y pulsa ${cfg.atajoPestana}.`);
      return;
    }
    if (ES_TOP && 'documentPictureInPicture' in window) {
      try { return await abrirDoc(v); } catch (e) {
        if (e?.name === 'NotAllowedError') {
          if (desdeIcono) botonAbrir(); else aviso('El navegador no ha permitido abrir la ventana flotante.');
          return;
        }
      }
    }
    if (document.pictureInPictureEnabled && !v.disablePictureInPicture) {
      try { return await abrirNativo(v); } catch (e) {
        if (e?.name === 'NotAllowedError' && desdeIcono) return botonAbrir();
      }
    }
    aviso('Este navegador o esta página no permite sacar el vídeo a una ventana flotante.' +
      (/firefox/i.test(navigator.userAgent) ? ' En Firefox, usa su botón de imagen en imagen.' : ''));
  }

  function cerrar() {
    if (!st) return;
    if (st.nativo) { document.exitPictureInPicture().catch(() => {}); return; }
    st.pw.close();
  }

  const rectDe = (w) => {
    const k = w.devicePixelRatio || 1;
    return { x: Math.round(w.screenX * k), y: Math.round(w.screenY * k), w: Math.round(w.outerWidth * k), h: Math.round(w.outerHeight * k) };
  };

  // El vídeo cuelga de #pipj, que tiene una raíz en la sombra: una regla ::slotted con
  // !important gana a cualquier estilo que la página ponga en su <video>, incluso en línea y
  // con !important. Así PiPJ nunca escribe en v.style y, al cerrar, el vídeo vuelve con el
  // estilo que la página tenga puesto en ese momento.
  const CSS_SOMBRA = `::slotted(video) {
    all: initial !important;
    display: block !important;
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    object-fit: contain !important;
    background: #000 !important;
    pointer-events: none !important;
  }
  ::slotted(:not(video)) { display: none !important; }`;
  // Los controles nativos viven dentro del <video> y solo se alcanzan desde el documento.
  // Se tapan en vez de quitarlos: si la página los repone, siguen sin verse.
  const CSS_DOCUMENTO = 'video::-webkit-media-controls { display: none !important; }';

  function hoja(w, css) {
    const h = new w.CSSStyleSheet();
    h.replaceSync(css);
    return h;
  }

  const areaDe = (v) => { const r = v.getBoundingClientRect(); return Math.max(0, r.width) * Math.max(0, r.height); };

  async function abrirDoc(v) {
    const r = v.getBoundingClientRect();
    const ratio = ratioDe(v) || (r.width && r.height ? r.width / r.height : 16 / 9);
    const quiero = tamanoPara(ratio, areaGuardada);
    const cabe = Math.min(1, screen.availWidth * 0.8 / quiero.w, screen.availHeight * 0.8 / quiero.h);
    const pw = await documentPictureInPicture.requestWindow({ width: Math.round(quiero.w * cabe), height: Math.round(quiero.h * cabe) });
    if (!v.isConnected) v = elegirVideo() || v; // la página lo ha cambiado mientras se abría
    if (!v.parentNode) { pw.close(); return; }

    const d = pw.document;
    d.title = 'PiPJ';
    d.documentElement.style.cssText = 'background:#000;';
    d.body.style.cssText = 'margin:0;width:100vw;height:100vh;overflow:hidden;background:#000;position:relative;user-select:none;-webkit-user-select:none;';
    const raiz = d.createElement('div');
    raiz.id = 'pipj';
    raiz.style.cssText = 'position:fixed;inset:0;';
    const sombra = raiz.attachShadow({ mode: 'open' });
    sombra.adoptedStyleSheets = [hoja(pw, CSS_SOMBRA)];
    d.adoptedStyleSheets = [hoja(pw, CSS_DOCUMENTO)];
    d.body.append(raiz);

    st = {
      v: null, pw, raiz, sombra, marca: null, linaje: [], nativo: false, pausadoAlEsconder: false,
      ac: new AbortController(), acV: null,
      ratio,                // proporción a la que está ajustada la ventana
      area: areaGuardada,   // área del vídeo en el último tamaño elegido por el usuario
      tam: null,            // hueco del vídeo ahora mismo
      auto: [],             // tamaños puestos por PiPJ: no cuentan como elegidos
      sinAjustar: false,    // se ha pedido un tamaño y nadie ha contestado
      apoyo: {},            // cómo está el programa de apoyo
      hueco: { w: 0, h: 0 }, // lo que ocupaba el vídeo en la página
      preferencias: { vel: v.playbackRate, velElegida: false, vol: v.volume, mudo: v.muted, volElegido: false },
      gestoPagina: 0,       // último clic o tecla del usuario en la página
      inicios: new WeakMap(), // vídeo de la página -> cuándo empezó a reproducirse
      porGesto: new WeakSet() // los que empezaron con un clic o una tecla del usuario en la página
    };
    st.ui = montarUI(st);
    ponerVideo(v);
    vigilarPagina(st);

    pw.addEventListener('pagehide', () => restaurar(pw), { once: true });
    let tRes = null;
    pw.addEventListener('resize', () => {
      pw.clearTimeout(tRes);
      tRes = pw.setTimeout(() => {
        if (st?.pw === pw && st.tam) asentada();
      }, 400);
    });
    pw.setTimeout(() => {
      if (st?.pw !== pw) return;
      st.tam = st.ui.medidaCaja();
      enviar({ tipo: 'pip-abierto', rect: rectDe(pw), medidas: medidasVentana(), nativo: false });
      // El navegador puede abrirla con otro tamaño: el de la vez anterior o uno más pequeño.
      if (!parecidas(st.tam, tamanoPara(st.ratio, st.area))) pedirTamano();
    }, 250);
    pedirApoyo();
    avisarTeclas(pw);
  }

  function restaurar(pw) {
    if (!st || st.nativo || (pw && st.pw !== pw)) return;
    const s = st;
    const sonando = !s.v.paused;
    st = null; // desde aquí, nada de lo que se mueva cuenta como cosa de la página
    s.ac.abort();
    s.acV?.abort();
    s.ui.destruir();
    enviar({ tipo: 'pip-cerrado' }); // lo primero: si algo de abajo fallase, el fondo creería que sigue abierta
    const quitado = s.quitado || !s.raiz.contains(s.v);
    try {
      devolverAjenos(s);
    } finally { // el vídeo vuelve aunque lo demás no haya podido
      soltarVideo(s.v, s.marca, quitado || s.v.parentNode !== s.raiz);
      if (sonando && s.v.paused && s.v.isConnected) s.v.play().catch(() => {});
    }
  }

  // ---------- Tamaño de la ventana ----------
  //
  // El navegador solo deja cambiar el tamaño tras un gesto en la ventana, y el siguiente vídeo
  // llega sin gesto. Aquí se calcula y lo aplica el programa de apoyo. Si no está, el vídeo se
  // ve entero y centrado con bandas negras.

  const ratioDe = (v) => (v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 0);
  const parecidas = (a, b) => Math.abs(a.w - b.w) <= 3 && Math.abs(a.h - b.h) <= 3;

  function tamanoPara(ratio, area) {
    const w = Math.max(ANCHO_MINIMO, Math.sqrt(area * ratio));
    return { w, h: w / ratio };
  }

  /** Lo que la ventana mide de más respecto al hueco del vídeo, en píxeles físicos. */
  function medidasVentana() {
    const { pw } = st;
    const k = pw.devicePixelRatio || 1;
    return {
      ratio: st.ratio,
      marcoW: Math.round((pw.outerWidth - pw.innerWidth) * k),
      marcoH: Math.round((pw.outerHeight - pw.innerHeight) * k),
      chuletaW: alLado() ? Math.round(ANCHO_CHULETA * k) : 0,
      minW: Math.round(ANCHO_MINIMO * k)
    };
  }

  const enviarRect = () => enviar({ tipo: 'pip-rect', rect: rectDe(st.pw), medidas: medidasVentana() });

  function programarAjuste() {
    const { pw } = st;
    pw.clearTimeout(st.tAjuste);
    st.tAjuste = pw.setTimeout(() => {
      if (st?.pw !== pw) return;
      if (st.cambiandoChuleta) return programarAjuste();
      const r = ratioDe(st.v);
      if (!r || Math.abs(r / st.ratio - 1) <= 0.01) return;
      st.ratio = r;
      enviarRect(); // los tamaños rápidos usan esta proporción
      pedirTamano();
    }, 600); // para que algo muy corto no haga bailar la ventana
  }

  function pedirTamano() {
    const k = st.pw.devicePixelRatio || 1;
    const t = tamanoPara(st.ratio, st.area);
    const m = medidasVentana();
    const w = Math.round(t.w * k);
    st.auto = [t];
    st.sinAjustar = true;
    enviar({
      tipo: 'pip-tamano', w: w + m.marcoW + m.chuletaW, h: Math.round(w / st.ratio) + m.marcoH,
      marcoW: m.marcoW + m.chuletaW, marcoH: m.marcoH, ancla: 'esquina'
    });
  }

  /** El programa de apoyo dice cómo ha quedado la ventana: puede haberla reducido para que quepa. */
  function ajustado(m) {
    if (!st || st.nativo) return;
    const k = st.pw.devicePixelRatio || 1;
    const x = medidasVentana();
    st.sinAjustar = false;
    st.auto.push({ w: (m.w - x.marcoW - x.chuletaW) / k, h: (m.h - x.marcoH) / k });
  }

  /** La ventana ha dejado de cambiar de tamaño: ¿lo ha elegido el usuario o ha sido PiPJ? */
  function asentada() {
    if (st.cambiandoChuleta) return; // al acabar se vuelve a mirar
    const t = st.ui.medidaCaja();
    if (!parecidas(t, st.tam) && !st.auto.some((a) => parecidas(a, t))) {
      // A mano o con un tamaño rápido. Cuenta lo que ocupa el vídeo, sin las bandas.
      const w = Math.min(t.w, t.h * st.ratio);
      st.area = areaGuardada = Math.round(w * w / st.ratio);
      st.auto = [];
      st.sinAjustar = false;
      try { chrome.storage.local.set({ anchoPip: Math.round(t.w), areaPip: st.area }); } catch {}
    }
    st.tam = t;
    enviarRect();
  }

  function pedirApoyo() {
    try { chrome.runtime.sendMessage({ tipo: 'estado-apoyo' }).then(cambiaApoyo, () => {}); } catch {}
  }

  function cambiaApoyo(estado) {
    if (!st || st.nativo) return;
    st.apoyo = estado || {};
    st.ui.pintarChuleta();
    if (st.apoyo.ajusta && st.sinAjustar) pedirTamano(); // se ha conectado con la ventana ya abierta
  }

  // ---------- Chuleta de teclas ----------
  //
  // Se abre al lado: la ventana se ensancha y el vídeo ni se mueve ni cambia de tamaño. A la
  // derecha si cabe en el monitor; si no, a la izquierda, que solo sabe hacerlo el programa de
  // apoyo porque la página no puede mover la ventana. Si no hay manera, encima del vídeo.

  const ANCHO_CHULETA = 240;
  const alLado = () => !!st.chuleta && st.chuleta !== 'encima';

  function alternarChuleta() {
    if (!st || st.nativo || st.cambiandoChuleta) return;
    const { pw, ui } = st;
    if (st.chuleta) {
      const lado = st.chuleta;
      if (!alLado()) { st.chuleta = null; ui.colocarChuleta(null); return; }
      ui.fijarHueco(lado);
      st.chuleta = null;
      ensanchar(lado, -ANCHO_CHULETA, () => ui.colocarChuleta(null));
      return;
    }
    const p = pw.screen;
    const derecha = p.availLeft + p.availWidth - (pw.screenX + pw.outerWidth);
    const izquierda = pw.screenX - p.availLeft;
    st.chuleta = derecha >= ANCHO_CHULETA ? 'derecha' : izquierda >= ANCHO_CHULETA && st.apoyo.ajusta ? 'izquierda' : 'encima';
    if (!alLado()) { ui.colocarChuleta('encima'); return; }
    ui.fijarHueco(st.chuleta);
    ensanchar(st.chuleta, ANCHO_CHULETA, (bien) => {
      if (!bien) st.chuleta = 'encima';
      ui.colocarChuleta(st.chuleta);
    });
  }

  /** Ensancha o estrecha la ventana por un lado y avisa al acabar. Primero, el programa de apoyo. */
  function ensanchar(lado, mas, alAcabar) {
    const { pw } = st;
    const antes = pw.innerWidth;
    const medios = [];
    if (st.apoyo.ajusta) medios.push(() => {
      enviar({ tipo: 'pip-tamano', mas: Math.round(mas * (pw.devicePixelRatio || 1)), ancla: lado === 'derecha' ? 'izquierda' : 'derecha' });
      return true;
    });
    if (lado === 'derecha' || mas < 0) medios.push(() => {
      // El navegador reduce la ventana entera si pasa de un cuarto de la pantalla.
      if (mas > 0 && (pw.outerWidth + mas) * pw.outerHeight > pw.screen.width * pw.screen.height / 4) return false;
      // Con la pantalla escalada, el navegador redondea cada cambio hacia arriba. Se parte
      // siempre de la primera medida para que, abriendo y cerrando, no se acumulen píxeles.
      const p = st.previa;
      const sin = mas > 0 ? 0 : ANCHO_CHULETA;
      if (!p || Math.abs(pw.outerWidth - sin - p.w) > 4 || Math.abs(pw.outerHeight - p.h) > 4) {
        st.previa = { w: pw.outerWidth - sin, h: pw.outerHeight };
      }
      try { pw.resizeTo(st.previa.w + ANCHO_CHULETA - sin, st.previa.h); return true; } catch { return false; } // sin gesto reciente no deja
    });
    let reloj = null;
    const llego = () => Math.abs(pw.innerWidth - antes - mas) <= 4;
    const mirar = () => { if (llego()) acabar(); };
    const acabar = () => {
      pw.clearTimeout(reloj);
      pw.removeEventListener('resize', mirar);
      if (st?.pw !== pw) return;
      const bien = llego();
      st.cambiandoChuleta = false;
      alAcabar(bien);
      if (!bien) st.auto.push(st.ui.medidaCaja()); // se haya quedado como se haya quedado, no lo eligió nadie
      enviarRect();
    };
    const probar = () => {
      const medio = medios.shift();
      if (!medio) acabar();
      else if (medio()) reloj = pw.setTimeout(probar, 500);
      else probar();
    };
    st.cambiandoChuleta = true;
    pw.addEventListener('resize', mirar);
    probar();
  }

  /** La primera vez tras instalar o actualizar, que se sepa que la chuleta existe. */
  function avisarTeclas(pw) {
    try {
      chrome.storage.local.get({ avisoTeclas: false }, (v) => {
        if (v.avisoTeclas || st?.pw !== pw) return;
        st.ui.osd('H: ver las teclas', 4000);
        chrome.storage.local.set({ avisoTeclas: true });
      });
    } catch {}
  }

  // ---------- El vídeo de la ventana ----------

  /** Mete un vídeo de la página en la ventana y deja una marca en su sitio. */
  function ponerVideo(v) {
    const sonando = !v.paused;
    const r = v.getBoundingClientRect();
    st.hueco = { w: r.width, h: r.height };
    st.marca = document.createComment('pipj');
    v.parentNode.insertBefore(st.marca, v);
    st.v = v;
    st.quitado = false;
    st.raiz.append(v);
    st.linaje = linajeDe(st.marca);
    if (sonando && v.paused) v.play().catch(() => {});
    engancharVideo(v);
  }

  const subir = (n) => n.parentNode || n.host; // también a través de las raíces en la sombra
  const enPagina = (n) => n.isConnected && n.ownerDocument === document;

  /** Dónde está la marca y dónde cada uno de los que la envuelven, de dentro afuera. */
  function linajeDe(marca) {
    const linaje = [];
    for (let n = marca; n; n = subir(n)) {
      if (n.parentNode) linaje.push({ nodo: n, padre: n.parentNode, antes: n.previousSibling, despues: n.nextSibling });
    }
    return linaje;
  }

  /** Devuelve un vídeo a su marca. Si la página ya no lo quiere, se suelta en silencio. */
  function soltarVideo(v, marca, quitado) {
    if (!quitado && marca.parentNode) marca.parentNode.insertBefore(v, marca);
    else if (!v.isConnected || v.ownerDocument !== document) v.remove();
    marca.remove();
    if (!v.isConnected) v.pause(); // fuera de la página seguiría sonando sin que se vea
  }

  /**
   * La página no sabe que su vídeo está en la ventana: lo que ponga «al lado» del vídeo cae en
   * #pipj y se perdería al cerrar. Se lleva junto a la marca, en el mismo orden.
   */
  function devolverAjenos(s) {
    const { marca, raiz, v } = s;
    devolverEnvoltorios(s);
    if (!marca.parentNode) return;
    const nodos = [...raiz.childNodes];
    const sitioVideo = nodos.indexOf(v); // si ya no está, todo va delante de la marca
    const detras = marca.nextSibling;
    nodos.forEach((n, i) => {
      if (n === v) return;
      const sonando = n.nodeName === 'VIDEO' && !n.paused;
      marca.parentNode.insertBefore(n, sitioVideo >= 0 && i > sitioVideo ? detras : marca);
      if (sonando && n.paused) n.play().catch(() => {});
    });
  }

  /**
   * Si la página rehace «donde está el vídeo» el envoltorio que ya tenía, se trae a la ventana el
   * reproductor entero, con la marca dentro o sin ella. Vuelve al sitio en el que estaba.
   */
  function devolverEnvoltorios({ raiz, linaje, v }) {
    for (const n of [...raiz.childNodes]) {
      if (n === v) continue;
      const ultimo = linaje.findLastIndex(({ nodo }) => {
        while (nodo && nodo !== n) nodo = subir(nodo);
        return !!nodo;
      });
      if (ultimo < 0) continue;
      // Si la página ha tirado el sitio en el que estaba, vale el del siguiente que lo envolvía
      const { padre, antes, despues } = linaje.slice(ultimo).find((l) => enPagina(l.padre)) || linaje[ultimo];
      padre.insertBefore(n, despues?.parentNode === padre ? despues : antes?.parentNode === padre ? antes.nextSibling : null);
    }
  }

  /** Cambia el vídeo de la ventana por otro de la página, sin cerrarla. */
  function cambiarVideo(nuevo) {
    const { v: viejo, marca, quitado } = st;
    st.acV.abort();
    ponerVideo(nuevo);
    if (!viejo.paused) viejo.pause(); // que no suenen los dos
    soltarVideo(viejo, marca, quitado);
    estrenar();
  }

  /** La página ha sustituido el vídeo dentro de la ventana: el nuevo hereda la marca del viejo. */
  function adoptarVideo(nuevo) {
    const viejo = st.v;
    st.acV.abort();
    st.v = nuevo;
    st.quitado = false;
    viejo.pause();
    engancharVideo(nuevo);
    estrenar();
  }

  function estrenar() {
    const pref = st.preferencias;
    // Es otro elemento: no ha heredado ni la velocidad ni el volumen.
    pref.velElegida = pref.volElegido = true;
    aplicarPreferencias();
    programarAjuste();
    st.ui.refrescar();
  }

  function engancharVideo(v) {
    st.acV = new AbortController();
    const sig = { signal: st.acV.signal };
    const s = st;
    Object.assign(s, { pausaUsuario: false, pausaPagina: false, paradoDesde: 0, busqueda: 0, tiempo: -1, cargando: false, asentado: 0, reposiciones: 0 });
    const cargar = () => { s.cargando = true; s.pausaUsuario = s.pausaPagina = false; s.reposiciones = 0; };
    v.addEventListener('emptied', cargar, sig);
    v.addEventListener('loadstart', cargar, sig);
    v.addEventListener('loadedmetadata', aplicarPreferencias, sig);
    v.addEventListener('playing', () => {
      if (s.cargando) { s.cargando = false; s.asentado = Date.now() + 2000; }
      aplicarPreferencias();
    }, sig);
    v.addEventListener('play', () => { s.pausaUsuario = s.pausaPagina = false; }, sig);
    // Justo después de un clic o una tecla en la página, la pausa es del usuario
    v.addEventListener('pause', () => { s.pausaPagina = !s.cargando && !v.ended && Date.now() - s.gestoPagina < 1000; }, sig);
    v.addEventListener('resize', programarAjuste, sig);
    v.addEventListener('ratechange', alCambiarVelocidad, sig);
    v.addEventListener('volumechange', alCambiarVolumen, sig);
    s.ui.conectar(v, sig);
  }

  // Lo que se elige en la ventana manda sobre lo que la página reponga con cada vídeo. Con
  // tope: si la página insiste, gana ella y no se quedan peleando.
  const estrenando = () => st.cargando || Date.now() < st.asentado;
  const reponer = () => ++st.reposiciones <= 12;

  function aplicarPreferencias() {
    const { v, preferencias: p } = st;
    if (p.velElegida && v.playbackRate !== p.vel && reponer()) v.playbackRate = p.vel;
    if (p.volElegido && (v.volume !== p.vol || v.muted !== p.mudo) && reponer()) { v.volume = p.vol; v.muted = p.mudo; }
  }

  function alCambiarVelocidad() {
    const { v, preferencias: p } = st;
    if (v.playbackRate === p.vel) return;
    // Fuera de una carga, un cambio justo después de un gesto en la página es del usuario.
    const suyo = !estrenando() && Date.now() - st.gestoPagina < 2000;
    if (p.velElegida && !suyo && reponer()) v.playbackRate = p.vel;
    else if (!estrenando()) p.vel = v.playbackRate;
  }

  function alCambiarVolumen() {
    const { v, preferencias: p } = st;
    if (v.volume === p.vol && v.muted === p.mudo) return;
    if (estrenando()) { if (p.volElegido) aplicarPreferencias(); return; }
    p.vol = v.volume;
    p.mudo = v.muted;
  }

  // ---------- Si la página cambia de reproductor ----------

  // Un vídeo principal llena el ancho o el alto que llenaba el otro. No se comparan solo las áreas:
  // en el mismo reproductor, un 9:16 ocupa un tercio que un 16:9.
  const LADO_MINIMO = 0.6;
  const AREA_MINIMA = 0.2;
  const ANUNCIO_MAX_S = 90;   // uno más corto encima de otro en pausa será un anuncio
  const NOMBRE_ANUNCIO = /(^|[-_\s])(ads?|advert\w*|anuncios?|publicidad|vast|ima|preroll|midroll)([-_\s]|$)/i;

  function vigilarPagina(s) {
    const sig = { signal: s.ac.signal, capture: true };
    const gesto = (e) => { if (e.isTrusted) s.gestoPagina = Date.now(); };
    for (const ev of ['pointerdown', 'click', 'keydown']) window.addEventListener(ev, gesto, sig);
    // Los eventos de los vídeos no suben, pero sí se ven al capturar.
    document.addEventListener('play', (e) => {
      const ahora = Date.now();
      s.inicios.set(e.target, ahora);
      if (ahora - s.gestoPagina < 300) s.porGesto.add(e.target); else s.porGesto.delete(e.target);
    }, sig);
    for (const v of videos()) if (!v.paused) s.inicios.set(v, Date.now());
    // Si la página se va con la ventana abierta, el navegador la cierra: que el fondo se entere.
    window.addEventListener('pagehide', () => restaurar(), sig);

    s.retomas = [];
    s.mudanzas = [];
    const obs = new MutationObserver(() => { if (st === s) comprobarSitio(); });
    obs.observe(s.raiz, { childList: true });
    const t = s.pw.setInterval(() => { if (st === s) revisar(); }, 250);
    s.ac.signal.addEventListener('abort', () => { obs.disconnect(); s.pw.clearInterval(t); });
  }

  /** ¿Tiene la ventana su vídeo y nada más? La página puede llevárselo, tirarlo o cambiarlo. */
  function comprobarSitio() {
    const { v, raiz } = st;
    if (v.parentNode === raiz) st.quitado = false; // también si lo había quitado y lo ha vuelto a poner
    else if (!v.isConnected) {
      const otros = [...raiz.children].filter((n) => n.nodeName === 'VIDEO');
      const nuevo = otros.find((n) => !n.paused) || otros.at(-1);
      if (nuevo) adoptarVideo(nuevo); else st.quitado = true; // tirado: revisar() buscará otro
    }
    if ([...raiz.childNodes].some((n) => n !== st.v)) {
      if (conTope(st.mudanzas, 20)) devolverAjenos(st);
      else if (!st.quitado && st.v.parentNode !== raiz) { cerrar(); return; }
    }
    if (enPagina(st.v)) recolocar();
  }

  /** Apunta una vez más y dice si van menos de `tope` en los últimos 10 s. */
  function conTope(veces, tope) {
    const ahora = Date.now();
    while (veces.length && ahora - veces[0] > 10000) veces.shift();
    veces.push(ahora);
    return veces.length <= tope;
  }

  /** El vídeo está otra vez en la página, quizá en otro sitio: se vuelve a traer desde ahí. */
  function recolocar() {
    const { v, marca } = st;
    if (!conTope(st.retomas, 5)) { st.quitado = true; cerrar(); return; } // la página insiste: es suyo
    const { pausaUsuario, pausaPagina, cargando, asentado } = st;
    st.acV.abort();
    marca.remove();
    ponerVideo(v);
    Object.assign(st, { pausaUsuario, pausaPagina, cargando, asentado }); // es el mismo vídeo
    st.ui.refrescar();
  }

  /** Cada cuarto de segundo: si el vídeo de la ventana se ha acabado y hay otro principal, se cambia. */
  function revisar() {
    const { v } = st;
    if (enPagina(st.marca)) st.linaje = linajeDe(st.marca); // la página puede haber movido el reproductor
    if (st.quitado && v.isConnected) { comprobarSitio(); return; } // lo había quitado y lo ha vuelto a poner
    const ahora = Date.now();
    const tirado = st.quitado || !st.marca.isConnected; // la página ya no cuenta con él
    const agotado = tirado || v.ended || v.networkState === 0 || v.networkState === 3;
    const avanza = !v.paused && v.currentTime !== st.tiempo;
    st.tiempo = v.currentTime;
    if (avanza && !tirado) { st.paradoDesde = 0; return; }
    if (!st.paradoDesde) st.paradoDesde = ahora;
    if (!agotado && (st.pausaUsuario || st.pausadoAlEsconder)) return;
    const paciencia = agotado ? 400 : v.paused ? 1500 : 3000;
    if (ahora - st.paradoDesde < paciencia) return;
    // Recorrer la página cuesta: si no aparece ninguno enseguida, se mira una vez por segundo.
    if (ahora - st.paradoDesde > 10000 && ahora - st.busqueda < 1000) return;
    st.busqueda = ahora;
    const nuevo = sustituto(agotado, tirado);
    if (nuevo) cambiarVideo(nuevo);
  }

  /** El vídeo principal que la página está reproduciendo en lugar del de la ventana, si lo hay. */
  function sustituto(agotado, tirado) {
    let mejor = null, area = 2000;
    for (const c of videos()) {
      if (c === st.v || c.paused || c.ended || c.readyState < 2) continue;
      const a = areaDe(c);
      if (a < area || !esPrincipal(c, tirado)) continue;
      if (c.muted && c.loop && !(st.v.muted && st.v.loop)) continue; // miniaturas y fondos
      if ((st.inicios.get(c) ?? Infinity) < st.paradoDesde - 5000) continue; // ya estaba antes: no es el siguiente
      // El usuario ha pausado desde la página: solo vale otro que haya puesto él o que ocupe su sitio.
      if (!agotado && st.pausaPagina && !st.porGesto.has(c) && !tapaElSitio(c)) continue;
      if (c.duration <= ANUNCIO_MAX_S && ((!agotado && tapaElSitio(c)) || pareceAnuncio(c))) continue;
      mejor = c;
      area = a;
    }
    return mejor;
  }

  function esPrincipal(c, tirado) {
    const r = c.getBoundingClientRect(), { w, h } = st.hueco;
    if (Math.max(r.width / (w || 1), r.height / (h || 1)) >= LADO_MINIMO && r.width * r.height >= AREA_MINIMA * w * h) return true;
    // Si la página ha tirado el suyo, el nuevo puede ser más pequeño. Pero no una vista previa sin sonido.
    return tirado && !(c.muted && !st.v.muted);
  }

  /** ¿Está encima del sitio del que salió el vídeo de la ventana? */
  function tapaElSitio(c) {
    let padre = st.marca.parentElement;
    while (padre && !areaDe(padre)) padre = padre.parentElement; // sin el vídeo, su contenedor puede quedarse en nada
    if (!padre) return false;
    const a = c.getBoundingClientRect(), b = padre.getBoundingClientRect();
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return x > 0 && y > 0 && x * y > 0.5 * a.width * a.height;
  }

  function pareceAnuncio(c) {
    for (let e = c, i = 0; e && i < 4; e = e.parentElement, i++) {
      if (NOMBRE_ANUNCIO.test(`${e.id} ${e.getAttribute('class') || ''}`)) return true;
    }
    return false;
  }

  async function abrirNativo(v) {
    await v.requestPictureInPicture();
    st = { v, nativo: true, pausadoAlEsconder: false };
    v.addEventListener('leavepictureinpicture', () => { st = null; enviar({ tipo: 'pip-cerrado' }); }, { once: true });
    enviar({ tipo: 'pip-abierto', rect: null, nativo: true });
  }

  // ---------- Acciones (UI, teclado y atajos globales) ----------

  const osd = (t) => st?.ui?.osd(t);
  const fmtVel = (r) => `${+r.toFixed(2)}x`;

  function saltar(s) {
    const v = st.v;
    const sk = v.seekable;
    if (!sk || sk.length === 0) return osd('No se puede saltar');
    const ini = sk.start(0), fin = sk.end(sk.length - 1);
    v.currentTime = Math.min(fin, Math.max(ini, v.currentTime + s));
    osd(`${s > 0 ? '+' : '−'}${Math.abs(s)} s`);
  }

  // Lo que se elige aquí se recuerda, para que siga igual en el siguiente vídeo.
  function ponerVolumen(vol, mudo) {
    const v = st.v;
    if (st.preferencias) Object.assign(st.preferencias, { vol, mudo, volElegido: true });
    v.muted = mudo;
    v.volume = vol;
  }

  function volumen(delta) {
    const v = st.v;
    ponerVolumen(Math.min(1, Math.max(0, Math.round((v.volume + delta) * 100) / 100)), false);
    osd(`Vol ${Math.round(v.volume * 100)} %`);
  }

  function velocidad(delta, fija) {
    const v = st.v;
    const vel = fija ?? Math.min(3, Math.max(0.25, Math.round((v.playbackRate + delta) * 100) / 100));
    if (st.preferencias) Object.assign(st.preferencias, { vel, velElegida: true });
    v.playbackRate = vel;
    osd(fmtVel(v.playbackRate));
  }

  function guardarFiltro() {
    try { chrome.storage.local.set({ filtroActivo: filtro.activo, filtroNivel: filtro.nivel }); } catch {}
  }

  function cambiarFiltro(delta) {
    if (st.nativo) return;
    if (delta > 0) {
      if (!filtro.activo) { filtro.activo = true; filtro.nivel = 10; } else filtro.nivel = Math.min(90, filtro.nivel + 10);
    } else if (filtro.activo) {
      if (filtro.nivel <= 10) filtro.activo = false; else filtro.nivel -= 10;
    }
    guardarFiltro();
    osd(filtro.activo ? `Filtro ${filtro.nivel} %` : 'Filtro desactivado');
  }

  function alternarFiltro() {
    if (st.nativo) return;
    filtro.activo = !filtro.activo;
    guardarFiltro();
    osd(filtro.activo ? `Filtro ${filtro.nivel} %` : 'Filtro desactivado');
  }

  function accion(nombre) {
    if (!st) return;
    const v = st.v;
    switch (nombre) {
      case 'playPausa':
        if (v.paused) v.play().catch(() => {});
        else { st.pausaUsuario = true; v.pause(); }
        osd(v.paused ? 'Pausa' : 'Reproduciendo');
        break;
      case 'atras': saltar(-cfg.pasoSegundos); break;
      case 'adelante': saltar(+cfg.pasoSegundos); break;
      case 'volMas': volumen(+cfg.pasoVolumen / 100); break;
      case 'volMenos': volumen(-cfg.pasoVolumen / 100); break;
      case 'silencio':
        ponerVolumen(v.volume, !v.muted);
        osd(v.muted ? 'Silencio' : `Vol ${Math.round(v.volume * 100)} %`);
        break;
      case 'velMas': velocidad(+0.25); break;
      case 'velMenos': velocidad(-0.25); break;
      case 'vel1': velocidad(0, 1); break;
      case 'filtroMas': cambiarFiltro(+1); break;
      case 'filtroMenos': cambiarFiltro(-1); break;
      case 'filtroOnOff': alternarFiltro(); break;
      case 'chuleta': alternarChuleta(); break;
      case 'escondido':
        if (cfg.pausarAlEsconder && !v.paused) { v.pause(); st.pausadoAlEsconder = true; }
        break;
      case 'mostrado':
        if (st.pausadoAlEsconder) { st.pausadoAlEsconder = false; v.play().catch(() => {}); }
        break;
      case 'volver':
        enviar({ tipo: 'volver' });
        cerrar();
        break;
    }
    st?.ui?.refrescar();
  }

  // ---------- Avisos en la página ----------

  function pastilla(css) {
    const e = document.createElement('div');
    e.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483647;max-width:360px;padding:10px 14px;border-radius:10px;' +
      'background:rgba(20,22,28,.94);color:#fff;font:500 13px/1.4 system-ui,"Segoe UI",sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35);' + css;
    (document.body || document.documentElement).append(e);
    return e;
  }

  function aviso(texto) {
    const e = pastilla('');
    e.textContent = 'PiPJ · ' + texto;
    setTimeout(() => e.remove(), 4500);
  }

  function botonAbrir() {
    const e = pastilla('cursor:pointer;border:1px solid #5b9cff;');
    e.textContent = 'PiPJ · Haz clic aquí para abrir la ventana flotante';
    e.addEventListener('click', () => { e.remove(); alternar(false); }, { once: true });
    setTimeout(() => e.remove(), 8000);
  }

  // ---------- Interfaz de la ventana flotante ----------

  const P = {
    play: 'M8 5v14l11-7z',
    pausa: 'M6 5h4v14H6zm8 0h4v14h-4z',
    atras: 'M11 18V6l-8.5 6 8.5 6zm.5-6 8.5 6V6l-8.5 6z',
    adelante: 'M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z',
    vol: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z',
    mudo: 'M3 9v6h4l5 5V4L7 9H3zm13.6 3 2.9-2.9-1.4-1.4-2.9 2.9-2.9-2.9-1.4 1.4 2.9 2.9-2.9 2.9 1.4 1.4 2.9-2.9 2.9 2.9 1.4-1.4z',
    filtro: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2v14a7 7 0 0 1 0-14z',
    volver: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7zM14 3v2h3.6l-9.8 9.8 1.4 1.4L19 6.4V10h2V3h-7z'
  };

  const fmt = (t) => {
    if (!isFinite(t) || t < 0) t = 0;
    t = Math.floor(t);
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    const ss = String(s).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  };

  function montarUI(s) {
    // El vídeo puede cambiar con la ventana abierta: siempre se lee de s.v.
    const { pw } = s;
    const d = pw.document;
    const sig = { signal: s.ac.signal };
    const FUENTE = 'system-ui,"Segoe UI",sans-serif';
    const ACENTO = '#5b9cff';

    const h = (tag, css = '') => { const e = d.createElement(tag); if (css) e.style.cssText = css; return e; };
    const NS = 'http://www.w3.org/2000/svg';
    const icono = (path, tam = 20) => {
      const svg = d.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', tam);
      svg.setAttribute('height', tam);
      svg.setAttribute('fill', 'currentColor');
      const p = d.createElementNS(NS, 'path');
      p.setAttribute('d', path);
      svg.append(p);
      return svg;
    };
    const boton = (titulo, alClic, ...hijos) => {
      const b = h('button', `all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:28px;height:28px;padding:0 4px;border-radius:6px;color:#fff;cursor:pointer;font:600 11px ${FUENTE};flex-shrink:0;transition:background .15s;`);
      b.title = titulo;
      b.append(...hijos);
      b.addEventListener('mouseenter', () => { b.style.background = 'rgba(255,255,255,.16)'; }, sig);
      b.addEventListener('mouseleave', () => { b.style.background = 'transparent'; }, sig);
      b.addEventListener('click', (e) => { e.stopPropagation(); alClic(e); mostrar(); }, sig);
      return b;
    };
    const texto = (t, css = '') => { const e = h('span', css); e.textContent = t; return e; };
    const teclasDe = (id) => A[id].teclas.map(globalThis.pipjVerTecla).join(' / ');
    const conTeclas = (...ids) => ids.map((id) => `${A[id].nombre} (${teclasDe(id)})`).join(' · ');

    // Filtro negro (encima del vídeo, debajo de los controles)
    // (el desenfoque va en una capa aparte: con opacidad, el backdrop-filter se atenuaría también)
    const capaBlur = h('div', 'position:absolute;inset:0;pointer-events:none;');
    const capaFiltro = h('div', 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .15s;');

    // Capa de clic (play/pausa) y OSD
    const capa = h('div', 'position:absolute;inset:0;');
    capa.addEventListener('click', () => accion('playPausa'), sig);

    const cajaOsd = h('div', `position:absolute;top:12px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:8px;background:rgba(0,0,0,.65);color:#fff;font:600 13px ${FUENTE};opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap;`);
    let tOsd = null;

    // Barra inferior
    const barra = h('div', 'position:absolute;left:0;right:0;bottom:0;padding:22px 8px 6px;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.78));transition:opacity .25s;');

    // Progreso
    const progWrap = h('div', 'position:relative;height:14px;display:flex;align-items:center;cursor:pointer;margin:0 4px;');
    const pista = h('div', 'position:relative;width:100%;height:4px;border-radius:2px;background:rgba(255,255,255,.25);overflow:hidden;transition:height .15s;');
    const cargado = h('div', 'position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(255,255,255,.3);');
    const lleno = h('div', `position:absolute;left:0;top:0;bottom:0;width:0;background:${ACENTO};`);
    const punto = h('div', 'position:absolute;top:50%;left:0;width:12px;height:12px;border-radius:50%;background:#fff;transform:translate(-50%,-50%) scale(0);transition:transform .15s;pointer-events:none;');
    const tip = h('div', `position:absolute;bottom:18px;left:0;transform:translateX(-50%);padding:2px 6px;border-radius:4px;background:rgba(0,0,0,.8);color:#fff;font:600 11px ${FUENTE};pointer-events:none;display:none;white-space:nowrap;`);
    pista.append(cargado, lleno);
    progWrap.append(pista, punto, tip);

    // Fila de botones
    const fila = h('div', 'display:flex;align-items:center;gap:2px;margin-top:2px;color:#fff;');
    const bAtras = boton(conTeclas('atras'), () => accion('atras'), icono(P.atras, 18), texto(''));
    const bPlay = boton(conTeclas('playPausa'), () => accion('playPausa'), icono(P.pausa));
    const bAdelante = boton(conTeclas('adelante'), () => accion('adelante'), texto(''), icono(P.adelante, 18));
    const tiempo = texto('', `color:#fff;font:500 11px ${FUENTE};margin-left:6px;white-space:nowrap;opacity:.9;font-variant-numeric:tabular-nums;`);
    const hueco = h('div', 'flex:1;');
    const bMute = boton(`${conTeclas('silencio')} · rueda: volumen`, () => accion('silencio'), icono(P.vol));
    const volWrap = h('div', 'position:relative;width:64px;height:20px;display:flex;align-items:center;cursor:pointer;margin-right:4px;flex-shrink:0;');
    const volPista = h('div', 'position:relative;width:100%;height:3px;border-radius:2px;background:rgba(255,255,255,.25);overflow:hidden;');
    const volLleno = h('div', 'position:absolute;left:0;top:0;bottom:0;width:0;background:#fff;');
    volPista.append(volLleno);
    volWrap.append(volPista);
    const bFiltro = boton(`${conTeclas('filtroOnOff', 'filtroMas', 'filtroMenos')} · rueda: más / menos`, () => accion('filtroOnOff'),
      icono(P.filtro, 18), texto('', 'min-width:0;'));
    const bVel = boton(`Velocidad · clic: subir · clic derecho: bajar · rueda: ajustar · ${teclasDe('vel1')}: 1x`, () => accion('velMas'), texto('1x', 'min-width:30px;text-align:center;'));
    const bVolver = boton('Volver a la pestaña (cierra la ventana flotante)', () => accion('volver'), icono(P.volver, 18));
    const bTeclas = boton(conTeclas('chuleta'), () => accion('chuleta'), texto('?', 'font-size:15px;'));
    bTeclas.dataset.pipj = 'boton-teclas';
    fila.append(bAtras, bPlay, bAdelante, tiempo, hueco, bMute, volWrap, bFiltro, bVel, bTeclas, bVolver);
    barra.append(progWrap, fila);

    // El hueco del vídeo, con todo lo que va encima. El <video> entra por el <slot>.
    const caja = h('div', 'position:absolute;inset:0;overflow:hidden;background:#000;');
    caja.dataset.pipj = 'caja';
    caja.append(d.createElement('slot'), capaBlur, capaFiltro, capa, cajaOsd, barra);
    s.sombra.append(caja);

    // Chuleta: a un lado del hueco del vídeo o, si no hay sitio, encima
    const panel = h('div', `position:absolute;top:0;bottom:0;box-sizing:border-box;width:min(${ANCHO_CHULETA}px,100%);padding:8px 12px 12px;overflow-y:auto;` +
      `scrollbar-width:thin;scrollbar-color:#4a5163 transparent;background:#14161b;color:#e7e9ee;font:12px/1.35 ${FUENTE};cursor:default;`);
    panel.dataset.pipj = 'chuleta';
    panel.addEventListener('wheel', (e) => e.stopPropagation(), { ...sig, passive: true }); // aquí la rueda desplaza la lista
    const LADOS = { derecha: ['left', 'right'], izquierda: ['right', 'left'] };

    /** Deja quieto el hueco del vídeo, en píxeles, mientras la ventana cambia de ancho por ese lado. */
    function fijarHueco(lado) {
      const w = caja.getBoundingClientRect().width;
      const [fijo, libre] = LADOS[lado];
      Object.assign(caja.style, { width: `${w}px`, [fijo]: '0', [libre]: 'auto' });
      Object.assign(panel.style, { [fijo]: `${w}px`, [libre]: 'auto' });
      if (!panel.isConnected) { s.sombra.append(panel); pintarChuleta(); }
    }

    /** Sitio definitivo: 'derecha', 'izquierda', 'encima' o nada (cerrada). */
    function colocarChuleta(lado) {
      Object.assign(caja.style, { width: 'auto', left: '0', right: '0' });
      Object.assign(panel.style, { left: 'auto', right: 'auto' });
      if (LADOS[lado]) caja.style[LADOS[lado][1]] = `${ANCHO_CHULETA}px`;
      if (!lado) panel.remove();
      else {
        panel.style[lado === 'izquierda' ? 'left' : 'right'] = '0';
        panel.style.background = lado === 'encima' ? 'rgba(20,22,27,.92)' : '#14161b';
        if (!panel.isConnected) s.sombra.append(panel);
        pintarChuleta();
      }
      adaptar();
    }

    function pintarChuleta() {
      if (!panel.isConnected) return;
      const arriba = panel.scrollTop;
      const est = s.apoyo;
      const fallidos = Object.fromEntries((est.fallidos || []).map((f) => [f.accion, f]));
      const titulo = (t) => texto(t, 'display:block;margin:10px 0 4px;color:#8fb8ff;font-weight:650;font-size:11.5px;');
      const nota = (t) => texto(t, 'display:block;margin:0 0 4px;color:#e5a84a;font-size:11.5px;');
      const linea = (nombre, teclas, apagada) => {
        const l = h('div', `display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:21px;${apagada ? 'opacity:.5;' : ''}`);
        const t = h('span', 'display:flex;gap:4px;flex-shrink:0;');
        for (const k of teclas) t.append(texto(k, 'padding:0 5px;border-radius:4px;background:#2a2f3b;color:#fff;font-size:11px;line-height:17px;white-space:nowrap;'));
        l.append(texto(nombre, 'min-width:0;'), t);
        return l;
      };
      const nombreDe = (a) => (a.detalle ? `${a.nombre} ${a.detalle(cfg)}` : a.nombre);
      const acciones = Object.entries(A);
      const bX = boton('Cerrar', () => accion('chuleta'), texto('✕', 'font-size:12px;'));
      const cab = h('div', 'display:flex;align-items:center;justify-content:space-between;font-weight:700;font-size:13px;');
      cab.append(texto('Teclas'), bX);

      const enVentana = acciones.filter(([, a]) => a.teclas).map(([, a]) => linea(nombreDe(a), a.teclas.map(globalThis.pipjVerTecla)));
      if (cfg[A.abrirCerrar.atajo]) enVentana.push(linea(A.abrirCerrar.nombre, [globalThis.pipjVerAtajo(cfg[A.abrirCerrar.atajo])]));

      const globales = [];
      for (const [id, a] of acciones) {
        if (!a.atajo || a.ambito || !cfg[a.atajo]) continue; // desactivado: no sale
        const f = est.conectado && fallidos[id]?.atajo === cfg[a.atajo] ? fallidos[id] : null;
        globales.push(linea(nombreDe(a), [globalThis.pipjVerAtajo(cfg[a.atajo])], !est.conectado || !!f));
        if (f) globales.push(nota(/otro programa/.test(f.motivo) ? 'Ocupado por otro programa' : f.motivo));
      }
      if (globales.length) globales.unshift(titulo('Desde cualquier programa'), ...(est.conectado ? [] : [nota('El programa de apoyo no está conectado')]));

      panel.replaceChildren(cab, titulo('En la ventana'), ...enVentana, ...globales,
        titulo('Ratón'), ...globalThis.PIPJ_RATON.map(([que, como]) => linea(que, [como])));
      panel.scrollTop = arriba;
    }

    // Arrastre genérico (progreso y volumen)
    const arrastre = (zona, alMover) => {
      let activo = false;
      zona.addEventListener('pointerdown', (e) => { e.stopPropagation(); activo = true; zona.setPointerCapture(e.pointerId); alMover(e.clientX); mostrar(); }, sig);
      zona.addEventListener('pointermove', (e) => { if (activo) alMover(e.clientX); }, sig);
      const fin = () => { activo = false; };
      zona.addEventListener('pointerup', fin, sig);
      zona.addEventListener('pointercancel', fin, sig);
      zona.addEventListener('click', (e) => e.stopPropagation(), sig);
      return () => activo;
    };

    const rango = () => {
      const { duration: dur, seekable: sk } = s.v;
      if (isFinite(dur)) return [0, dur];
      if (sk && sk.length) return [sk.start(0), sk.end(sk.length - 1)];
      return null;
    };
    const fraccion = (zona, x) => {
      const r = zona.getBoundingClientRect();
      return Math.min(1, Math.max(0, (x - r.left) / (r.width || 1)));
    };

    const progArrastrando = arrastre(progWrap, (x) => {
      const rg = rango();
      if (!rg) return;
      s.v.currentTime = rg[0] + fraccion(pista, x) * (rg[1] - rg[0]);
      refrescar();
    });
    const volArrastrando = arrastre(volWrap, (x) => {
      ponerVolumen(Math.round(fraccion(volPista, x) * 100) / 100, false);
      refrescar();
    });

    progWrap.addEventListener('mouseenter', () => { pista.style.height = '6px'; punto.style.transform = 'translate(-50%,-50%) scale(1)'; }, sig);
    progWrap.addEventListener('mouseleave', () => { pista.style.height = '4px'; punto.style.transform = 'translate(-50%,-50%) scale(0)'; tip.style.display = 'none'; }, sig);
    progWrap.addEventListener('mousemove', (e) => {
      const rg = rango();
      if (!rg) return;
      const f = fraccion(pista, e.clientX);
      tip.textContent = isFinite(s.v.duration) ? fmt(rg[0] + f * (rg[1] - rg[0])) : `−${fmt((1 - f) * (rg[1] - rg[0]))}`;
      tip.style.left = `${f * 100}%`;
      tip.style.display = 'block';
    }, sig);

    bFiltro.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); accion(e.deltaY < 0 ? 'filtroMas' : 'filtroMenos'); mostrar(); }, { ...sig, passive: false });
    bVel.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); accion('velMenos'); mostrar(); }, sig);
    bVel.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); accion(e.deltaY < 0 ? 'velMas' : 'velMenos'); mostrar(); }, { ...sig, passive: false });

    // Rueda: volumen
    d.addEventListener('wheel', (e) => {
      e.preventDefault();
      accion(e.deltaY < 0 ? 'volMas' : 'volMenos');
      mostrar();
    }, { ...sig, passive: false });

    // Teclado dentro de la ventana flotante
    d.addEventListener('keydown', (e) => {
      if (coincide(e, atajoPestana)) { e.preventDefault(); cerrar(); return; }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const tecla = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const a = globalThis.PIPJ_TECLAS_VENTANA[tecla];
      if (!a) return;
      e.preventDefault();
      accion(a);
      mostrar();
    }, sig);

    // Autoocultar
    let tOcultar = null, encima = false;
    const ocultar = () => {
      if (encima || s.v.paused || progArrastrando() || volArrastrando()) return;
      barra.style.opacity = '0';
      d.body.style.cursor = 'none';
    };
    function mostrar() {
      barra.style.opacity = '1';
      d.body.style.cursor = '';
      pw.clearTimeout(tOcultar);
      tOcultar = pw.setTimeout(ocultar, Number(cfg.ocultarControlesMs) || 2500);
    }
    d.addEventListener('mousemove', mostrar, sig);
    d.documentElement.addEventListener('mouseleave', () => { encima = false; pw.clearTimeout(tOcultar); pw.setTimeout(ocultar, 400); }, sig);
    barra.addEventListener('mouseenter', () => { encima = true; }, sig);
    barra.addEventListener('mouseleave', () => { encima = false; mostrar(); }, sig);

    // Adaptar a ventanas estrechas
    const adaptar = () => {
      // Si se estrecha tanto que casi no queda vídeo, la chuleta pasa encima
      if (!s.cambiandoChuleta && LADOS[s.chuleta] && pw.innerWidth < ANCHO_CHULETA + 160) {
        s.chuleta = 'encima';
        colocarChuleta('encima');
        return;
      }
      const w = caja.getBoundingClientRect().width;
      volWrap.style.display = w < 410 ? 'none' : 'flex';
      tiempo.style.display = w < 330 ? 'none' : '';
      bVolver.style.display = w < 260 ? 'none' : 'inline-flex';
      bFiltro.lastChild.style.display = w < 370 ? 'none' : '';
      bAtras.lastChild.style.display = bAdelante.firstChild.style.display = w < 270 ? 'none' : '';
    };
    pw.addEventListener('resize', adaptar, sig);

    // Refresco de estado
    let ultimoPlay = null, ultimoMudo = null;
    function refrescar() {
      const v = s.v;
      if (!v) return;
      const dur = v.duration;
      const rg = rango();
      const vivo = dur === Infinity;
      progWrap.style.display = rg && (!vivo || rg[1] - rg[0] > 30) ? 'flex' : 'none';
      if (rg && rg[1] > rg[0]) {
        const f = Math.min(1, Math.max(0, (v.currentTime - rg[0]) / (rg[1] - rg[0])));
        lleno.style.width = `${f * 100}%`;
        punto.style.left = `${f * 100}%`;
      }
      cargado.style.width = isFinite(dur) && dur > 0 && v.buffered.length
        ? `${Math.min(100, (v.buffered.end(v.buffered.length - 1) / dur) * 100)}%` : '0';
      tiempo.textContent = vivo ? '● EN DIRECTO' : isNaN(dur) ? '' : `${fmt(v.currentTime)} / ${fmt(dur)}`;
      if (ultimoPlay !== v.paused) { ultimoPlay = v.paused; bPlay.replaceChildren(icono(v.paused ? P.play : P.pausa)); }
      const mudo = v.muted || v.volume === 0;
      if (ultimoMudo !== mudo) { ultimoMudo = mudo; bMute.replaceChildren(icono(mudo ? P.mudo : P.vol)); }
      volLleno.style.width = `${(v.muted ? 0 : v.volume) * 100}%`;
      bVel.firstChild.textContent = fmtVel(v.playbackRate);
      const blur = filtro.activo ? Math.min(10, Math.max(0, Number(cfg.desenfoqueFiltro) || 0)) : 0;
      capaFiltro.style.opacity = filtro.activo ? String(filtro.nivel / 100) : '0';
      capaBlur.style.backdropFilter = blur ? `blur(${blur}px)` : 'none';
      bFiltro.lastChild.textContent = filtro.activo ? `${filtro.nivel}%` : '';
      bFiltro.style.opacity = filtro.activo ? '1' : '.6';
      const paso = String(cfg.pasoSegundos);
      bAtras.lastChild.textContent = paso;
      bAdelante.firstChild.textContent = paso;
    }
    /** Ata la interfaz a un vídeo. La señal se corta cuando se cambia por otro. */
    function conectar(v, sigVideo) {
      for (const ev of ['timeupdate', 'progress', 'volumechange', 'ratechange', 'play', 'pause', 'durationchange', 'loadedmetadata', 'seeked', 'emptied', 'ended']) {
        v.addEventListener(ev, refrescar, sigVideo);
      }
      v.addEventListener('pause', mostrar, sigVideo);
      refrescar();
      mostrar();
    }

    function osdTexto(t, ms = 900) {
      cajaOsd.textContent = t;
      cajaOsd.style.opacity = '1';
      pw.clearTimeout(tOsd);
      tOsd = pw.setTimeout(() => { cajaOsd.style.opacity = '0'; }, ms);
    }

    adaptar();

    return {
      osd: osdTexto,
      fijarHueco,
      colocarChuleta,
      pintarChuleta,
      medidaCaja() { const c = caja.getBoundingClientRect(); return { w: c.width, h: c.height }; },
      refrescar,
      conectar,
      destruir() {
        pw.clearTimeout(tOcultar);
        pw.clearTimeout(tOsd);
      }
    };
  }
})();
