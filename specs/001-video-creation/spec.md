# FEAT-0001 — Creación de vídeo

**Checklist:** [tasks.md](./tasks.md)

## Propósito

La aplicación convierte dos o tres fotos de una habitación en un vídeo navideño de cámara de seguridad. Esta especificación cubre la entrada de fotos y su privacidad, la selección de modos y ajustes, la interfaz del estudio, la generación del resultado y la descarga o compartición posterior.

## Requisitos

### 1. Fotos, privacidad y muestras

- **FEAT-0001:REQ-1.1** — El sistema exige una foto inicial ordenada (`before`) y una final desordenada (`after`) antes de preparar la travesura mediante dos únicos controles, que aceptan `image/jpeg`, `image/png` e `image/webp`.
- **FEAT-0001:REQ-1.2** — Cada archivo debe validarse como imagen JPG, PNG o WebP de hasta 15 MB. Un tipo no admitido o un archivo ilegible debe mostrar «Usa una imagen JPG, PNG o WebP.»; uno que supere 15 MB debe mostrar «La imagen supera 15 MB. Elige una versión más ligera.». La carga de una foto válida limpia su error y actualiza la miniatura.
- **FEAT-0001:REQ-1.3** — El sistema debe ofrecer una acción para probar con fotos de ejemplo sin aportar archivos propios. Elegirá aleatoriamente una de las tres parejas incluidas y mostrará una confirmación visible de escena cargada.
- **FEAT-0001:REQ-1.4** — Las fotos del usuario deben procesarse como URLs de objeto locales. El sistema no debe subirlas ni persistirlas en un backend y debe revocarlas al retirarlas, sustituirlas, reiniciar o desmontar el estudio.
- **FEAT-0001:REQ-1.5** — El paso de fotos debe incluir una ayuda pequeña con enlace a `https://gemini.google.com/app` para crear imágenes que falten, sin integrar servicios de Gemini ni subir archivos a ellos. Debe mostrarse además un aviso de privacidad local.
- **FEAT-0001:REQ-1.6** — El resultado debe usar las dos fotos para mostrar la escena inicial, la travesura y la fotografía final como cierre limpio de los últimos tres segundos.
- **FEAT-0001:REQ-1.7** — En **Crea tu vídeo** se exigen siempre dos fotos: inicial ordenada y final desordenada, mediante dos únicos controles de carga. La validación admite JPG, PNG o WebP de hasta 15 MB, está disponible la ayuda con enlace a Gemini, se ofrecen tres parejas de ejemplo y las fotos permanecen en local.
- **FEAT-0001:REQ-1.8** — El formulario de creación usa un icono `lucide-lightbulb` junto al texto «¿Te falta la foto ordenada? Pide a Gemini que te la genere con la misma posición.», con fondo transparente y enlace a Gemini (`https://gemini.google.com/app`). El salto `.photo-help__break` queda oculto (`display: none`) en escritorio y visible (`inline`) en móvil. La nota `.privacy-note` dice exactamente «Lo que pasa en casa se queda en casa. Las fotos no se suben ni se almacenan.», ocupa una línea en escritorio y queda centrada (`justify-content: center`). El paso 1 no muestra avisos textuales previos a la interacción con los controles.
- **FEAT-0001:REQ-1.9** — La acción «Probar con fotos de ejemplo» carga aleatoriamente una de las tres parejas reales de ejemplo (`salon-papel`, `salon-cojines` o `entrada-cintas`), con su foto ordenada y su foto de la trastada, manteniendo cada valor de `Math.random` dentro de su rango estable.

### 2. Modos y configuración de la escena

- **FEAT-0001:REQ-2.1** — La aplicación ofrece dos modos visibles en pestañas: **Crea tu vídeo** (inicial) y **Juega y crea capturas**. Cambiar de pestaña conserva el estado independiente de cada modo, incluida la selección de herramientas, el fondo del sandbox y los ajustes de creación. El sandbox elige al cargar una de las tres parejas de fotos reales como fondo.
- **FEAT-0001:REQ-2.2** — Dentro de **Crea tu vídeo** las únicas variantes son dos modos automáticos: **Travesura estándar** (inicial) y **Caos total**. El modo no incluye creador manual, paleta de creación, dado ni previsualización de transiciones.
- **FEAT-0001:REQ-2.3** — En creación y juego se usan el elfo y la elfa fijos con ropa roja, sin controles de número de elfos, género ni color de ropa.
- **FEAT-0001:REQ-2.4** — El formulario de creación pide nombre de habitación (máximo 40 caracteres), fecha y hora iniciales. En escritorio, nombre, fecha y hora comparten una línea; en móvil se apilan sin desbordamiento. Los valores iniciales son la fecha local de hoy y `23:59:05` con `step=1`. El formulario incluye el bloque de efectos de grabación (blanco y negro, pixelado y errores de cámara) y la música con atribución, sin otros bloques de detalles, interruptor manual de sonido ni selector de color.
- **FEAT-0001:REQ-2.5** — No hay selector de duración. Ambos modos automáticos duran 30 segundos y se graban en 1280 × 720 a 30 fps. No se muestran resúmenes redundantes de duración o foto final junto al botón de grabar.
- **FEAT-0001:REQ-2.6** — Antes de grabar, el usuario debe poder configurar el modo automático (`standard` o `total`), el nombre de habitación, fecha y hora iniciales, blanco y negro, pixelado, errores de cámara, banda sonora y efectos.
- **FEAT-0001:REQ-2.7** — El nombre de habitación admite hasta 40 caracteres y se muestra en mayúsculas con tipografía monoespaciada del sistema y ajuste automático de tamaño. Si está vacío, se muestra `GRABACIÓN 01` o `RECORDING 01` según el idioma.
- **FEAT-0001:REQ-2.8** — El usuario debe poder activar independientemente blanco y negro, pixelado y errores de cámara. Sus valores iniciales son desactivado, desactivado y activado. Los efectos se aplican a la escena y las transiciones sin volver ilegibles los rótulos, el tiempo ni la marca, y sin parpadeo estroboscópico.

