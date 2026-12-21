# FEAT-0015 — Webcam, micrófono y controles multimedia en Elfo Snap

**Checklist:** [tasks.md](./tasks.md)

## Propósito

Elfo Snap incorpora un fondo de webcam en directo con conmutación entre cámaras, captura opcional del micrófono en los clips de vídeo y controles multimedia propios en popups: música con pista, velocidad y silencio, y filtro de color con activación explícita y sliders deshabilitados cuando está apagado. Todo el procesado sigue siendo local y la vista mantiene su experiencia sin scroll.

## Requisitos

### 1. Webcam como fondo de Elfo Snap

- **FEAT-0015:REQ-1.1** — Elfo Snap muestra un botón de webcam en la barra superior, junto a «Usar una foto», con icono y nombre accesible localizado. Al entrar en la vista la webcam está apagada y no se solicita permiso de cámara hasta que el usuario pulsa el botón.
- **FEAT-0015:REQ-1.2** — Con una única cámara disponible, cada pulsación alterna entre encender esa cámara y apagarla. Con varias cámaras, cada pulsación avanza a la siguiente cámara y, tras la última, vuelve al estado apagado; desde apagado se enciende siempre la primera cámara. El botón indica si está apagada o qué cámara está activa mediante su etiqueta accesible y su estado visual.
- ~~**FEAT-0015:REQ-1.3** — Con permiso concedido, la imagen de la cámara se dibuja en directo como fondo de la escena, en su orientación original y cubriendo el lienzo sin deformarse. Cambiar de cámara sustituye la fuente activa. Al apagar la webcam se liberan las pistas de cámara y se restaura el fondo que estuviera seleccionado antes de encenderla.~~ La orientación original se sustituye por el espejo automático de la cámara frontal: véase **FEAT-0016:REQ-3.1**.
- **FEAT-0015:REQ-1.4** — Elegir una foto de fondo, confirmar un reinicio de escena que sustituya el fondo o salir de la vista Elfo Snap apaga la webcam y libera sus pistas. La foto elegida se mantiene como fondo al apagar la webcam y las acciones ya colocadas no se pierden.
- **FEAT-0015:REQ-1.5** — Si no hay cámara, `navigator.mediaDevices` no está disponible o el permiso se deniega o falla, la webcam permanece apagada, se conserva el fondo actual y se muestra un aviso localizado y accesible. Un nuevo intento vuelve a solicitar la cámara y limpia el aviso anterior.
- **FEAT-0015:REQ-1.6** — El fondo de webcam forma parte de la composición exportada en PNG y clips de vídeo, respeta el filtro de color y el resto de capas de la escena. Ningún fotograma se sube ni se persiste, y las pistas de cámara se detienen al apagar, reiniciar, salir o desmontar la vista.

### 2. Micrófono en la grabación de clips

- **FEAT-0015:REQ-2.1** — El diálogo «Grabar un vídeo» incluye un checkbox «Capturar micrófono», desactivado por defecto en cada apertura. El permiso de micrófono solo se solicita al iniciar la grabación si el checkbox está marcado.
- **FEAT-0015:REQ-2.2** — Con «Capturar micrófono» marcado y permiso concedido, el audio del micrófono se mezcla con la música y los efectos activos en la pista de audio del clip. Con el checkbox desmarcado, el clip no incluye micrófono. Al terminar, cancelar o fallar la grabación se detienen y liberan las pistas del micrófono.
- **FEAT-0015:REQ-2.3** — Si el permiso de micrófono se deniega o el dispositivo falla, la grabación continúa sin micrófono y muestra un aviso localizado y accesible indicando que el clip se grabará sin micrófono. La música y los efectos activos se mantienen en la pista de audio.

### 3. Popup de música en Elfo Snap

- **FEAT-0015:REQ-3.1** — El botón de música de la paleta de Elfo Snap abre un popup accesible con un checkbox «Usar música». Al abrirse, el checkbox refleja si el reproductor compartido está reproduciendo música. Desmarcarlo pausa y silencia la música y deshabilita el selector de canción y el control de velocidad; marcarlo reanuda la pista seleccionada con la velocidad elegida y habilita los controles. El botón de la paleta indica visualmente si hay música activa.
- **FEAT-0015:REQ-3.2** — El popup ofrece un selector con las tres canciones locales existentes, sin opción «Sin música», y actualiza la misma pista compartida por el resto de vistas y el vídeo. Mientras «Usar música» está desmarcado, el selector y la velocidad están deshabilitados y conservan el valor elegido.
- **FEAT-0015:REQ-3.3** — El popup ofrece tres velocidades: Normal (1×), 1,5× y 2×. La velocidad manual afecta solo a Elfo Snap, con 1,5× como valor inicial al entrar en la vista, y se conserva mientras la aplicación sigue abierta. Fuera de Elfo Snap se mantiene la velocidad automática definida en FEAT-0003.
- **FEAT-0015:REQ-3.4** — Los popups de música y filtro son excluyentes: abrir uno cierra el otro. Cada popup se cierra al pulsar de nuevo su botón, al pulsar fuera o con Escape, y mantiene sus cambios al cerrarse y reabrirse.
- **FEAT-0015:REQ-3.5** — El botón de música de la paleta muestra el icono `volume-off` cuando no hay música reproduciéndose y `music-2` cuando hay música activa, conservando su nombre accesible, su estado `aria-pressed` y el resto de su comportamiento.

