# FEAT-0008 — Interfaz responsive y móvil

**Checklist:** [tasks.md](./tasks.md)

## Propósito

La interfaz se adapta a móvil, tableta y escritorio sin desbordamientos y con controles utilizables. Esta especificación cubre la compactación del formulario y la portada, la escala tipográfica, las banderas, las tarjetas, el sandbox en móvil y la revisión a 320 px.

## Requisitos

### 1. Formulario de creación compacto

- **FEAT-0008:REQ-1.1** — El paso 1 de creación usa el título «¿Dónde están los elfos?», el copy «Solo necesitas dos fotos: la habitación de antes y después.» y dos slots con los marcadores «01 todo en orden» y «02 el gran desastre» e icono `image-plus`. Cada slot se compone de su marcador y su control de carga, sin captions ni slot intermedio.
- **FEAT-0008:REQ-1.2** — En escritorio de 1440×900, el paso 1 cabe completo sin scroll interno ni desbordamiento. El paso 2 se compone de los datos de escena, la ayuda «¡El nombre, la fecha y la hora aparecerán en la grabación!» bajo los ajustes de grabación y el selector de banda sonora, sin miniaturas ni kicker; el flujo completo cabe en 900 px de alto.
- **FEAT-0008:REQ-1.3** — Las cards de modo muestran el icono a la izquierda (🧝/💥) y título y subtítulo a la derecha. La nota de privacidad dice «Sin subidas. Sin esperas. Sin registro.» en 12 px seminegrita y una sola línea de hasta 20 px. En el paso 2, el botón de acción queda debajo del resumen de escena, alineado con él y del mismo ancho.
- **FEAT-0008:REQ-1.4** — En móvil, el flujo de creación y los controles de preparación usan espaciado relajado y alturas calculadas para que las acciones esenciales sigan legibles. En anchos ≤680 px, `.creation-mode` aplica `padding: 8px 10px 8px 8px`, y «Preparar la travesura» mantiene un hueco libre sobre el control flotante de música sin solaparlo.

### 2. Cabecera, portada y sistema visual

- **FEAT-0008:REQ-2.1** — En móvil, la cabecera usa el grupo de banderas (`mobile-language language-flags`) con dos botones de bandera sin SVG, `aria-pressed` en el idioma activo y sin menú hamburguesa. El grupo queda pegado al borde derecho del viewport (borde derecho entre `width - 32` y `width`). Al pulsar una bandera cambia el idioma de la página y el título principal. En escritorio son visibles `.site-nav` y el grupo de banderas.
- **FEAT-0008:REQ-2.2** — En 390×844 y 360×800, el header y la franja roja caben dentro del viewport, la ilustración del hero mide como máximo 310×270 px, la nota mágica no solapa el bloque de confianza, las dos acciones del hero caben dentro del viewport y no hay desbordamiento horizontal.
- **FEAT-0008:REQ-2.3** — El selector de idioma se compone exclusivamente de dos botones de bandera: la opción activa usa fondo lima `rgb(208, 239, 145)` y opacidad 1, y la inactiva queda atenuada con opacidad 0,62.
- **FEAT-0008:REQ-2.4** — La jerarquía tipográfica del estudio usa 16 px para «TU ESCENA», 14 px para los pasos en escritorio y 12 px en móvil sin ocultar sus etiquetas, 13 px para «La grabación se crea…» y 12 px en seminegrita para «Sin subidas. Sin esperas. Sin registro.».
- **FEAT-0008:REQ-2.5** — En escritorio, la escala tipográfica de la landing usa 16 px para `.site-nav a`, 12 px para `.hero-eyebrow`, `.magic-strip` y los enlaces de la franja, 14 px para `.magic-note strong`, 12 px para `.magic-note small` y 12 px para los eyebrows de sección como `.how-section .eyebrow`.
- **FEAT-0008:REQ-2.6** — En escritorio y móvil, el selector de idioma usa únicamente botones de bandera, mantiene claramente activa la bandera seleccionada y centra verticalmente el grupo en la cabecera con una desviación máxima de 1,5 px. Los títulos y eyebrows de sección se muestran a 12 px o más.

