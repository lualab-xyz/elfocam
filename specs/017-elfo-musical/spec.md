# FEAT-0017 — Elfo Musical

**Checklist:** [tasks.md](./tasks.md)

## Propósito

Nuevo minijuego de piano navideño en formato apaisado. El jugador aprende villancicos con tres modos —Práctica, Desafío y Libre— sobre un piano de 24 teclas blancas (Do4–Mi7) más negras. Toda la música se sintetiza localmente con Web Audio, sin backend ni recursos externos nuevos. El juego se integra en el hub y mantiene la experiencia de vista completa sin scroll.

## Requisitos

### 1. Hub, ruta y vista

- **FEAT-0017:REQ-1.1** — El hub muestra una tarjeta activa de «Elfo Musical» con icono, título, descripción y acción de jugar que abre `#/musical`. Sustituye una de las tarjetas «Próximamente»: quedan 3 juegos activos y 2 próximos.
- **FEAT-0017:REQ-1.2** — `#/musical` es una ruta hash estable y recargable. La vista muestra cabecera de juego con volver al hub, marca y título minimalista; no muestra contenido de otras vistas. Atrás/adelante del navegador funciona.
- **FEAT-0017:REQ-1.3** — Elfo Musical ocupa la pantalla sin scroll de página en escritorio y móvil apaisado. Al entrar se pausa y oculta el reproductor musical flotante compartido; al salir se liberan nodos de audio y el estado de la partida no se conserva.
- **FEAT-0017:REQ-1.4** — El hub sigue cabiendo sin scroll en escritorio y móvil a 320 y 390 px con 3 tarjetas activas y 2 «Próximamente».
- **FEAT-0017:REQ-1.5** — Al implementar se actualizan las referencias de navegación y hub de FEAT-0011 que enumeraban cinco vistas y dos juegos activos.

### 2. Orientación y responsive

- **FEAT-0017:REQ-2.1** — Elfo Musical está diseñado para apaisado. En escritorio y móvil apaisado el teclado completo, los controles de modo/canción y el elfo caben en el viewport sin scroll de página ni desbordamiento horizontal.
- **FEAT-0017:REQ-2.2** — En orientación vertical se muestra un overlay localizado «Gira el móvil para jugar» que impide interactuar con el juego. Al girar a apaisado el overlay desaparece y se conservan modo, canción y progreso. No se fuerza la orientación del dispositivo ni se exige pantalla completa.
- **FEAT-0017:REQ-2.3** — En móvil apaisado (como 844×390 y 667×375) las 24 teclas blancas y sus negras se adaptan al ancho disponible sin scroll horizontal, sin solaparse entre sí y con áreas pulsables utilizables.

### 3. Teclado y audio

- **FEAT-0017:REQ-3.1** — El piano tiene 24 teclas blancas de Do4 a Mi7 y 17 teclas negras (41 en total). Cada tecla es un control operable por clic o toque, con estado visual al pulsarse y nombre accesible localizado; las blancas muestran el nombre de la nota.
- **FEAT-0017:REQ-3.2** — Las notas se sintetizan en el navegador con Web Audio, con timbre navideño de piano/juguete y envolvente suave. El contexto de audio se reanuda en la primera interacción; si el audio no está disponible, el juego sigue funcionando sin romperse.
- **FEAT-0017:REQ-3.3** — Un fallo reproduce el efecto «mec» y un acierto/completado puede añadir una breve campanilla. Los sonidos son locales y no se añaden archivos de audio externos.
- **FEAT-0017:REQ-3.4** — El reproductor musical compartido no suena durante Elfo Musical ni se reanuda automáticamente al salir.

### 4. Canciones

