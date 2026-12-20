# FEAT-0004 — Sandbox interactivo y captura

**Checklist:** [tasks.md](./tasks.md)

## Propósito

El sandbox permite manipular libremente elfos, objetos y escena, y capturar el resultado en PNG o en clips de vídeo. Esta especificación cubre las herramientas, la paleta de elfos, la física ligera y las partículas, la pantalla completa, la captura congelada y la exportación PNG y de clips de 3, 5 y 10 segundos.

## Requisitos

### 1. Herramientas, actores y paleta

- **FEAT-0004:REQ-1.1** — El modelo de acciones del sandbox contiene diez props de paleta, seis acciones de elfo (chico y chica × volar, cruzar y aparecer), un dado que puede resolver a once props (los diez de paleta más la bola de nieve) y las seis acciones de elfo. Las peticiones de acción limitan el punto al rango visible y la pausa a un máximo de 250 ms; los puntos aleatorios permanecen acotados dentro del escenario.
- **FEAT-0004:REQ-1.2** — El dado resuelve de forma determinista y uniforme a cualquiera de los once props o de las seis acciones de elfo según el valor aleatorio recibido, sin repetir la selección de herramienta ni perder el estado seleccionado.
- **FEAT-0004:REQ-1.3** — La paleta del sandbox presenta pestañas para objetos, elfo, elfa y edición, con diez entradas en objetos, diez poses de elfo, diez poses de elfa y cinco herramientas de edición, más los controles comunes de dado, gravedad y música. Los nombres de objeto son reales y accesibles.
- **FEAT-0004:REQ-1.4** — El escenario mantiene el fondo elegido al alternar modos y permite cambiar la foto de fondo sin perder las acciones ya colocadas.
- **FEAT-0004:REQ-1.5** — Al elegir por primera vez una herramienta de acción se arma y muestra su sprite como cursor; los clics siguientes en el lienzo la usan. Los clics repetidos crean copias, el dado muestra la vista previa de su siguiente resultado, Espacio cambia esa vista previa y una pulsación larga en el lienzo en modo juego repite los clics hasta soltar. Los closeups risueños se anclan al borde más cercano con la cabeza orientada hacia dentro, se dibujan siempre por encima del resto de actores y el último se dibuja más grande; en captura o pausa siguen pegados al borde aunque ya hayan aparecido, al arrastrarlos se reanclan al borde más cercano y al volver al juego conservan borde y posición. En captura, los elfos de pose regular usan tamaño 205 y los de risa alternan entre una variante grande de 920 px con espejo y una pequeña de 115 px.
- **FEAT-0004:REQ-1.6** — La caja de herramientas ofrece acciones de props y elfos organizadas por pestañas, con identidad individual para cada elfo y elfa, y herramientas de edición como goma, texto, filtro de cámara, marco de cámara y selección. La goma elimina el prop, elfo o texto pulsado y el texto se coloca y edita con contenido, fuente, tamaño, giro, color y fondo. Las acciones de apertura sorpresa (`burst`) dibujan el prop cerrado a 0,75× con el borde inferior alineado con el elfo abierto, reproducen el sonido de apertura y sustituyen el prop por el elfo abierto al completarse la acción.
- **FEAT-0004:REQ-1.7** — Las herramientas de pose de elfosconservan identidad individual: las poses 1–10 existen para cada género, las poses 1–3 resuelven a `fly`, las 4–9 a `cross` y la 10 a `appear`, la clave de herramienta es `elf-{gender}-{pose}` y `sameTool`/`createActionRequest` distinguen y conservan la pose seleccionada.

### 2. Física, props y partículas

- **FEAT-0004:REQ-2.1** — Los objetos y elfos tienen colisiones ligeras: soltar un objeto sobre otro lo desplaza ligeramente y el paso de un elfo empuja objetos cercanos, sin física realista.
- **FEAT-0004:REQ-2.2** — Con gravedad activada, una multitud de 36 props permanece finita y acotada dentro del lienzo, con más de ocho objetos en el suelo y velocidades y giro asentados en reposo (giro absoluto <1,5 y velocidad media <1,5).

### 3. Pantalla completa, orientación y layout móvil

- **FEAT-0004:REQ-3.1** — El sandbox ofrece pantalla completa con sus herramientas y un control de salida visible y usable en escritorio y móvil. Si la Fullscreen API nativa no está disponible, se usa un modo alternativo que ocupa el viewport.
- **FEAT-0004:REQ-3.2** — Al abrir el sandbox en un viewport móvil, la escena arranca en orientación vertical de 720×1280 y el motor y la vista previa usan esa orientación desde el primer frame.
- **FEAT-0004:REQ-3.3** — Sin entrar en pantalla completa, el sandbox móvil presenta una escena y herramientas usables, además de una invitación visible a expandir. En pantalla completa, el escenario y los controles se reorganizan para caber en el viewport dinámico y las áreas seguras sin solapes, desbordamiento horizontal ni salida inaccesible; orientación, herramientas y captura siguen disponibles.
- **FEAT-0004:REQ-3.4** — Cambiar la orientación o el estado de pantalla completa conserva los actores existentes y el comportamiento de captura sin estirar la escena.
- **FEAT-0004:REQ-3.5** — Elegir «Solo quiero jugar» lleva el sandbox a la parte superior del viewport (`top` entre -2 y 2 px), deja visible el título `.sandbox-topbar__title h3` en los primeros 140 px y muestra la topbar sin etiqueta superior. La paleta de acciones queda debajo del escenario, a su mismo ancho y alineación izquierda (±1 px). El mazo y el HUD comparten fila dentro de la paleta, las cuatro pestañas comparten una fila por encima del panel y cada panel de acción muestra sus diez botones.

