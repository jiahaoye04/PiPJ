// PiPJ — valores por defecto y utilidades compartidas (fondo, página y opciones).
// Se asigna a globalThis para que inyectarlo dos veces no rompa nada.

globalThis.PIPJ_VERSION = '2.1.0';

globalThis.PIPJ_DEFAULTS = {
  // Atajo dentro de la pestaña (abre / cierra la ventana flotante)
  atajoPestana: 'Alt+P',

  // Atajos globales (los registra el programa de apoyo; vacío = desactivado)
  atajoEsconder: 'Ctrl+Alt+P',
  atajoVolMas: 'Ctrl+Alt+Arriba',
  atajoVolMenos: 'Ctrl+Alt+Abajo',
  atajoAtras: 'Ctrl+Alt+Izquierda',
  atajoAdelante: 'Ctrl+Alt+Derecha',
  atajoPlayPausa: 'Ctrl+Alt+Espacio',
  atajoTam1: 'Ctrl+Alt+1',
  atajoTam2: 'Ctrl+Alt+2',
  atajoTam3: 'Ctrl+Alt+3',
  atajoFiltroMas: 'Ctrl+Alt+AvPag',
  atajoFiltroMenos: 'Ctrl+Alt+RePag',
  atajoFiltroOnOff: 'Ctrl+Alt+0',

  // Tamaños rápidos (% del ancho del área de trabajo del monitor)
  tam1: 25,
  tam2: 33,
  tam3: 50,

  // Comportamiento
  pausarAlEsconder: false,
  pasoSegundos: 5,
  pasoVolumen: 5,
  ocultarControlesMs: 2500,

  // Filtro negro: desenfoque (px) que se añade mientras está activo; 0 = sin desenfoque
  desenfoqueFiltro: 0
};

// Acción global -> clave de configuración
globalThis.PIPJ_ATAJOS_GLOBALES = {
  esconder: 'atajoEsconder',
  volMas: 'atajoVolMas',
  volMenos: 'atajoVolMenos',
  atras: 'atajoAtras',
  adelante: 'atajoAdelante',
  playPausa: 'atajoPlayPausa',
  tam1: 'atajoTam1',
  tam2: 'atajoTam2',
  tam3: 'atajoTam3',
  filtroMas: 'atajoFiltroMas',
  filtroMenos: 'atajoFiltroMenos',
  filtroOnOff: 'atajoFiltroOnOff'
};

// Nombres de tecla admitidos -> event.code. Debe coincidir con TECLAS de pipj_host.py.
globalThis.PIPJ_TECLAS = {
  espacio: ['Space'], space: ['Space'],
  arriba: ['ArrowUp'], up: ['ArrowUp'],
  abajo: ['ArrowDown'], down: ['ArrowDown'],
  izquierda: ['ArrowLeft'], left: ['ArrowLeft'],
  derecha: ['ArrowRight'], right: ['ArrowRight'],
  inicio: ['Home'], home: ['Home'],
  fin: ['End'], end: ['End'],
  repag: ['PageUp'], pageup: ['PageUp'],
  avpag: ['PageDown'], pagedown: ['PageDown'],
  insert: ['Insert'], ins: ['Insert'],
  supr: ['Delete'], delete: ['Delete'], del: ['Delete'],
  'más': ['Equal', 'NumpadAdd'], mas: ['Equal', 'NumpadAdd'], plus: ['Equal', 'NumpadAdd'],
  menos: ['Minus', 'NumpadSubtract'], minus: ['Minus', 'NumpadSubtract']
};

/**
 * Convierte "Ctrl+Alt+P" en { ctrl, alt, shift, meta, codes }.
 * Devuelve null si el texto está vacío; lanza Error si no es válido.
 */
globalThis.pipjParsearAtajo = function (texto) {
  const partes = String(texto || '').split('+').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!partes.length) return null;
  const MODS = { ctrl: 'ctrl', control: 'ctrl', alt: 'alt', shift: 'shift', mayus: 'shift', 'mayús': 'shift', win: 'meta', meta: 'meta' };
  const r = { ctrl: false, alt: false, shift: false, meta: false, codes: [] };
  for (const p of partes.slice(0, -1)) {
    const m = MODS[p];
    if (!m) throw new Error(`Modificador desconocido: «${p}»`);
    r[m] = true;
  }
  const k = partes[partes.length - 1];
  if (/^[a-z]$/.test(k)) r.codes = ['Key' + k.toUpperCase()];
  else if (/^[0-9]$/.test(k)) r.codes = ['Digit' + k, 'Numpad' + k];
  else if (/^f([1-9]|1[0-9]|2[0-4])$/.test(k)) r.codes = [k.toUpperCase()];
  else if (globalThis.PIPJ_TECLAS[k]) r.codes = globalThis.PIPJ_TECLAS[k];
  else throw new Error(`Tecla desconocida: «${k}»`);
  if (!(r.ctrl || r.alt || r.shift || r.meta)) throw new Error('Añade al menos un modificador (Ctrl, Alt, Shift o Win)');
  return r;
};