- **FEAT-0017:REQ-4.1** — El juego incluye estos cinco villancicos: «Jingle Bells», «Deck the Halls», «Noche de Paz», «Campana sobre campana» y «Los peces en el río». Cada uno define localmente su melodía monofónica con notas y duraciones; todas las notas pertenecen al rango Do4–Mi7.
- **FEAT-0017:REQ-4.2** — En Práctica y Desafío se elige canción con un selector visible. Cambiar de canción reinicia el progreso y vuelve al primer fragmento/primera nota. En Libre el selector se oculta o deshabilita.
- **FEAT-0017:REQ-4.3** — Los títulos se muestran en ES/EN de forma coherente (con nombre habitual traducido cuando exista, como «Noche de Paz» / «Silent Night»).

### 5. Modos de juego

- **FEAT-0017:REQ-5.1** — Hay tres modos seleccionables: Práctica, Desafío y Libre. Al entrar se inicia Práctica con la primera canción. Cambiar de modo reinicia el progreso y actualiza las pistas disponibles. En Libre no hay canción activa ni estados de error.
- **FEAT-0017:REQ-5.2** — En Práctica la canción se divide en fragmentos consecutivos que respetan el fraseo musical de cada villancico (el último, las notas restantes); cada canción define sus bloques y ninguno parte una frase melódica. La app reproduce el fragmento actual iluminando cada tecla, y después el jugador debe repetirlo.
- **FEAT-0017:REQ-5.3** — En Práctica se ven las teclas del fragmento actual como pistas, con la siguiente tecla esperada destacada. Al acertar se avanza; al fallar suena «mec», se marca la tecla incorrecta, se destaca la correcta y no se avanza hasta pulsarla. Hay un botón para escuchar de nuevo el fragmento.
- **FEAT-0017:REQ-5.4** — Al completar un fragmento se avanza automáticamente al siguiente y se reproduce; al completar la canción se muestra una celebración con opción de repetir o cambiar de canción.
- **FEAT-0017:REQ-5.5** — En Desafío solo se muestra el nombre de la canción y se destaca la primera tecla; no se muestran más pistas de notas. Al fallar suena «mec» y la canción se reinicia desde la primera nota, destacando de nuevo la primera tecla. Al completar todas las notas se muestra el éxito y se puede reiniciar.
- **FEAT-0017:REQ-5.6** — En Libre todas las teclas suenan y se pueden pulsar sin errores, puntuación ni progreso; no hay pistas de canción.

### 6. Estética, accesibilidad e idioma

- **FEAT-0017:REQ-6.1** — La vista tiene estética navideña atractiva: paleta cálida (rojo, verde, dorado, azul noche), luces/guirnalda y motivos navideños, piano de madera y un elfo sentado en una esquina del piano que reacciona al pulsar teclas o al fallar. El elfo y los adornos no tapan las teclas ni los controles.
- **FEAT-0017:REQ-6.2** — Los estados de tecla pulsada, pista, siguiente tecla, error y acierto se distinguen por algo más que el color (forma, icono, etiqueta o animación). La interfaz tiene contraste legible y respeta `prefers-reduced-motion`.
- **FEAT-0017:REQ-6.3** — Todos los controles y textos tienen versión ES/EN, nombres accesibles, foco visible y funcionamiento con teclado. Los mensajes de error, éxito y cambio de modo se anuncian mediante una región `aria-live`.
- **FEAT-0017:REQ-6.4** — Los textos del hub y la ayuda mencionan Elfo Musical de forma natural sin convertirse en un manual ni enumerar exhaustivamente juegos.

## Fuera de alcance

- No graba ni comparte partidas, puntuaciones, composiciones ni clips de audio/vídeo.
- No incluye cuentas, backend, analítica, publicidad ni almacenamiento de progreso entre sesiones.
- No añade más canciones, letras sincronizadas, acordes, acompañamiento automático ni archivos de audio nuevos.
- No implementa MIDI, mapeo de teclado físico, editor de canciones ni grabación de composiciones.
- No fuerza orientación, pantalla completa ni bloqueo del dispositivo.
- No modifica Crea tu vídeo ni Elfo Snap.
