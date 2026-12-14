# Notas de versión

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