### 3. Interfaz del estudio

- **FEAT-0001:REQ-3.1** — Las cards de modo muestran icono, título y una frase breve orientada al usuario. No repiten el resumen del modo seleccionado ni exponen detalles internos de implementación.
- **FEAT-0001:REQ-3.2** — El idioma seleccionado tiene tratamiento visual activo. La card verde de escena contiene únicamente el mensaje «Sin subidas. Sin esperas. Sin registro.» y el resumen de escena se limita a sus datos y opciones, sin miniaturas ni recetas; la nota de privacidad permanece en el paso 1.
- **FEAT-0001:REQ-3.3** — Las cards de modo de creación mantienen un formato compacto sin altura mínima forzada ni contenedor grande de icono. Usan los emojis 🧝 y 💥 sobre el título y la descripción breve, con tamaño de icono 28 px y descripción de 13 px, conservando la selección y el comportamiento responsive.
- **FEAT-0001:REQ-3.4** — El paso de preparación coloca fecha y hora de grabación en la misma fila, muestra el copy «La grabación se crea directamente en tu navegador.», alinea la nota de render con la privacidad usando el mismo tamaño de icono y inicio de texto, presenta «¡El nombre, la fecha y la hora aparecerán en la grabación!» sin margen superior, alinea «Preparar la travesura» a la derecha y mantiene «Grabar mi trastada» abajo, al mismo alto que la acción anterior.
- **FEAT-0001:REQ-3.5** — La vista de resultado muestra los enlaces de edición a 12 px, el nombre de archivo `elfocam-travesura.{ext}` a 8 px, sus metadatos a 10 px y el texto social a 12 px. Junto al icono de Instagram aparece literalmente `@elfocam.ig #ElfoCam` separado del prompt, enlazando a `https://www.instagram.com/elfocam.ig/`.

### 4. Generación, resultado y reinicio

- **FEAT-0001:REQ-4.1** — Si el usuario cancela la preparación o la grabación, debe volver a los ajustes sin obtener un resultado incompleto. Una operación cancelada no debe modificar una generación posterior.
- **FEAT-0001:REQ-4.2** — La grabación se ejecuta en tiempo real durante 30 segundos, muestra progreso y permite cancelar. Al finalizar ofrece un vídeo reproducible.
- **FEAT-0001:REQ-4.3** — Compartir debe usar Web Share con el archivo cuando sea posible y, como alternativa, compartir o copiar texto y URL. El sistema no publica automáticamente en redes sociales.
- **FEAT-0001:REQ-4.4** — Los errores de carga, generación o falta de soporte de grabación deben comunicarse en la interfaz, permitiendo volver a ajustes o reiniciar el flujo.
- **FEAT-0001:REQ-4.5** — **Travesura estándar** se graba en tiempo real, se descarga con el nombre esperado y mantiene editables los ajustes al volver atrás.
- **FEAT-0001:REQ-4.6** — Al terminar el vídeo, la música web permanece en pausa y el botón de reproducción queda deshabilitado; **Empezar de nuevo** reinicia fotos, resultado y estado de música.
- **FEAT-0001:REQ-4.7** — El resultado permite reproducir, descargar como `elfocam-travesura.{ext}`, compartir y editar ajustes sin perder el estado editable del formulario.
- **FEAT-0001:REQ-4.8** — **Caos total** se graba en 30 segundos, pausa la música web, conserva la pista de audio en el archivo y, al reiniciar, deja el formulario limpio sin vídeo anterior.

## Fuera de alcance

- No incluye un editor de vídeo manual ni montaje cuadro a cuadro.
- No sube ni procesa las fotos o el vídeo en un servidor: todo ocurre en el navegador.
- No gestiona cuentas, biblioteca de proyectos ni historial persistente de creaciones.
