<div align="center">

<img src="extension/icons/128.png" width="128" height="128" alt="Logo de PiPJ: una tele">

# PiPJ

**El vídeo que estás viendo, en una ventana flotante siempre delante, con controles de verdad.**

Castellano · [English](README.en.md)

`v2.2.0` · Brave · Chrome · Edge · Opera · Vivaldi

</div>

---

> **Novedades de la 2.2.0 «Sin cortes»**: el vídeo se ve siempre entero, la ventana toma la forma de cada vídeo y hay una chuleta de teclas (`H`). Todo, en el [CHANGELOG](CHANGELOG.md).

PiPJ saca el vídeo de la pestaña a una ventana pequeña que se queda por encima de todo mientras trabajas. La mueves, la cambias de tamaño, la escondes con un atajo y la controlas sin volver al navegador.

Es la evolución de **PiPControl**: mantiene sus atajos globales (esconder, volumen, ±5 s, play/pausa, tamaños) y añade controles propios dentro de la ventana.

## Qué hace

**En la ventana flotante**
- Play/pausa, ±5 s, volumen, silencio y velocidad (0,25x – 3x).
- Barra de progreso con tiempo actual y total; clic o arrastre para saltar.
- Los controles se ocultan solos y vuelven al mover el ratón.
- Rueda del ratón para el volumen y botón para volver a la pestaña.
- **Filtro negro ajustable** (10–90 %) para que desde lejos no se distinga el contenido, con desenfoque opcional. Recuerda nivel y estado.
- **Se adapta a cada vídeo**: si el siguiente es vertical, la ventana se pone vertical (con el programa de apoyo).
- **Chuleta de teclas** al lado del vídeo, con tus atajos.
- Sigue a la web si cambia de reproductor al pasar de vídeo.
- Recuerda el último tamaño, la velocidad y el volumen de un vídeo al siguiente.

**Desde cualquier programa** (con el programa de apoyo instalado)

| Atajo | Acción |
|---|---|
| `Ctrl+Alt+P` | Esconder / mostrar la ventana |
| `Ctrl+Alt+↑` / `↓` | Subir / bajar el volumen del vídeo |
| `Ctrl+Alt+←` / `→` | Retroceder / avanzar 5 s |
| `Ctrl+Alt+Espacio` | Play / pausa |
| `Ctrl+Alt+1` / `2` / `3` | El lado largo de la ventana ocupa el 25 % / 33 % / 50 % del ancho de la pantalla |
| `Ctrl+Alt+AvPág` / `RePág` | Filtro negro: más / menos oscuro |
| `Ctrl+Alt+0` | Filtro negro: activar / desactivar |

Al esconderla, el vídeo sigue sonando. Si prefieres que se pause y se reanude al mostrarla, actívalo en las opciones.

**Teclado dentro de la ventana**

| Tecla | Acción |
|---|---|
| `Espacio` / `K` | Play / pausa |
| `←` `→` / `J` `L` | −5 s / +5 s |
| `↑` `↓` | Volumen |
| `M` | Silencio |
| `+` / `-` | Velocidad ±0,25x |
| `0` | Velocidad normal (1x) |
| `D` / `S` | Filtro negro: más / menos oscuro |
| `F` | Filtro negro: activar / desactivar |
| `H` / `?` | Ver u ocultar la chuleta de teclas |
| `Alt+P` | Cerrar y devolver el vídeo a la página |

## Instalación

### 1. Extensión
1. Abre `brave://extensions` (o `chrome://extensions`, `edge://extensions`).
2. Activa **Modo desarrollador**.
3. **Cargar descomprimida** → elige la carpeta `extension`.

Con esto ya funciona la ventana flotante.

### 2. Programa de apoyo (atajos globales y esconder)
1. Ejecuta `instalar.bat` (doble clic, sin permisos de administrador).
2. Vuelve a las opciones de PiPJ (clic derecho en el icono → **Opciones**) y pulsa **Reintentar conexión**. Debe salir *Conectado*.

No hace falta arrancarlo: el navegador lo abre y lo cierra solo. Requisitos: Windows 10/11 y Python 3.8 o superior. Solo usa la biblioteca estándar.

> No muevas la carpeta después de instalar. Si la mueves, vuelve a ejecutar `instalar.bat`.

### Actualizar

1. Sustituye los ficheros por los nuevos **en la misma carpeta**.
2. En `brave://extensions`, pulsa el botón de recargar de PiPJ.
3. Recarga la pestaña del vídeo.

No hace falta repetir `instalar.bat`: el navegador vuelve a abrir el programa de apoyo, ya con la versión nueva. En Opciones se ve la versión de los dos.

## Uso

1. En la pestaña del vídeo pulsa `Alt+P` o haz clic en el icono de PiPJ.
2. Coloca la ventana donde quieras arrastrando su barra de título y estírala desde los bordes.
3. Para cerrarla: `Alt+P` otra vez, el botón ↗ de la ventana o su ✕. El vídeo vuelve a su sitio en la página.

