# Cuaderno de desarrollo · PiPJ

El porqué de las decisiones, los fallos encontrados y lo pendiente. Lo que cambia para quien usa
PiPJ está en el [CHANGELOG](../CHANGELOG.md).

## 2.2.0 «Sin cortes»

### El vídeo cortado

`abrirDoc()` ponía el tamaño una sola vez, en `v.style.cssText`. Al cargar otro vídeo en el mismo
`<video>`, el reproductor escribe `style.width` y `style.height` en píxeles y pisa el `100%`:
ventana de 480 × 270 y vídeo de 854 × 480.

- Una hoja de estilo con `!important` en el documento gana a un estilo en línea normal, pero no a
  uno en línea que también lleve `!important`. Por eso el `<video>` cuelga de `#pipj`, que tiene
  una raíz en la sombra, y la regla es `::slotted(video)`: entre reglas `!important`, manda la del
  árbol de dentro, y la página no puede ganarle.
- `all: initial !important` limpia de una vez lo que la página pueda poner: `transform`,
  `z-index`, `display: none`, transiciones…
- Las hojas son construidas (`adoptedStyleSheets`), así que la CSP de la página no las afecta.
  Funciona desde el mundo aislado de la extensión: comprobado.
- PiPJ ya no toca `v.style` ni `v.controls`. Los controles nativos se tapan con
  `video::-webkit-media-controls` en el documento de la ventana. Al cerrar no hay nada que
  restaurar, y el vídeo vuelve como la página lo quiera en ese momento.

### Cuando la página cambia de reproductor

`revisar()` mira cada 250 ms (con los temporizadores de la ventana flotante, que no se frenan
aunque la pestaña esté detrás). Solo busca otro vídeo si el de la ventana no avanza:

| Cómo está el de la ventana | Espera |
|---|---|
| Terminado, vacío, tirado por la página o sin su marca | 0,4 s |
| En pausa, y no la ha puesto el usuario en la ventana | 1,5 s |
| Reproduciéndose pero sin avanzar | 3 s |

El sustituto debe estar reproduciéndose, haber empezado alrededor de cuando se paró el otro y llenar
al menos el 60 % del ancho o del alto que llenaba. Comparar solo las áreas dejaba fuera los
verticales: en el mismo reproductor, un 9:16 ocupa un tercio que un 16:9. Si la página ha tirado el
viejo, el nuevo puede ser más pequeño, salvo que no tenga sonido (vistas previas). Se descartan los que van en bucle y sin
sonido (miniaturas), los de 90 s o menos que se ponen encima de un vídeo en pausa (anuncios) y los
cortos cuyo contenedor se llama como un anuncio. Los números son a ojo: si una web real se
escapa, se tocan ahí.

Si el usuario pausa desde la página (la pausa llega justo después de un clic o una tecla), solo se
cambia a un vídeo que arranque con otro gesto suyo, como «siguiente», o que ocupe el sitio del que
estaba.

**La página no sabe que su vídeo se ha ido.** Para ella, `video.parentNode` es ahora `#pipj`, y todo
lo que haga «al lado» del vídeo cae en la ventana. `comprobarSitio()` lo ordena en cuanto pasa:

- `video.replaceWith(nuevo)` y parecidos: el nuevo se adopta como vídeo de la ventana y hereda la
  marca del viejo.
- Cualquier otra cosa (capas, un envoltorio, un segundo vídeo) se lleva junto a la marca, en su
  orden. Al cerrar se vuelve a mirar, para que nada se pierda con la ventana.
- Rehacer el envoltorio que ya tenía (`video.before(envoltorio)` y meter el vídeo): se viene a la
  ventana el reproductor entero, con la marca dentro, y no se puede poner junto a algo que lleva
  dentro. Por eso se apunta dónde estaba cada antepasado de la marca (`linaje`, al día en
  `revisar()`) y se devuelve ahí. Sirve también si la página vacía el envoltorio y borra la marca.
- Quitar el vídeo y volver a ponerlo un rato después: se vuelve a traer.

Si la página recoloca su propio `<video>`, se vuelve a traer desde el sitio nuevo. Con un tope de
5 veces en 10 s: si insiste, es suyo y la ventana se cierra.

**Velocidad y volumen.** Lo que se elige en la ventana manda mientras carga un vídeo. Fuera de la
carga, un cambio de velocidad en los 2 s siguientes a un clic o una tecla en la página es del
usuario y se respeta. Hay un tope de reposiciones para no pelearse con la página.

### Tamaño y proporción

- El navegador solo deja `resizeBy()`/`resizeTo()` con un gesto reciente en la ventana, y cada
  gesto vale para **una** llamada. El siguiente vídeo llega sin gesto: lo aplica el programa de
  apoyo con `SetWindowPos`.
- Se guarda el **área** que ocupa el vídeo en el último tamaño elegido (`areaPip`). `anchoPip` se
  sigue guardando, y si no hay `areaPip` se toma como el ancho de un vídeo 16:9.
- Para saber si un cambio de tamaño es del usuario no se mira cuándo llega, sino cuánto mide: si
  coincide con lo pedido o con lo que el programa de apoyo dice que ha quedado, es automático. Una
  ventana escondida puede avisar del cambio mucho después.
