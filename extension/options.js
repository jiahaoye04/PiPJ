// PiPJ — página de opciones.

const D = globalThis.PIPJ_DEFAULTS;
const $ = (id) => document.getElementById(id);

const ATAJOS = [
  ['atajoPestana', 'Abrir / cerrar en la pestaña', 'pestaña'],
  ['atajoEsconder', 'Esconder / mostrar la ventana', 'global'],
  ['atajoVolMas', 'Subir volumen', 'global'],
  ['atajoVolMenos', 'Bajar volumen', 'global'],
  ['atajoAtras', 'Retroceder', 'global'],
  ['atajoAdelante', 'Avanzar', 'global'],
  ['atajoPlayPausa', 'Play / pausa', 'global'],
  ['atajoTam1', 'Tamaño rápido 1', 'global'],
  ['atajoTam2', 'Tamaño rápido 2', 'global'],
  ['atajoTam3', 'Tamaño rápido 3', 'global'],
  ['atajoFiltroMas', 'Filtro negro: más oscuro', 'global'],
  ['atajoFiltroMenos', 'Filtro negro: menos oscuro', 'global'],
  ['atajoFiltroOnOff', 'Filtro negro: activar / desactivar', 'global']
];

const AJUSTES = [
  ['pausarAlEsconder', 'Pausar al esconder (y reanudar al mostrar)', 'check'],
  ['pasoSegundos', 'Salto adelante / atrás (s)', 'num', 1, 120],
  ['pasoVolumen', 'Paso de volumen (%)', 'num', 1, 50],
  ['tam1', 'Tamaño rápido 1 (% del ancho de pantalla)', 'num', 10, 90],
  ['tam2', 'Tamaño rápido 2 (% del ancho de pantalla)', 'num', 10, 90],
  ['tam3', 'Tamaño rápido 3 (% del ancho de pantalla)', 'num', 10, 90],
  ['ocultarControlesMs', 'Ocultar controles tras (ms sin mover el ratón)', 'num', 500, 10000],
  ['desenfoqueFiltro', 'Desenfoque con el filtro negro (px, 0 = sin desenfoque)', 'num', 0, 10]
];

const ACCION_DE_CLAVE = Object.fromEntries(Object.entries(globalThis.PIPJ_ATAJOS_GLOBALES).map(([a, c]) => [c, a]));

const CODIGO_A_NOMBRE = {
  Space: 'Espacio', ArrowUp: 'Arriba', ArrowDown: 'Abajo', ArrowLeft: 'Izquierda', ArrowRight: 'Derecha',
  Home: 'Inicio', End: 'Fin', PageUp: 'RePag', PageDown: 'AvPag', Insert: 'Insert', Delete: 'Supr',
  Equal: 'Más', NumpadAdd: 'Más', Minus: 'Menos', NumpadSubtract: 'Menos'
};

const estiloInput = 'width:100%;box-sizing:border-box;background:#0f1115;color:#e7e9ee;border:1px solid #333a4a;border-radius:8px;padding:6px 10px;font:inherit;font-size:13px;outline:none;';

let cfg = { ...D };
let tGuardado = null;

function guardar(parcial) {
  Object.assign(cfg, parcial);
  chrome.storage.sync.set(parcial);
  const g = $('guardado');
  g.style.opacity = '1';
  clearTimeout(tGuardado);
  tGuardado = setTimeout(() => { g.style.opacity = '0'; }, 1200);
}

function etiqueta(texto, sub) {
  const l = document.createElement('label');
  l.style.cssText = 'color:#d4d8e1;';
  l.textContent = texto;
  if (sub) {
    const s = document.createElement('span');
    s.style.cssText = 'margin-left:8px;color:#6f778a;font-size:11.5px;';
    s.textContent = sub;
    l.append(s);
  }
  return l;
}

function nombreDesdeEvento(e) {
  const c = e.code;
  if (/^Key[A-Z]$/.test(c)) return c.slice(3);
  if (/^(Digit|Numpad)[0-9]$/.test(c)) return c.slice(-1);
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(c)) return c;
  return CODIGO_A_NOMBRE[c] || null;
}

