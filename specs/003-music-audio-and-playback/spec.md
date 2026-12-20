# FEAT-0003 — Música, audio y reproducción

**Checklist:** [tasks.md](./tasks.md)

## Propósito

La experiencia incorpora música y efectos de sonido con reproducción compartida y coherente entre la landing, el sandbox y el vídeo exportado. Esta especificación cubre las pistas, la mezcla, los efectos CC0, el ciclo de vida de la reproducción, los controles y la atribución de licencias.

## Requisitos

### 1. Pistas, reproducción web y controles

- **FEAT-0003:REQ-1.1** — Al cargar la aplicación se elige aleatoriamente una de tres canciones locales: **Deck the Halls B**, **Jingle Bells 3** o **Up on a Housetop**. La selección activa es la misma para el reproductor web y el siguiente vídeo. El usuario puede cambiarla por otra o por `Sin música`; no se sortea de nuevo al grabar salvo que se recargue la aplicación.
- **FEAT-0003:REQ-1.2** — La web debe ofrecer controles accesibles de reproducción y pausa. Cambiar de canción reinicia la reproducción desde el inicio y `Sin música` detiene el audio.
- ~~**FEAT-0003:REQ-1.3** — La velocidad de la música web se adapta automáticamente al contexto: 1× en la landing y primer paso, 1,5× en el juego y segundo paso, y silencio en el paso de resultado, sin control manual de velocidad.~~ *(Sustituido por FEAT-0003:REQ-1.14 y FEAT-0015:REQ-3.3.)*
- **FEAT-0003:REQ-1.4** — Al reproducir el vídeo generado, la música de fondo de la web se pausa y no se reanuda automáticamente. El audio ya mezclado en el archivo no se modifica.
- **FEAT-0003:REQ-1.5** — Al cargar la web con una canción seleccionada, el reproductor intenta iniciarla automáticamente sin esperar a pulsar el botón. Si la política del navegador bloquea el autoplay, mantiene visible una acción accesible para reproducirla manualmente y muestra un aviso comprensible. Los controles de reproducción y pausa están disponibles en la home en escritorio y móvil.
- **FEAT-0003:REQ-1.6** — Tras un bloqueo de autoplay, el primer clic compatible en la página activa la música y el botón de reproducción sigue funcionando. El control se gestiona solo desde React, sin el atributo nativo `autoPlay`, para evitar dos reproducciones compitiendo al cambiar de pista.
- **FEAT-0003:REQ-1.7** — La música web se pausa al iniciar una generación y al reproducir el vídeo generado. No se reanuda automáticamente al pausar o terminar el vídeo; solo una acción explícita la reanuda.
- **FEAT-0003:REQ-1.8** — La música se reproduce automáticamente al cargar, adapta su velocidad al contexto (1×/1,5×), se pausa al generar o reproducir un vídeo sin reanudarse automáticamente y muestra atribución Creative Commons. El sandbox no pausa la música salvo que se reproduzca un vídeo generado. *(La velocidad en Elfo Snap se rige por FEAT-0015:REQ-3.3.)*
- **FEAT-0003:REQ-1.9** — La música web suena a 1× en el paso 1 de creación, a 1,5× en el paso 2 y en el modo juego, y permanece silenciosa durante el paso 3 de creación. *(La velocidad en Elfo Snap se rige por FEAT-0015:REQ-3.3.)*
- ~~**FEAT-0003:REQ-1.10** — El control global de música muestra un botón de reproducir/pausar solo con icono y nombre accesible, con el selector de canción inmediatamente a su izquierda.~~ *(Sustituido por FEAT-0003:REQ-1.15 y FEAT-0015:REQ-3.1–3.4.)*
- ~~**FEAT-0003:REQ-1.11** — La card de escena del estudio incluye un selector «Banda sonora» con icono de nota musical que actualiza la misma pista compartida por el reproductor global y el vídeo. El juego expone solo el selector global.~~ *(Sustituido por FEAT-0003:REQ-1.16 y FEAT-0015:REQ-3.1–3.4.)*
- **FEAT-0003:REQ-1.12** — El selector global de canción usa la paleta lima/bosque del botón de reproducir/pausar y no ofrece «Sin música», porque la pausa ya silencia el reproductor global. El selector «Banda sonora» de escena usa fondo oscuro cerrado `rgb(41, 71, 58)`; en su lista nativa la opción activa usa fondo lima y las no activas verde oscuro `rgb(13, 43, 34)`. *(En Elfo Snap, el popup de música se rige por FEAT-0015:REQ-3.1–3.4 y no ofrece «Sin música».)*
- **FEAT-0003:REQ-1.13** — Cuando el footer entra en el viewport, el selector de música y el botón de reproducir/pausar compartidos se mueven a su espacio dedicado sin tapar texto. Cuando el footer sale del viewport, el dock flotante se muestra de nuevo con la pista seleccionada y el estado de reproducción. Los controles son usables en ambas ubicaciones.
- **FEAT-0003:REQ-1.14** — La velocidad automática de la música web se mantiene fuera de Elfo Snap: 1× en la landing y el primer paso de creación, 1,5× en el segundo paso y en las vistas sin control propio, y silencio en el paso de resultado de Crea tu vídeo. En Elfo Snap la velocidad se elige manualmente según FEAT-0015:REQ-3.3.
- **FEAT-0003:REQ-1.15** — El control global de música mantiene el botón de reproducir/pausar solo con icono, nombre accesible y selector de canción inmediatamente a su izquierda en las vistas donde se muestra. En Elfo Snap el control global está oculto y la música se gestiona mediante el popup de FEAT-0015:REQ-3.1–3.4, que comparte pista y estado de reproducción.
- **FEAT-0003:REQ-1.16** — La card de escena de Crea tu vídeo mantiene el selector «Banda sonora» con icono de nota musical que actualiza la misma pista compartida por el reproductor global y el vídeo. Elfo Snap actualiza esa misma pista mediante su popup propio (FEAT-0015:REQ-3.2).