- El navegador también limita los cambios de fuera (en Windows, algo más del 80 % del alto del
  área de trabajo). `Ventana.aplicar` mira cómo ha quedado y, si han recortado un lado, reduce el
  otro.
- Al reabrir con las mismas medidas que la última vez, el navegador repone el tamaño que tenía la
  ventana al cerrarse, aunque fuera de otra forma. Si no coincide con lo que toca, se corrige.
- Tamaños rápidos: el porcentaje es el del lado largo. Con el ancho a secas, un vídeo vertical al
  33 % no cabe en la pantalla.
- `--force-device-scale-factor` engaña en Windows: el navegador limita el alto como si la escala
  fuera del 100 %. Con la escala de verdad no pasa, y por eso el workflow cambia la de la máquina.

### Mensajes nuevos con el programa de apoyo

| Mensaje | Sentido | Qué lleva |
|---|---|---|
| `hola` | ← | `ajusta: true` si entiende `pip-tamano` |
| `pip-abierto`, `pip-rect` | → | `medidas`: proporción, marco, chuleta y ancho mínimo, en píxeles físicos |
| `pip-tamano` | → | `w`, `h` (marco incluido), `marcoW`, `marcoH`; o `mas` y `ancla` para la chuleta |
| `ajustado` | ← | `w`, `h`: cómo ha quedado |

Un programa de apoyo 2.1 no conoce `pip-tamano` y no hace nada; una extensión 2.1 no manda
`medidas` y los tamaños rápidos conservan la forma de la ventana, como antes.

### Chuleta

- Mientras la ventana cambia de ancho, el hueco del vídeo se fija en píxeles contra el borde que no
  se mueve. Así el vídeo no da un salto entre que cambia la ventana y que se recoloca la página.
- La página no puede mover la ventana (`moveBy()` no hace nada). Junto al borde derecho, y sin
  programa de apoyo, ensancharla la empujaría a la izquierda y no volvería: ahí sale encima.
- `resizeTo()` encoge la ventana entera si pasa de un cuarto de la pantalla. Antes de llamarla se
  comprueba que cabe.
- Con la pantalla escalada, `resizeTo()` redondea hacia arriba: abrir y cerrar la chuleta sumaba un
  píxel cada vez. Se parte siempre de la primera medida (`st.previa`).
- `PIPJ_ACCIONES` (`defaults.js`) es el único sitio con los nombres y las teclas. De ahí salen el
  teclado de la ventana, la chuleta, los títulos de los botones y la lista de Opciones.

### Otros fallos encontrados

- **`Alt+P` no cerraba desde la ventana.** La ventana flotante es un `about:blank` y el navegador
  también carga ahí `content.js`. Esa copia se quedaba con la tecla y no hacía nada con ella.
- Dos `Alt+P` seguidos pedían dos ventanas a la vez.
- Al recargar la página, nadie avisaba al programa de apoyo de que la ventana ya no estaba.

### Logo

Pixel art definitivo: no se redibuja ni se suaviza. El 16 y el 32 están dibujados aparte
(`recursos/`); el 48 sale del 16 y el 128 del 32, por vecino más cercano. En Opciones, el de 32 a
64 px con `image-rendering: pixelated`.

### Pruebas

- `python -m unittest`: atajos, protocolo, tamaño y sitio, sin Windows.
- `tests/navegador/`: Chromium con la extensión cargada, contra una página cuyo reproductor hace lo
  mismo que las webs reales. Además de las medidas, se miran los píxeles: los vídeos llevan un
  borde de un color por lado y tienen que verse los cuatro.
- En Windows usa el programa de apoyo real y pulsa los atajos con el teclado del sistema. En
  Linux, `apoyo_linux.py` es el mismo programa con las llamadas a Windows cambiadas por X11.
- `PIPJ_EXTENSION=<carpeta>` pasa las mismas pruebas a otra versión. Con la 2.1.0 fallan.
- `reemplazos.test.js` reúne lo que la web puede hacerle a su vídeo con la ventana abierta.
- El `evaluate()` de Playwright cuenta como gesto del usuario. Lo que hace la web va por
  `e.web()`, que no lo simula.

## Pendiente / ideas

- Subtítulos que la web dibuja fuera del `<video>` (YouTube): habría que copiarlos a la ventana.
- «Pausar al esconder»: si se cierra la ventana escondida, el vídeo vuelve a la página en pausa.
  Habría que decidir si debe seguir.
- Las teclas multimedia del teclado pausan sin que PiPJ sepa que ha sido el usuario.
- La barra de controles puede quedarse puesta hasta mover el ratón: si el vídeo está en pausa
  cuando toca ocultarla, nadie lo vuelve a intentar al reproducir.
- Si la web borra la marca de PiPJ (un comentario que no conoce), al cerrar el vídeo no vuelve. Es
  raro, ya pasaba en la 2.1.0 y no se distingue de una web que tira su vídeo a propósito.
- Si la web mueve su reproductor y rehace el envoltorio en el mismo instante, al cerrar vuelve al
  sitio de antes de moverlo. No se pierde nada.
- Interfaz en inglés: hoy solo el README está traducido.
- Mientras la página no tiene ningún vídeo que enseñar, la ventana se queda en negro: podría
  decirlo.
- Dos navegadores a la vez: el primero se queda los atajos globales.
