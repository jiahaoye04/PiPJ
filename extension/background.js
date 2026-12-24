// PiPJ — fondo: conecta con el programa de apoyo (atajos globales) y enruta órdenes a la pestaña.

if (typeof importScripts === 'function' && !globalThis.PIPJ_DEFAULTS) importScripts('defaults.js');

const D = globalThis.PIPJ_DEFAULTS;
const HOST = 'com.jiahao.pipj';
let puerto = null;

// ---------- Programa de apoyo (native messaging) ----------

let colaEstado = Promise.resolve();
function guardarEstadoHost(parcial) {
  // En cola: "hola" y "estado" llegan seguidos y no deben pisarse.
  colaEstado = colaEstado.then(async () => {
    const { hostEstado = {} } = await chrome.storage.session.get('hostEstado');
    const estado = { ...hostEstado, ...parcial, ts: Date.now() };
    await chrome.storage.session.set({ hostEstado: estado });
    aPip({ cmd: 'apoyo', estado }); // la ventana abierta lo enseña en la chuleta
  }).catch(() => {});
  return colaEstado;
}

function enviarHost(msg) {
  if (!puerto) return;
  try { puerto.postMessage(msg); } catch { /* puerto cerrándose */ }
}

function conectar() {
  if (puerto) return;
  let p;
  try {
    p = chrome.runtime.connectNative(HOST);
  } catch (e) {
    guardarEstadoHost({ conectado: false, ajusta: false, error: String(e?.message || e), registrados: [], fallidos: [] });
    return;
  }
  puerto = p;
  p.onMessage.addListener(onHost);
  p.onDisconnect.addListener(() => {
    const err = chrome.runtime.lastError?.message || 'Desconectado';
    if (puerto === p) puerto = null;
    guardarEstadoHost({ conectado: false, ajusta: false, error: err, registrados: [], fallidos: [] });
  });
  enviarConfig();
}

async function enviarConfig() {
  if (!puerto) return;
  const c = await chrome.storage.sync.get(D);
  const atajos = {};
  for (const [accion, clave] of Object.entries(globalThis.PIPJ_ATAJOS_GLOBALES)) atajos[accion] = c[clave] || '';
  enviarHost({ type: 'config', atajos, tamanos: { tam1: c.tam1, tam2: c.tam2, tam3: c.tam3 } });
  const { pip } = await chrome.storage.session.get('pip');
  if (pip) enviarHost({ type: 'pip-abierto', rect: pip.rect || null, medidas: pip.medidas || null });
}

async function onHost(m) {
  switch (m?.type) {
    case 'hola':
      guardarEstadoHost({ conectado: true, version: m.version, ajusta: !!m.ajusta, error: null });
      break;
    case 'estado':
      guardarEstadoHost({ registrados: m.registrados || [], fallidos: m.fallidos || [] });
      break;
    case 'atajo':
      aPip({ cmd: m.accion });
      break;
    case 'ajustado':
      aPip({ cmd: 'ajustado', w: m.w, h: m.h });
      break;
    case 'escondido':
    case 'mostrado':
      aPip({ cmd: m.type });
      break;
  }
}

// ---------- Ventana flotante activa ----------

async function aPip(msg) {
  const { pip } = await chrome.storage.session.get('pip');
  if (!pip) return;
  try {
    await chrome.tabs.sendMessage(pip.tabId, msg, { frameId: pip.frameId });
  } catch {
    await chrome.storage.session.remove('pip');
    enviarHost({ type: 'pip-cerrado' });
  }
}

chrome.runtime.onMessage.addListener((m, sender, responder) => {
  const tabId = sender.tab?.id;
  const frameId = sender.frameId ?? 0;
  switch (m?.tipo) {
    case 'pip-abierto':
      chrome.storage.session.set({ pip: { tabId, frameId, rect: m.rect || null, medidas: m.medidas || null, nativo: !!m.nativo } });
      enviarHost({ type: 'pip-abierto', rect: m.rect || null, medidas: m.medidas || null });
      break;
    case 'pip-rect':
      chrome.storage.session.get('pip').then(({ pip }) => {
        if (!pip || pip.tabId !== tabId) return;
        chrome.storage.session.set({ pip: { ...pip, rect: m.rect, medidas: m.medidas || pip.medidas } });
        enviarHost({ type: 'pip-rect', rect: m.rect, medidas: m.medidas || null });
      });
      break;
    case 'pip-tamano':
      chrome.storage.session.get('pip').then(({ pip }) => {
        if (!pip || pip.tabId !== tabId) return;
        enviarHost({ type: 'pip-tamano', w: m.w, h: m.h, marcoW: m.marcoW, marcoH: m.marcoH, mas: m.mas, ancla: m.ancla });
      });
      break;
    case 'estado-apoyo':
      chrome.storage.session.get('hostEstado').then(({ hostEstado }) => responder(hostEstado || {}));
      return true; // responde luego
    case 'pip-cerrado':
      chrome.storage.session.get('pip').then(({ pip }) => {
        if (pip && pip.tabId === tabId && pip.frameId === frameId) {
          chrome.storage.session.remove('pip');
          enviarHost({ type: 'pip-cerrado' });
        }
      });
      break;
    case 'volver':
      if (tabId != null) {
        chrome.tabs.update(tabId, { active: true });
        if (sender.tab.windowId != null) chrome.windows.update(sender.tab.windowId, { focused: true });
      }
      break;
    case 'reconectar':
      if (puerto) { try { puerto.disconnect(); } catch {} puerto = null; }
      conectar();
      responder(true);
      break;
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const { pip } = await chrome.storage.session.get('pip');
  if (pip && pip.tabId === tabId) {
    await chrome.storage.session.remove('pip');
    enviarHost({ type: 'pip-cerrado' });
  }
});

// ---------- Icono de la extensión ----------

chrome.action.onClicked.addListener(async (tab) => {
  if (tab?.id == null) return;
  const { pip } = await chrome.storage.session.get('pip');
  if (pip && pip.tabId === tab.id) return aPip({ cmd: 'cerrar' });
  const orden = { cmd: 'alternar', desdeIcono: true };
  try {
    await chrome.tabs.sendMessage(tab.id, orden, { frameId: 0 });
  } catch {
    // Pestaña abierta antes de instalar la extensión: inyectar y reintentar.
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['defaults.js', 'content.js'] });
      await chrome.tabs.sendMessage(tab.id, orden, { frameId: 0 });
    } catch { /* página protegida (ajustes del navegador, tienda…) */ }
  }
});

// ---------- Ciclo de vida ----------

chrome.storage.onChanged.addListener((ch, area) => { if (area === 'sync') enviarConfig(); });
chrome.runtime.onStartup.addListener(conectar);
chrome.runtime.onInstalled.addListener(() => { chrome.storage.session.remove('pip'); conectar(); });
chrome.alarms.create('pipj-host', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'pipj-host') conectar(); });
conectar();
