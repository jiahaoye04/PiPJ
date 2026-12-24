# Instrucciones para Claude Code · PiPJ

PiPJ es una extensión para navegadores Chromium que saca el vídeo de la pestaña a una
ventana flotante con controles propios (Document Picture-in-Picture), más un programa de
apoyo para Windows con los atajos globales. Se desarrolla como un producto real.

Si existe un `docs/PLAN_X.Y.md` para la versión en curso, **léelo entero antes de
empezar**: manda sobre este fichero en lo que contradiga.

## Forma de trabajar

1. Las ideas del autor no son reglas cerradas y sus números son orientativos. Si ves un
   fallo o una mejora en algo decidido, dilo.
2. Se prefieren las soluciones **automáticas** frente a pasos manuales.
3. Partes pequeñas y comprobables, con un commit por parte.
4. Si algo es ambiguo, decide lo más razonable, **apúntalo como supuesto** y sigue. Los
   supuestos se listan al entregar.
5. Responde en castellano de España.

## Principios técnicos

- **Sin dependencias**: JavaScript sin librerías ni compilación en `extension/`; solo
  biblioteca estándar y `ctypes` en `host/`. Lo de las pruebas va aparte.
- CSS en línea y, en la ventana flotante, estilos que la web no pueda pisar.
- La página manda sobre su `<video>`: puede cambiarle el estilo, la fuente o sustituirlo en
  cualquier momento. Nada se da por fijo después de abrir.
- El navegador exige un gesto para abrir la ventana y para cambiarla de tamaño.
- `TECLAS` de `host/pipj_host.py` y `PIPJ_TECLAS` de `extension/defaults.js` coinciden.
- La clave de `manifest.json` no se toca: fija el ID de la extensión.
- Si el programa de apoyo no está, PiPJ sigue funcionando sin errores.

## Probar

- Programa de apoyo: `python -m unittest` desde la raíz. Navegador: `npm ci` y `npm test` en
  `tests/navegador/` (en Linux, con `xvfb-run`). El workflow «Pruebas» pasa las dos en Windows.
- Las de navegador de Windows pulsan atajos con el teclado del sistema y cambian el registro:
  solo en la nube, nunca en el equipo del autor.
- Si trabajas en el equipo del autor: las ventanas de prueba, en un monitor secundario y sin
  robar el foco. No muevas su ratón ni toques su navegador ni su perfil: usa uno temporal.
- Al entregar, di qué se ha probado de verdad y dónde, y qué no.

## Versiones y Git

- Versionado semántico. La versión está en `manifest.json`, `defaults.js` y
  `pipj_host.py`, y las tres coinciden.
- Rama `release/X.Y.Z`. Commits en castellano: `X.Y.Z · Qué cambia`.
- **Autor: `jiahaoye04 <jiahaoye0427@gmail.com>`.** Sin líneas `Co-Authored-By`.
- Cada versión actualiza `CHANGELOG.md`, `README.md` y `README.en.md`. El cuaderno de
  desarrollo es `docs/NOTAS_TECNICAS.md`.
- **Nada personal en el repo**, que es público.
