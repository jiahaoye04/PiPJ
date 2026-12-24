# Notas de versión

## 2.2.0 — 24/12/2026 · Sin cortes

### Novedades
- **La ventana toma la forma de cada vídeo.** Si el siguiente es vertical, la ventana se pone vertical. Conserva el área del último tamaño que elegiste y no se mueve de su esquina. Lo hace el programa de apoyo; sin él, el vídeo se ve entero y con bandas negras.
- **Chuleta de teclas**: `H`, `?` o el botón **?** de la barra. Se abre al lado del vídeo, sin taparlo ni cambiarlo de tamaño, y enseña los atajos que tengas puestos en Opciones. Si el programa de apoyo no está conectado o un atajo está ocupado, lo dice.
- **Si la web cambia de reproductor**, la ventana sigue al nuevo sin cerrarse. Ni los anuncios cortos ni las miniaturas que se reproducen solas se la llevan.
- **Logo propio**: la tele.

### Cambios
- ⚠️ Los tamaños rápidos usan la proporción del vídeo, sin contar el marco: ya no dejan bandas. El porcentaje es el del **lado largo**, así que con un vídeo vertical cuenta el alto de la ventana.
- La velocidad y el volumen elegidos en la ventana siguen igual en el siguiente vídeo, aunque la web los reponga.
- Se recuerda el área del vídeo en vez del ancho de la ventana. El tamaño que tuvieras se conserva.
- Nombres de acciones más cortos en Opciones, iguales a los de la chuleta.

### Correcciones
- **El siguiente vídeo ya no sale cortado** ni deja de seguir a la ventana: PiPJ no depende del estilo que la web escriba en su vídeo.
- Al cerrar, el vídeo vuelve con el estilo que la web tenga puesto en ese momento, no con el del primer vídeo.
- `Alt+P` dentro de la ventana flotante no hacía nada: ahora la cierra.
- Pulsar `Alt+P` dos veces muy seguidas podía dejar el vídeo a medias entre la página y la ventana.
- Si la página se recargaba con la ventana abierta, el programa de apoyo seguía creyendo que existía.
- Si la web tiraba su vídeo con la ventana abierta, al cerrar podía quedar sonando sin verse.
- Si la web sustituía su vídeo con la ventana abierta, el nuevo podía perderse al cerrar.
- Si la web quitaba su vídeo y lo volvía a poner, la ventana se quedaba en negro.
- Si la web rehacía el contenedor de su vídeo con la ventana abierta, al cerrar se perdía el reproductor entero.

### Notas técnicas
- Primeras pruebas automáticas: `unittest` para el programa de apoyo y un navegador de verdad con la extensión cargada. Pasan en Windows en cada PR.
- El porqué de cada decisión está en [`docs/NOTAS_TECNICAS.md`](docs/NOTAS_TECNICAS.md).

---

## 2.1.0 — 14/12/2026 · Filtro negro

### Novedades
- **Filtro negro ajustable** sobre el vídeo (por debajo de los controles), de 10 % a 90 % en pasos de 10 %, para que desde lejos no se distinga el contenido.
  - Botón ◐ en la barra: clic activa/desactiva, rueda encima sube/baja. Muestra el nivel cuando está activo.
  - Teclas en la ventana: `D` más oscuro, `S` menos oscuro, `F` activar/desactivar.
  - Atajos globales configurables: `Ctrl+Alt+AvPág` / `Ctrl+Alt+RePág` / `Ctrl+Alt+0`.
  - Subirlo con el filtro apagado lo enciende al 10 %; bajarlo del 10 % lo apaga.
  - Recuerda estado y nivel entre ventanas.
- **Desenfoque opcional** (0–10 px, en Opciones), solo mientras el filtro está activo. Va en una capa propia para que la opacidad del filtro no lo atenúe.

### Notas técnicas
- El programa de apoyo no cambia de lógica: reenvía los nuevos atajos como cualquier otro. `filtroOnOff` no se repite al mantener la tecla.
- El filtro no se aplica en el PiP nativo (vídeos incrustados de otro dominio).

---

## 2.0.0 — 14/12/2026 · PiPControl pasa a ser PiPJ

Reescritura completa. PiPControl controlaba desde fuera la ventana PiP nativa de Chrome; PiPJ crea su propia ventana flotante (Document Picture-in-Picture) y mantiene los atajos globales a través de un programa de apoyo.

### Novedades
- **Ventana flotante propia** con controles: play/pausa, ±5 s, volumen, silencio, velocidad, barra de progreso con arrastre y botón para volver a la pestaña.
- **Controles autoocultables**: desaparecen tras 2,5 s sin mover el ratón (configurable) y se quedan visibles en pausa.
- **Teclado y rueda** dentro de la ventana (espacio/K, flechas, J/L, M, +/−, 0).
- **Abrir con `Alt+P`** en la pestaña o con el icono de la extensión. Si el navegador rechaza el clic del icono, aparece un botón en la página para abrir con un clic.
- **Página de opciones**: atajos editables pulsando la combinación, tamaños rápidos, pasos de salto y volumen, y el estado del programa de apoyo con los atajos que no se han podido registrar.
- **Varios navegadores**: Brave, Chrome, Edge y demás navegadores Chromium. El instalador registra el programa de apoyo en todos.
- **Recuerda el último tamaño** de la ventana.

### Cambios respecto a PiPControl 1.x
- **Volumen** ahora es el del vídeo, no el de todo el sistema (adiós a `VK_VOLUME_UP/DOWN`).
- **Play/pausa** va directa al vídeo: ya no se usa la tecla multimedia global que podía acabar en Spotify.
- **±5 s exactos** sin robar el foco: desaparecen los métodos `mensaje`/`foco` y el parpadeo de ~100 ms.
- **Detección de la ventana**: la extensión indica su posición y su título (`PiPJ`), así que se encuentra sin depender del texto "Imagen en imagen".
- **Sin ventana tkinter ni `config.json`**: la configuración vive en la extensión. Desaparecen `Ctrl+Alt+C` (abrir la configuración) y `Ctrl+Alt+Q` (salir), porque el navegador arranca y cierra el programa de apoyo.
- Se mantienen: `Ctrl+Alt+P` (esconder/mostrar), `Ctrl+Alt+↑/↓`, `Ctrl+Alt+←/→`, `Ctrl+Alt+Espacio`, `Ctrl+Alt+1/2/3` y la opción de pausar al esconder.
- Los tamaños rápidos mantienen fija la esquina más cercana a la del monitor, en lugar de redimensionar desde arriba a la izquierda.

### Notas técnicas
- Extensión MV3 con ID fijo (clave en `manifest.json`), así que el manifiesto del programa de apoyo no cambia entre instalaciones.
- El programa de apoyo usa native messaging (stdin/stdout con prefijo de longitud), `RegisterHotKey` en un hilo con cola de mensajes propia y `ShowWindow`/`SetWindowPos`. Es consciente del DPI por monitor.
- Si el programa de apoyo se reinicia con la ventana escondida, intenta recuperarla por posición y título.
- Registro en `host/pipj_host.log`, que rota a partir de 256 KB.

---

## 1.0.0 — 07/2026 · PiPControl
- Control por atajos globales de la ventana PiP nativa de Chrome: esconder/mostrar, volumen del sistema, ±5 s (métodos `mensaje` y `foco`), play/pausa con tecla multimedia y tamaños 25/33/50 %.
- Ventanita tkinter con la opción "pausar al esconder", `Ctrl+Alt+C` para reabrirla y `Ctrl+Alt+Q` para salir.
