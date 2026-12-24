# Plan de trabajo · PiPJ 2.2.0 «Sin cortes»

> Documento de trabajo para **Claude Code**, acordado con el autor el 24 de diciembre
> de 2026. Sale de usar PiPJ 2.1.0 a diario y de revisar todo el código.
>
> Al terminar, las decisiones y lo aprendido pasan a `docs/NOTAS_TECNICAS.md` (nuevo) y
> este fichero se borra.

---

## 0. En una línea

El vídeo **nunca sale cortado**, la ventana **se adapta a cada vídeo**, hay una **chuleta
de teclas** al lado y PiPJ estrena **logo**.

## Decisiones

| Problema | Decisión | Por qué |
|---|---|---|
| Al pasar al siguiente vídeo, sale cortado y no sigue a la ventana | Una hoja de estilo de la ventana, con `!important`; PiPJ deja de escribir en `video.style` | La web reescribe ese `style` cuando quiere |
| El vídeo nuevo tiene otra proporción | La ventana se adapta sola | Elegido por el autor: en cualquier caso y sin errores |
| No se recuerdan las teclas | Panel al lado del vídeo, con los atajos reales | No tapa el vídeo y no se queda anticuado |
| Sin logo propio | La tele, ya dibujada | Elegido por el autor. No se redibuja |

## A. Vídeo cortado

**Causa, reproducida.** `abrirDoc()` pone el tamaño una vez, en `v.style.cssText`. Al
cargar otro vídeo en el mismo `<video>`, el reproductor escribe `style.width` y
`style.height` en píxeles y pisa el `100%`. Con el código de la 2.1.0 y un reproductor
simulado: ventana de 480×270 y vídeo de 854×480.

**Arreglo, probado en esa misma simulación** (aguanta dos cambios de vídeo):

- En el documento de la ventana, una hoja construida (`new pw.CSSStyleSheet()` y
  `adoptedStyleSheets`, para no depender de la CSP de la página) con el `position`,
  `inset`, `width`, `height`, `max-*`, `margin`, `object-fit: contain` y `transform` del
  vídeo en `!important`. La prueba se hizo desde la página: falta comprobarlo desde el
  mundo aislado de la extensión. Si ahí no va, busca otra vía con el mismo efecto.
- PiPJ ya no toca `v.style`. Así, al cerrar, el vídeo vuelve con el estilo que la web
  tenga puesto **ahora**. Hoy se restaura el del primer vídeo, con medidas viejas.
- `v.controls`: algunas webs lo reponen al cambiar de vídeo; que siga oculto en la ventana.

## B. La web cambia de reproductor

Algunas webs no reutilizan el `<video>`: crean otro. Hoy PiPJ se queda con el viejo.

- Con la ventana abierta, si el vídeo que se ve ha terminado, se ha vaciado o lleva un
  momento parado sin que lo haya parado el usuario, y en la página hay otro vídeo
  principal reproduciéndose (criterio de `elegirVideo()`), se cambia por ese **sin cerrar
  la ventana**.
- La interfaz está atada al vídeo por cierre (`montarUI`): hay que poder cambiarle el
  vídeo sin rehacerla ni duplicar escuchas.
- Un anuncio o una miniatura que se reproduce sola no debe robar la ventana.
- El viejo vuelve a su sitio si su marca sigue en la página; si no, se suelta y se pausa,
  para que no quede sonando.
- **Límite del navegador, a documentar**: si la web recarga la página entera, el navegador
  cierra la ventana y no deja reabrirla sin un clic.

## C. La ventana se adapta a la proporción

- Al cambiar `videoWidth / videoHeight` más de un 1 %, la ventana toma la proporción
  nueva. Un vídeo vertical da una ventana vertical.
- **Tamaño:** se conserva el área del último tamaño que eligió el usuario (a mano o con
  `Ctrl+Alt+1/2/3`), no la del vídeo anterior: si no, tras varios cambios encoge o crece.
- **Sitio:** fija la esquina más cercana a la del monitor, como los tamaños rápidos. Nunca
  se sale del área de trabajo; si no cabe, se reduce manteniendo la proporción.
- **Quién lo hace:** el navegador solo deja cambiar el tamaño tras un gesto en la ventana,
  y el siguiente vídeo llega sin gesto. La extensión calcula el tamaño exterior en píxeles
  físicos (marco incluido) y el programa de apoyo lo aplica con `SetWindowPos`, en un
  mensaje nuevo.
- **Sin programa de apoyo** o si el navegador limita el tamaño: vídeo entero y centrado con
  bandas negras. Nunca cortado, sin avisos ni errores.