## Opciones

Clic derecho en el icono → **Opciones**. Puedes:
- Cambiar cualquier atajo: haz clic en la casilla y pulsa la combinación (Retroceso para desactivarlo).
- Activar *Pausar al esconder*.
- Añadir desenfoque al filtro negro (0–10 px; 0 = solo oscurecer).
- Ajustar el salto en segundos, el paso de volumen, los tres tamaños rápidos y cuánto tardan en ocultarse los controles.
- Ver el estado del programa de apoyo y si algún atajo global está ocupado por otro programa.

## Forma y tamaño de la ventana

- El vídeo se ve **siempre entero**. Si la ventana no tiene su forma, queda centrado con bandas negras.
- Al cambiar de vídeo, la ventana toma su proporción. Conserva el área del último tamaño que elegiste, a mano o con `Ctrl+Alt+1/2/3`, y no se mueve la esquina más cercana a la del monitor. Nunca se sale de la pantalla.
- Espera algo más de medio segundo antes de cambiar, y si está escondida lo hace sin mostrarse.
- Lo hace el programa de apoyo, porque el navegador solo deja cambiar el tamaño tras un clic o una tecla en la ventana. Sin él, se quedan las bandas negras.

## Chuleta de teclas

`H`, `?` o el botón **?** de la barra. Se abre a la derecha del vídeo o, si no cabe en el monitor, a la izquierda; el vídeo no se mueve. Sin el programa de apoyo y sin sitio a la derecha, sale encima del vídeo. Enseña los atajos que tengas en Opciones: los desactivados no salen, y los que no funcionan salen atenuados y con el motivo.

## Filtro negro

Una capa negra encima del vídeo y por debajo de los controles. De cerca se sigue viendo; desde lejos, cuesta distinguir qué es.

- **Botón** ◐ de la barra: clic para activar o desactivar; rueda encima para más o menos oscuro.
- Va de 10 % a 90 % en pasos de 10 %. Subirlo con el filtro apagado lo enciende al 10 %; bajarlo del 10 % lo apaga.
- La siguiente ventana se abre con el mismo estado y nivel.
- Si quieres más privacidad, pon desenfoque en Opciones: solo se aplica con el filtro activo.

## Limitaciones conocidas

- **Hay que abrirla desde la pestaña.** El navegador exige un gesto real en la página, así que `Ctrl+Alt+P` esconde y muestra, pero no abre la ventana por primera vez.
- **Si la web recarga la página entera** al pasar de vídeo, el navegador cierra la ventana y no deja volver a abrirla sin un clic o una tecla en la página.
- **Subtítulos de la web:** los que la página dibuja fuera del vídeo, como los de YouTube, no salen en la ventana.
- **Ancho mínimo:** el navegador no deja la ventana en menos de unos 240 px de ancho. Un vídeo vertical muy pequeño sale algo más grande.
- **Anuncios:** los que usan el mismo reproductor se ven en la ventana, como en la página.
- **Vídeos incrustados de otro dominio** (un vídeo de YouTube dentro de otra web): se abren con el PiP nativo del navegador, con sus controles básicos y sin filtro negro. Los atajos globales de esconder, volumen, salto y play/pausa siguen funcionando.
- **Netflix** no permite saltar manipulando el vídeo directamente: los ±5 s pueden dar error ahí.
- **Directos:** la barra de progreso solo aparece si hay margen para retroceder.
- **Firefox:** no tiene la API necesaria. La extensión carga, pero te avisará de que uses el botón de imagen en imagen de Firefox.
- **Dos navegadores a la vez con PiPJ:** el primero que arranca se queda los atajos globales. Las opciones del otro te indican cuáles están ocupados.

## Desinstalar

1. Ejecuta `desinstalar.bat`.
2. Quita la extensión desde `brave://extensions`.

## Estructura

```
PiPJ/
├─ extension/            Extensión (Manifest V3, JS sin dependencias)
│  ├─ manifest.json
│  ├─ defaults.js        Valores por defecto, acciones y teclas
│  ├─ background.js      Conexión con el programa de apoyo y enrutado
│  ├─ content.js         Ventana flotante y controles
│  ├─ options.html/.js   Página de opciones
│  └─ icons/
├─ host/
│  ├─ pipj_host.py       Programa de apoyo (atajos globales, esconder, tamaño y sitio)
│  └─ com.jiahao.pipj.json
├─ tests/                Pruebas (no hacen falta para usar PiPJ)
├─ docs/                 Notas técnicas
├─ instalar.bat
├─ desinstalar.bat
├─ CHANGELOG.md
└─ README.md / README.en.md
```

Si algo no responde, mira `host/pipj_host.log`.