### 2. Música del vídeo y mezcla

- **FEAT-0003:REQ-2.1** — La canción seleccionada se mezcla en la pista de audio del vídeo, repitiéndose si es necesario y ajustándose a la duración final. `Sin música` excluye la banda sonora. Los efectos de sonido pueden usarse junto a la música o envían silencio a la pista musical.
- **FEAT-0003:REQ-2.2** — La banda sonora del vídeo entra desde silencio con una rampa, respeta `Sin música` y acompaña los mini-guiones; los efectos locales se sincronizan con el plan.
- **FEAT-0003:REQ-2.3** — La canción del vídeo empieza en el offset 0 cuando arranca su primer segmento. Los cambios de velocidad de 1× a 1,5× y de 1,5× a 2× usan una rampa de 2 segundos sin cortes y mantienen la sincronización con el plan de 30 segundos.

### 3. Efectos de sonido y ciclo de vida

- **FEAT-0003:REQ-3.1** — Los doce efectos aportados deben servirse como archivos locales optimizados mediante la base pública configurada, sin llamadas a Freesound ni a otros servicios de audio en tiempo de ejecución. La licencia CC0 del paquete cartoon se conserva en `public/audio/effects/cartoon-license.txt`.
- **FEAT-0003:REQ-3.2** — Con el sonido activado, el motor carga y programa risas para apariciones y primeros planos, pop/explosión y cristal para transiciones, y pops, boings, saltos, desplazamientos y silbidos para movimientos y objetos. La elección deriva del mismo plan de coreografía que el renderizado; las campanillas sintetizadas complementan los recursos locales.
- **FEAT-0003:REQ-3.3** — Los recursos necesarios se descargan y decodifican antes de iniciar la grabación. Un fallo de carga o decodificación muestra un error comprensible y no entrega un vídeo incompleto como válido.
- **FEAT-0003:REQ-3.4** — Cancelar, reiniciar o sustituir una generación detiene y libera los nodos y contextos de audio asociados; una operación anterior no sigue sonando ni altera una posterior.
- **FEAT-0003:REQ-3.5** — Con sonido activado, los efectos locales se programan desde el mismo plan que el renderizado y se sincronizan con cada acción; `Sin música` o el audio desactivado no crean pista musical. Las peticiones de audio respetan la base pública.
- **FEAT-0003:REQ-3.6** — Los errores de audio se comunican de forma comprensible y una cancelación limpia nodos, contexto y recursos sin dejar sonido ni generación residual.
- **FEAT-0003:REQ-3.7** — El sandbox limita a diez los efectos de sonido simultáneos (`MAX_CONCURRENT_EFFECTS = 10`): al crear el undécimo no se añade; al terminar (`ended`), fallar (`error`) o rechazar `play()` se libera su hueco y permite crear un nuevo efecto.

### 4. Atribución y licencias

- **FEAT-0003:REQ-4.1** — Mientras haya una canción seleccionada, el footer muestra `"[Nombre de la canción]" Kevin MacLeod (incompetech.com)` y la atribución CC BY 4.0, con enlaces a `https://incompetech.com` y `https://creativecommons.org/licenses/by/4.0/`. El texto se actualiza con la selección y desaparece con `Sin música`.
- **FEAT-0003:REQ-4.2** — El footer muestra la atribución musical completa y presenta la licencia mediante un enlace conciso «CC BY 4.0» con destino `https://creativecommons.org/licenses/by/4.0/`, sin repetir la URL en el texto.

## Fuera de alcance

- No compone música propia ni incorpora un secuenciador o editor de audio.
- No hace streaming desde servidores externos: los activos se sirven localmente.
- No permite al usuario sustituir las pistas ni subir audio propio.