- Espera medio segundo largo antes de ajustar, para que un anuncio corto no haga bailar la
  ventana. Con la ventana escondida, se ajusta sin mostrarla.
- Los tamaños rápidos calculan hoy el alto con el marco incluido: usa el mismo cálculo.
- Un ajuste automático no cuenta como tamaño elegido: no debe pisar `anchoPip`.
- Compatibilidad: una extensión nueva con un programa de apoyo 2.1, y al revés, no fallan.

## D. Chuleta de teclas

- Se abre y se cierra con `H`, con `?` o con un botón **?** en la barra.
- **Al lado del vídeo**: la ventana se ensancha unos 240 px y el vídeo no cambia de tamaño.
  Al cerrarla, vuelve a como estaba. Comprobado: tras una tecla dentro de la ventana,
  `resizeBy()` funciona sin programa de apoyo.
- Sale a la derecha. Si ahí no cabe en el monitor, a la izquierda, sin mover el vídeo (eso
  necesita el programa de apoyo). Si no se puede ensanchar, encima del vídeo.
- Tres grupos: **En la ventana**, **Desde cualquier programa** y **Ratón**. Una línea por
  acción, letra legible y dos columnas o desplazamiento si la ventana es baja.
- **Sale de la configuración, no de un texto fijo**: si se cambia un atajo, cambia aquí. Los
  desactivados no salen. Las teclas y sus nombres viven en un solo sitio, que usan el
  teclado, la chuleta y Opciones.
- Si el programa de apoyo no está conectado, o un atajo está ocupado, los globales salen
  atenuados y con el motivo.
- La primera vez que se abre PiPJ tras actualizar, un aviso breve: «H: ver las teclas».
- Con la chuleta abierta, el filtro negro cubre solo el vídeo, y `anchoPip`, los tamaños
  rápidos y la proporción (C) no cuentan su ancho.

## E. Logo

- **Ya está hecho en esta rama**: `extension/icons/` y los originales en `recursos/`. Es
  pixel art: no se redibuja ni se suaviza. El 16 y el 32 están dibujados aparte; el 48 sale
  del 16 y el 128 del 32, por vecino más cercano.
- En Opciones se ve a 40 px y con esquinas redondeadas: ponlo a un múltiplo exacto, con
  `image-rendering: pixelated` y sin recorte.
- En la cabecera de los dos README.
- No hace falta AppUserModelID: la ventana es del navegador y el programa de apoyo no
  tiene ninguna.

## F. Revisión general

- **Pruebas automáticas**, que hoy no hay:
  - `unittest` para lo puro de `host/pipj_host.py` (atajos, protocolo, tamaño y sitio),
    sin Windows.
  - Una prueba con Chromium y la extensión cargada de verdad, contra una página local con
    un reproductor falso: abrir, vídeo siguiente con medidas pisadas, otra proporción,
    `<video>` nuevo, chuleta y cerrar. Las herramientas de prueba no son dependencias de
    PiPJ.
  - Un workflow que las pase en Windows en cada PR.
- Repasa además: abrir y cerrar varias veces seguidas, volver a la pestaña tras cambiar de
  vídeo, pestaña cerrada con la ventana abierta, vídeo en directo, y que velocidad, volumen
  y filtro sigan igual tras el cambio. Si la web repone su velocidad con cada vídeo, manda
  la que se eligió en la ventana.
- Arregla los fallos claros que encuentres. Las funciones nuevas que se te ocurran, solo
  apuntadas en «Pendiente».
- Los subtítulos que la web dibuja fuera del `<video>` (YouTube) no salen en la ventana:
  apúntalo en Limitaciones y en «Pendiente».

## Pasos y dependencias

1. Pruebas base (F) que reproduzcan el corte.
2. A → B → C: los tres tocan `content.js`, uno detrás de otro.
3. D, después de C: comparte el cálculo del tamaño.
4. Resto de E y de F.
5. Documentación, versión y entrega.

## Entrega

- Versión 2.2.0 en `manifest.json`, `defaults.js` y `pipj_host.py`.
- `CHANGELOG.md`, `README.md`, `README.en.md` (teclas, proporción, limitaciones) y
  `docs/NOTAS_TECNICAS.md`.
- Cómo actualizar: sustituir los ficheros **en la misma carpeta**, recargar la extensión y
  la pestaña. Di si hay que repetir `instalar.bat`.
- La release lleva un `PiPJ-2.2.0.zip` con `extension/`, `host/`, los `.bat` y los README.

## Solo se puede comprobar en el equipo del autor

YouTube y otras webs reales con reproducción automática, Brave, escalado y varios
monitores, y el sitio de la ventana con la chuleta abierta junto al borde.