### 3. Creación, inspiración y portada en móvil

- **FEAT-0008:REQ-3.1** — En móvil, la sección de creación cabe desde su borde superior hasta el final de la sección sin scroll horizontal ni interno, con la privacidad visible antes del borde inferior, la acción de avance dentro del viewport y separada al menos 24 px del dock de música. La nota de privacidad ocupa como máximo dos líneas y la ayuda de fotos (`photo-help`) como máximo tres, manteniendo la mención a Gemini.
- **FEAT-0008:REQ-3.2** — La llamada a la acción de inspiración queda centrada (diferencia ≤1,5 px entre centros), su botón supera 200 px de ancho, el copy ocupa como máximo dos líneas y no genera desbordamiento horizontal.
- **FEAT-0008:REQ-3.3** — En móvil, el formulario de creación usa espaciado compacto y coloca los dos uploaders de fotos en dos columnas con drop zones de altura reducida (≤160 px). Ambos controles y el resto de ajustes de escena, modo, banda sonora y generación siguen siendo accesibles.
- **FEAT-0008:REQ-3.4** — En anchos de 320 y 390 px, la home, el formulario de creación y el sandbox evitan desbordamiento horizontal, controles recortados y truncados forzados; el copy responsive conserva las etiquetas completas y legibles.
- **FEAT-0008:REQ-3.5** — En móvil, la landing usa `padding: 26px 18px 36px` en el hero, `margin-bottom: 20px` en las acciones, `margin-top: 25px` en la confianza, `.magic-note` en `bottom: -5px; left: -15px`, `.magic-strip` con `min-height: 68px; margin: 0; border-radius: 0` y el título de «Cómo funciona» a 28 px; las banderas quedan centradas verticalmente (≤1,5 px), «Cómo funciona» queda a la derecha de «Gratis, sin registro» en la misma fila y no hay overflow horizontal.

### 4. Sandbox y pantalla completa en móvil

- **FEAT-0008:REQ-4.1** — En móvil, el sandbox de juego presenta topbar, escenario, paleta y dado dentro del viewport sin scroll interno ni horizontal. La paleta queda debajo del escenario a ancho completo; las cuatro pestañas (Objetos, Elfo, Elfa, Edición) se apilan en cuatro filas con el texto oculto y solo icono. En Objetos el panel muestra diez props en 5 columnas × 2 filas; en Elfo y Elfa, diez botones en 5×2 con imágenes únicas; en Edición, cinco herramientas en una fila de 5 columnas. La goma mide ≤48 px y la paleta conserva la misma altura entre pestañas.
- **FEAT-0008:REQ-4.2** — En pantalla completa móvil, los iconos de las acciones de la topbar quedan centrados horizontal y verticalmente (≤1,5 px), el botón de salida usa el icono `door-open`, hay al menos siete controles, todos caben dentro del viewport y la salida devuelve a la vista normal.

### 5. Revisión responsive y 320 px

- **FEAT-0008:REQ-5.1** — A 320×720, la home, el formulario de creación y el sandbox son usables sin desbordamiento horizontal: las banderas y acciones del hero caben, el paso 1 no desborda ni en el shell ni en el panel ni en el título, la acción «Preparar la travesura» queda dentro del viewport y por encima del dock, los controles de la topbar y la goma caben, y la secuencia de captura con PNG y «Volver al juego» sigue siendo usable.
- **FEAT-0008:REQ-5.2** — La interfaz de modos, paleta, lienzo, sandbox y captura es usable y responsive en escritorio y móvil de 320 y 390 px sin desbordamiento horizontal.
- **FEAT-0008:REQ-5.3** — La interfaz es responsive en escritorio y móvil de 320 y 390 px sin desbordamiento horizontal.

## Fuera de alcance

- No es una aplicación nativa ni ofrece funcionamiento offline.
- No define diseños específicos para tabletas más allá del comportamiento responsive.
- No incorpora gestos multitáctiles complejos.