function pintarAtajos() {
  const cont = $('atajos');
  cont.replaceChildren();
  for (const [clave, texto, tipo] of ATAJOS) {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.readOnly = true;
    inp.value = cfg[clave] || '';
    inp.placeholder = 'Desactivado';
    inp.dataset.clave = clave;
    inp.style.cssText = estiloInput + 'cursor:pointer;text-align:center;';
    inp.addEventListener('focus', () => { inp.style.borderColor = '#5b9cff'; });
    inp.addEventListener('blur', () => { inp.style.borderColor = '#333a4a'; validar(inp); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') return;
      e.preventDefault();
      if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
      const sinMods = !(e.ctrlKey || e.altKey || e.shiftKey || e.metaKey);
      if (sinMods && (e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Escape')) {
        inp.value = '';
      } else {
        const tecla = nombreDesdeEvento(e);
        if (!tecla) return;
        const partes = [];
        if (e.ctrlKey) partes.push('Ctrl');
        if (e.altKey) partes.push('Alt');
        if (e.shiftKey) partes.push('Shift');
        if (e.metaKey) partes.push('Win');
        partes.push(tecla);
        inp.value = partes.join('+');
      }
      if (validar(inp)) guardar({ [clave]: inp.value });
    });
    cont.append(etiqueta(texto, tipo), inp);
  }
  marcarFallidos();
}

function validar(inp) {
  try {
    globalThis.pipjParsearAtajo(inp.value);
    inp.title = '';
    inp.style.borderColor = document.activeElement === inp ? '#5b9cff' : '#333a4a';
    inp.style.color = '#e7e9ee';
    return true;
  } catch (e) {
    inp.title = e.message;
    inp.style.borderColor = '#e5636a';
    inp.style.color = '#ffb4b8';
    return false;
  }
}

function pintarAjustes() {
  const cont = $('ajustes');
  cont.replaceChildren();
  for (const [clave, texto, tipo, min, max] of AJUSTES) {
    let inp;
    if (tipo === 'check') {
      inp = document.createElement('input');
      inp.type = 'checkbox';
      inp.checked = !!cfg[clave];
      inp.style.cssText = 'width:18px;height:18px;accent-color:#5b9cff;justify-self:start;cursor:pointer;';
      inp.addEventListener('change', () => guardar({ [clave]: inp.checked }));
    } else {
      inp = document.createElement('input');
      inp.type = 'number';
      inp.min = min;
      inp.max = max;
      inp.value = cfg[clave];
      inp.style.cssText = estiloInput;
      inp.addEventListener('change', () => {
        const n = Math.round(Number(inp.value));
        if (!Number.isFinite(n)) { inp.value = cfg[clave]; return; }
        const val = Math.min(max, Math.max(min, n));
        inp.value = val;
        guardar({ [clave]: val });
      });
    }
    cont.append(etiqueta(texto), inp);
  }
}

function marcarFallidos(fallidos = window.__fallidos || []) {
  window.__fallidos = fallidos;
  const porAccion = Object.fromEntries(fallidos.map((f) => [f.accion, f]));
  for (const inp of document.querySelectorAll('#atajos input')) {
    const f = porAccion[ACCION_DE_CLAVE[inp.dataset.clave]];
    if (f && inp.value === f.atajo) {
      inp.style.borderColor = '#e5a84a';
      inp.title = `No se ha podido registrar: ${f.motivo}`;
    } else {
      validar(inp);
    }
  }
}

function pintarEstado(e = {}) {
  const el = $('estadoHost');
  el.replaceChildren();
  const linea = (texto, color) => {
    const d = document.createElement('div');
    d.style.color = color || '#b7bdca';
    d.textContent = texto;
    el.append(d);
  };
  if (e.conectado) {
    linea(`● Conectado${e.version ? ` (v${e.version})` : ''}. Atajos globales activos: ${(e.registrados || []).length}.`, '#7fd6a0');
    for (const f of e.fallidos || []) linea(`⚠ ${f.atajo}: ${f.motivo}. Elige otra combinación.`, '#e5a84a');
  } else {
    linea('● No conectado. La ventana flotante funciona igual, pero sin atajos globales ni «esconder».', '#e5a84a');
    linea('Para activarlos, ejecuta instalar.bat (carpeta de PiPJ) y pulsa «Reintentar conexión».');
    if (e.error) linea(`Detalle: ${e.error}`, '#6f778a');
  }
  marcarFallidos(e.conectado ? e.fallidos || [] : []);
}

$('version').textContent = `Versión ${globalThis.PIPJ_VERSION}`;

$('reconectar').addEventListener('click', () => {
  chrome.runtime.sendMessage({ tipo: 'reconectar' }).catch(() => {});
});

$('restablecer').addEventListener('click', () => {
  if (!confirm('¿Restablecer todos los atajos y ajustes a los valores por defecto?')) return;
  cfg = { ...D };
  chrome.storage.sync.set(cfg);
  pintarAtajos();
  pintarAjustes();
  guardar({});
});

chrome.storage.sync.get(D, (v) => {
  cfg = { ...D, ...v };
  pintarAtajos();
  pintarAjustes();
});

chrome.storage.session.get('hostEstado', ({ hostEstado }) => pintarEstado(hostEstado));
chrome.storage.onChanged.addListener((ch, area) => {
  if (area === 'session' && ch.hostEstado) pintarEstado(ch.hostEstado.newValue);
});
