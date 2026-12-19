# FEAT-0007 — Landing, navegación y footer

**Checklist:** [tasks.md](./tasks.md)

## Propósito

La página pública presenta el producto, explica su funcionamiento, invita a jugar o crear un vídeo y reúne autoría, atribución y redes. Esta especificación cubre la portada, las llamadas a la acción, las secciones de inspiración, la cabecera, la navegación y el footer.

## Requisitos

### 1. Portada y llamadas a la acción

- **FEAT-0007:REQ-1.1** — La portada comunica el producto de un vistazo y ofrece dos acciones principales, «Crea tu vídeo» y «Solo quiero jugar», junto a un enlace discreto de ayuda «Cómo funciona». En móvil, la ilustración del elfo permanece visible en el hero. La portada indica que funciona en el móvil y que procesa las fotos y los datos de escena localmente sin subirlos a servidores.
- **FEAT-0007:REQ-1.2** — La llamada inferior invita a jugar con los elfos como acción principal, con copy breve y un botón «Juega con los elfos». La captura y exportación se presentan como un accesorio del juego, no como el objetivo principal.
- **FEAT-0007:REQ-1.3** — La aplicación debe ofrecer una landing navideña responsive y un flujo guiado. El estudio no debe provocar desbordamiento horizontal en un viewport móvil de 390 px.

### 2. Cómo funciona e inspiración

- **FEAT-0007:REQ-2.1** — La home presenta el proceso con una secuencia compacta de tres pasos `how-flow` con iconos y separadores direccionales: subir escena → ajustar caos → descargar y compartir.
- **FEAT-0007:REQ-2.2** — La sección «Más fácil que esconder un elfo» presenta tres cards `how-flow__card` en fila, con icono a la izquierda y título/descripción a la derecha, dos flechas `how-flow__arrow` situadas fuera y entre las cards, e icono `lucide-image` en la primera. El copy de la primera card usa `white-space: pre-line` con el texto exacto «¡Todo queda en tu navegador!\nNo se envía nada a ningún servidor.» y la tercera usa «Baja tu vídeo y compártelo con quién quieras.».
- **FEAT-0007:REQ-2.3** — En escritorio, el título «La trastada no acaba en el vídeo.» cabe en una línea y el CTA «Juega con los elfos» es prominente: altura ≥50 px, fuente de 15 px y peso ≥700. El copy del CTA ocupa como máximo dos líneas.
- **FEAT-0007:REQ-2.4** — La inspiración muestra tres cards verticales alineadas en fila en escritorio y carrusel horizontal con snap en móvil. Cada card contiene un elfo, props en la proporción 0/1/0, un texto de más de cinco caracteres y título opcional bajo la imagen, sin badges ni rótulos superpuestos. Los fondos de inspiración y juego mezclan las fotos de ejemplo con escenas de muestra.

### 3. Navegación y cabecera

- **FEAT-0007:REQ-3.1** — La navegación de escritorio usa el mismo control de banderas que móvil, sin selector desplegable de idioma ni menú hamburguesa.

### 4. Footer y redes

- **FEAT-0007:REQ-4.1** — El footer organiza marca, descripción, navegación, enlaces sociales, créditos y atribución musical con jerarquía y contraste claros. La identidad y los enlaces principales usan 14 px, la línea inferior 13 px y la atribución musical 10 px. La atribución enlaza la licencia como «CC BY 4.0» sin URL duplicada y su contenido largo rompe de forma legible.
- **FEAT-0007:REQ-4.2** — En escritorio, el footer distribuye el contenido en columnas equilibradas. En móvil se apila sin recortes ni desbordamiento horizontal a 320 y 390 px, y los enlaces y controles interactivos ofrecen objetivos táctiles de al menos 44 px, salvo los enlaces inline de la atribución y del bloque de autoría.
- **FEAT-0007:REQ-4.3** — En móvil, el bloque musical apila en filas el título, la atribución y los controles a ancho completo; el control musical queda dentro de su ranura y por encima de la línea inferior. El bloque de autoría mantiene visible el salto de línea tras «Bruno Grillo» y sus enlaces inline usan `min-height: 0`.
- **FEAT-0007:REQ-4.4** — El bloque musical del pie se presenta sin encabezado textual, con la atribución a 10 px en hasta dos líneas junto a un icono circular (`border-radius: 50%`), y con todo el dock en forma de píldora (`border-radius >= altura / 2`). `.footer-bottom` no tiene padding superior ni borde superior.
- **FEAT-0007:REQ-4.5** — El footer incluye en su grupo de navegación un enlace visible y bilingüe al repositorio `https://github.com/lualab-xyz/elfocam` («Código en GitHub» / «Source on GitHub»), con `target="_blank"` y `rel="noreferrer"`. En móvil mantiene un objetivo táctil de al menos 44 px y no provoca desbordamiento horizontal a 320 y 390 px.

### 5. Experiencia pública

- **FEAT-0007:REQ-5.1** — La experiencia mantiene la privacidad local, el pie con autoría de Bruno Grillo y Lualab.xyz y la ausencia de UI publicitaria.
- **FEAT-0007:REQ-5.2** — La experiencia mantiene el sandbox, la privacidad local, el pie con autoría de Bruno Grillo y Lualab.xyz y la ausencia de UI publicitaria.

## Fuera de alcance

- No es un sitio con blog, CMS, autenticación ni área de comunidad con cuentas.
- No requiere backend ni base de datos para renderizar la página.
- No incluye publicidad activa.