### 4. Captura congelada, PNG y vídeo del juego

- **FEAT-0004:REQ-4.1** — El sandbox usa una de las tres parejas reales como fondo al cargar y conserva las herramientas de colocación, edición y física descritas en FEAT-0004.
- **FEAT-0004:REQ-4.2** — El sandbox permite exportar capturas PNG y clips de vídeo con branding según FEAT-0004 y FEAT-0005.
- **FEAT-0004:REQ-4.3** — Al entrar en modo captura, el motor congela el movimiento sin borrar los actores ni props existentes y la composición en vivo muestra la marca `#ElfoCam`. El marco de cámara puede activarse o desactivarse y su estado persiste durante la captura. La captura mantiene la colocación de herramientas y permite arrastrar props, elfos y textos colocados para recolocarlos.
- **FEAT-0004:REQ-4.4** — El usuario elige salida horizontal de 1280×720 o vertical de 720×1280. La vista previa y el PNG exportado usan esa proporción sin estirar la escena.
- **FEAT-0004:REQ-4.5** — El PNG descargado se llama `elfocam-captura-{timestamp}.png` e incluye la marca `#ElfoCam` y el CTA localizado de ElfoCam con la URL `elfocam.lualab.xyz` (en español «Juega y captura tus elfos en» y en inglés «Play and capture your elves at»), manteniendo el resto de la composición libre de controles de la aplicación. La exportación respeta el idioma, la orientación y el filtro de color activos, y vuelve a un PNG idéntico al original al desactivar el filtro.
- **FEAT-0004:REQ-4.6** — Los controles del juego son compactos y coherentes: cuatro pestañas (`Objetos`, `Elfo`, `Elfa`, `Edición`), diez botones por panel y trece botones totales con acciones (dado, música y goma incluidos), todos con ancho y alto uniformes (±0,5 px). El dado es solo icono, sin texto, de altura ≤54 px en escritorio y ≤48 px en móvil; la música usa `aria-label` con «música» y altura ≤54 px en escritorio y ≤48 px en móvil; la goma mide lo mismo que el dado. Elfo y Elfa muestran diez imágenes únicas cada uno (20 en total). El título fijo es «Juega y crea capturas», sin rótulos de modo. El botón de ayuda abre un diálogo «Cómo se juega» con las instrucciones «Elige una acción y pulsa en la escena.» y «mantén pulsado para repetir». Pausa, PNG y grabación son botones solo-icono: el PNG descarga `elfocam-captura-\d+.png` de 1280×720; al pausar, la grabación de vídeo se deshabilita con el tooltip «Disponible mientras la escena está en movimiento»; el diálogo «Grabar un vídeo» ofrece 3", 5" y 10", sin inputs, graba audio y vídeo con estado de cuenta atrás, bloquea el cierre durante la grabación y descarga `elfocam-video-\d+\.(mp4|webm)`. La marca de captura se dibuja también mientras se graba vídeo. La captura opcional de micrófono del diálogo de vídeo se rige por FEAT-0015:REQ-2.1–2.3.
- ~~**FEAT-0004:REQ-4.7** — El filtro de cámara («Normal» y «Colorido», con saturación y tono y botones `aria-pressed`) se aplica a la escena y al PNG: en modo Colorido el fondo se dibuja sin filtro en un búfer intermedio y la escena se compone una sola vez con filtro CSS `saturate(...) hue-rotate(...)` antes de volcar el búfer al lienzo principal; al volver a Normal se restaura la imagen original. La herramienta «Selección» de Edición activa `aria-pressed`, `data-tool="select"` y `data-capturing="false"`, informa «Selección / Arrastra para mover» en `palette-selection`, permite arrastrar un actor más de 80 px mientras la escena sigue en movimiento sin pausarla, conserva `data-actor-count` y no coloca actores nuevos al hacer clic en el lienzo.~~ *(La parte de filtro se sustituye por FEAT-0015:REQ-4.1–4.4; la herramienta Selección se mantiene en FEAT-0004:REQ-4.8.)*
- **FEAT-0004:REQ-4.8** — La herramienta «Selección» de Edición activa `aria-pressed`, `data-tool="select"` y `data-capturing="false"`, informa «Selección / Arrastra para mover» en `palette-selection`, permite arrastrar un actor más de 80 px mientras la escena sigue en movimiento sin pausarla, conserva `data-actor-count` y no coloca actores nuevos al hacer clic en el lienzo.

## Fuera de alcance

- No es un editor de imagen o vídeo profesional ni guarda escenas o prompts.
- No implementa física compleja, colisiones rígidas realistas ni multijugador.
- No sube las capturas o clips a un servidor.