### 4. Popup de filtro de color

- **FEAT-0015:REQ-4.1** — El botón de filtro de la pestaña Edición de Elfo Snap abre un popup con un checkbox «Usar filtro de color» que sustituye a las pestañas Normal/Colorido. El checkbox está desmarcado cuando el filtro está en modo normal y marcado cuando el modo color está activo.
- **FEAT-0015:REQ-4.2** — Con «Usar filtro de color» desmarcado, los sliders de saturación y tono están deshabilitados, la escena y las exportaciones se dibujan sin filtro de color y se conservan los valores guardados. Al marcarlo, los sliders se habilitan, se aplica el filtro con los valores actuales y al volver a desmarcarlo se restaura la imagen original.
- **FEAT-0015:REQ-4.3** — El filtro se aplica a la escena y al PNG con la misma composición en búfer intermedio descrita en FEAT-0004:REQ-4.7: con filtro activo el fondo se dibuja sin filtro en un búfer intermedio y la escena se compone una sola vez con `saturate(...) hue-rotate(...)` antes de volcar el búfer al lienzo principal. Los sliders mantienen los rangos de saturación 0–2 (paso 0,05) y tono 0–360 (paso 5).
- **FEAT-0015:REQ-4.4** — El slider de saturación y el slider de tono se distinguen visualmente: el de tono muestra en su pista el espectro cromático completo y un indicador circular del tono seleccionado, mientras que el de saturación mantiene una pista de saturación neutra. El indicador del tono se actualiza al mover el slider.
- **FEAT-0015:REQ-4.5** — La herramienta «Selección» de Edición conserva su comportamiento: activa `aria-pressed`, `data-tool="select"` y `data-capturing="false"`, informa «Selección / Arrastra para mover» en `palette-selection`, permite arrastrar un actor más de 80 px mientras la escena sigue en movimiento sin pausarla, conserva `data-actor-count` y no coloca actores nuevos al hacer clic en el lienzo.

### 5. Accesibilidad, idioma y experiencia sin scroll

- **FEAT-0015:REQ-5.1** — Todos los controles nuevos tienen textos y nombres accesibles en español e inglés, funcionan con teclado y exponen estado (`aria-pressed`, `aria-expanded`, `disabled` o `role="alert"`/`status` según corresponda). Los popups no tapan de forma permanente la escena, no provocan desbordamiento horizontal y Elfo Snap sigue sin scroll de página en escritorio, 320 px y 390 px.
- **FEAT-0015:REQ-5.2** — El resto de controles y comportamientos de Elfo Snap se mantienen: selección y colocación de acciones, dado, gravedad, pausa, PNG, grabación de 3/5/10 s, pantalla completa, foto de fondo y cambio de orientación.
- **FEAT-0015:REQ-5.3** — Los popups de música y filtro se muestran centrados horizontal y verticalmente en el viewport, tanto en escritorio como en móvil, en lugar de anclados a una esquina o al botón que los abre. Conservan su tamaño máximo y siguen cabiendo sin desbordamiento en 320 px y 390 px.
- **FEAT-0015:REQ-5.4** — En Elfo Snap a pantalla completa en móvil (hasta 480 px de ancho), todos los controles de la barra superior —orientación, foto, webcam, reinicio, ayuda, pausa, PNG, vídeo y salida— se muestran en una única fila sin salto de línea ni desbordamiento, con botones compactos de altura máxima 34 px (≤30 px por debajo de 340 px).

## Fuera de alcance

- ~~No añade espejo, recorte, rotación ni controles de encuadre de la webcam.~~ El espejo automático de cámara frontal queda diferido a **FEAT-0016:REQ-3.1**; FEAT-0015 no añade recorte, rotación ni controles de encuadre.
- No ofrece un desplegable con la lista de cámaras ni de micrófonos: la webcam se recorre con el botón de alternancia.
- No graba ni procesa micrófono fuera de la grabación de clips de vídeo; el PNG no lleva audio.
- No añade canciones nuevas, editor de audio ni velocidad manual fuera de Elfo Snap.
- No incorpora webcam en Crea tu vídeo ni en otras vistas del hub.
- No sube, guarda ni sincroniza fotogramas, audio o preferencias de webcam/micrófono en servidores; las preferencias viven solo en la sesión abierta.
- No modifica la lógica de generación de vídeo de Crea tu vídeo.
