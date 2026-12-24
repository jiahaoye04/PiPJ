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

// Todas las acciones, con su nombre y sus teclas. Es el único sitio donde se escriben: de aquí
// salen el teclado de la ventana, la chuleta, los botones y la lista de Opciones.
//   nombre   cómo se llama
//   teclas   dentro de la ventana flotante (event.key, en minúscula)
//   tambien  otras teclas que hacen lo mismo y no se enseñan
//   atajo    clave de configuración de su atajo
//   ambito   dónde vale ese atajo; si no se dice, en cualquier programa
//   detalle  un dato de la configuración que acompaña al nombre
globalThis.PIPJ_ACCIONES = {
  abrirCerrar: { nombre: 'Abrir / cerrar', atajo: 'atajoPestana', ambito: 'pestaña' },
  esconder: { nombre: 'Esconder / mostrar', atajo: 'atajoEsconder' },
  playPausa: { nombre: 'Play / pausa', teclas: [' ', 'k'], atajo: 'atajoPlayPausa' },
  atras: { nombre: 'Retroceder', teclas: ['ArrowLeft', 'j'], atajo: 'atajoAtras', detalle: (c) => `${c.pasoSegundos} s` },
  adelante: { nombre: 'Avanzar', teclas: ['ArrowRight', 'l'], atajo: 'atajoAdelante', detalle: (c) => `${c.pasoSegundos} s` },
  volMas: { nombre: 'Subir volumen', teclas: ['ArrowUp'], atajo: 'atajoVolMas' },
  volMenos: { nombre: 'Bajar volumen', teclas: ['ArrowDown'], atajo: 'atajoVolMenos' },
  silencio: { nombre: 'Silencio', teclas: ['m'] },
  velMas: { nombre: 'Más rápido', teclas: ['+'], tambien: ['=', '>'] },
  velMenos: { nombre: 'Más lento', teclas: ['-'], tambien: ['<'] },
  vel1: { nombre: 'Velocidad normal', teclas: ['0'] },
  tam1: { nombre: 'Tamaño 1', atajo: 'atajoTam1', detalle: (c) => `${c.tam1} %` },
  tam2: { nombre: 'Tamaño 2', atajo: 'atajoTam2', detalle: (c) => `${c.tam2} %` },
  tam3: { nombre: 'Tamaño 3', atajo: 'atajoTam3', detalle: (c) => `${c.tam3} %` },
  filtroMas: { nombre: 'Filtro: más oscuro', teclas: ['d'], atajo: 'atajoFiltroMas' },
  filtroMenos: { nombre: 'Filtro: menos oscuro', teclas: ['s'], atajo: 'atajoFiltroMenos' },
  filtroOnOff: { nombre: 'Filtro: poner / quitar', teclas: ['f'], atajo: 'atajoFiltroOnOff' },
  chuleta: { nombre: 'Ver las teclas', teclas: ['h', '?'] }
};

// Lo que se hace con el ratón en la ventana flotante: [qué hace, cómo]
globalThis.PIPJ_RATON = [
  ['Play / pausa', 'Clic en el vídeo'],
  ['Volumen', 'Rueda'],
  ['Saltar', 'Clic en la barra'],
  ['Filtro', 'Rueda sobre ◐'],
  ['Velocidad', 'Rueda sobre 1x'],
  ['Más lento', 'Clic derecho en 1x']
];

// Acción global -> clave de configuración
globalThis.PIPJ_ATAJOS_GLOBALES = Object.fromEntries(Object.entries(globalThis.PIPJ_ACCIONES)
  .filter(([, a]) => a.atajo && !a.ambito).map(([id, a]) => [id, a.atajo]));

// Tecla dentro de la ventana flotante -> acción
globalThis.PIPJ_TECLAS_VENTANA = Object.fromEntries(Object.entries(globalThis.PIPJ_ACCIONES)
  .flatMap(([id, a]) => [...(a.teclas || []), ...(a.tambien || [])].map((t) => [t, id])));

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

// event.code -> nombre con el que se guarda en un atajo (al capturarlo en Opciones)
globalThis.PIPJ_CODIGO_A_NOMBRE = {
  Space: 'Espacio', ArrowUp: 'Arriba', ArrowDown: 'Abajo', ArrowLeft: 'Izquierda', ArrowRight: 'Derecha',
  Home: 'Inicio', End: 'Fin', PageUp: 'RePag', PageDown: 'AvPag', Insert: 'Insert', Delete: 'Supr',
  Equal: 'Más', NumpadAdd: 'Más', Minus: 'Menos', NumpadSubtract: 'Menos'
};

/** Cómo se enseña una tecla: «ArrowUp» y «Arriba» son «↑»; «k», «K». */
globalThis.pipjVerTecla = function (t) {
  const k = String(t).trim();
  const VER = {
    ' ': 'Espacio', arriba: '↑', abajo: '↓', izquierda: '←', derecha: '→', repag: 'RePág', avpag: 'AvPág', '-': '−'
  };
  const codigo = (globalThis.PIPJ_TECLAS[k.toLowerCase()] || [k])[0];
  const nombre = (globalThis.PIPJ_CODIGO_A_NOMBRE[codigo] || k || ' ');
  return VER[nombre.toLowerCase()] || (nombre.length === 1 ? nombre.toUpperCase() : nombre);
};

/** «Ctrl+Alt+Arriba» -> «Ctrl+Alt+↑» */
globalThis.pipjVerAtajo = (texto) => String(texto || '').split('+').filter((p) => p.trim()).map(globalThis.pipjVerTecla).join('+');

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
