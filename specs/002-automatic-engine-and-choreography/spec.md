# FEAT-0002 — Motor automático y coreografía

**Checklist:** [tasks.md](./tasks.md)

## Propósito

El modo automático genera una travesura reproducible de 30 segundos sin intervención del usuario. Esta especificación describe el plan determinista, los niveles estándar y caos, los mini-guiones, la apertura, las poses y closeups, el cierre, el parpadeo único, la fotografía final, el HUD y la composición visual de la cámara.

## Requisitos

### 1. Plan reproducible y estructura temporal

- **FEAT-0002:REQ-1.1** — El plan de coreografía debe usar un PRNG determinista y reproducible a partir de una semilla, con valores acotados y sin dependencias de `Math.random` durante el renderizado.
- **FEAT-0002:REQ-1.2** — **Crea tu vídeo** ofrece únicamente **Travesura estándar** (inicial) y **Caos total**, ambos automáticos, sin creador manual.
- **FEAT-0002:REQ-1.3** — Ambos niveles generan siempre un vídeo de 30 segundos con dos fotos, dos elfos fijos rojos, nombre de habitación, fecha y hora. Los ajustes de creación se presentan en una línea en escritorio y apilados en móvil, con los valores iniciales y los efectos de cámara de FEAT-0002.
- **FEAT-0002:REQ-1.4** — **Caos total** programa 105 acciones frente a las 75 de **Travesura estándar**, con más mini-guiones, mayor densidad y solapamiento. Ambos comparten estructura de apertura, crescendo y cierre.
- **FEAT-0002:REQ-1.5** — Las transiciones finales pueden ser `roll`, `car`, `closeup` o `powder`; todas existen en la selección aleatoria y terminan exactamente en el inicio de la fotografía final.
- **FEAT-0002:REQ-1.6** — Los props de los gags se acumulan durante la travesura y permanecen hasta el corte de la fotografía final, donde desaparecen por completo para dejar la imagen limpia.
- **FEAT-0002:REQ-1.7** — La travesura dura 30 segundos en ambos modos automáticos. La fotografía final ocupa los últimos 3 segundos y el resto se reparte entre apertura, crescendo y transición final.
- **FEAT-0002:REQ-1.8** — La coreografía automática mantiene una progresión de menor a mayor densidad: apertura reconocible, mini-guiones encadenados y mayor presencia de elfos, objetos y sonido hacia el final.
- **FEAT-0002:REQ-1.9** — Los objetos y las apariciones se acumulan durante la escena, pero desaparecen por completo al revelar la fotografía final en los últimos 3 segundos. Las transiciones ocultan el corte sin parpadeo estroboscópico.
- **FEAT-0002:REQ-1.10** — El planificador `travesura` reproduce el nivel de actividad del modo intenso, con unas 75 acciones de elfos y props, conserva sus cues musicales y termina a 1,5×.
- **FEAT-0002:REQ-1.11** — El planificador `total` programa unas 105 acciones de elfos y props y mantiene su rampa musical final a 2×.
- **FEAT-0002:REQ-1.12** — Ambos modos automáticos duran 30 segundos, encadenan mini-guiones solapados con actividad creciente y mantienen acción continua en los últimos 10 segundos antes del blink. Cuando los elfos cruzan, lanzan o sueltan objetos, los props afectados reciben reacciones visibles de colisión o impulso.

### 2. Guiones, apertura y poses

- **FEAT-0002:REQ-2.1** — El vídeo se construye con mini-guiones reutilizables encadenados en crescendo: apertura con regalo y taza cerrados que se abren, apariciones de los dos elfos, cruces, objetos lanzados, apariciones colgadas, laterales y en bolsa, y un cierre con blink.
- **FEAT-0002:REQ-2.2** — Los objetos lanzados o soltados se acumulan con colisiones ligeras. Las apariciones no muestran el corte de cintura ni el texto `¡JI, JI, JI!`.
- **FEAT-0002:REQ-2.3** — Durante la generación, los elfos deben desplazarse por la escena, dejar estelas de humo, interactuar con objetos navideños y protagonizar apariciones en primer plano y risitas.
- **FEAT-0002:REQ-2.4** — Cada generación elige uno de tres guiones —**Asalto exprés**, **Taller caótico** y **Fiesta del papel**— y los adapta a la escena, los elfos y los objetos disponibles.
- **FEAT-0002:REQ-2.5** — Los cortes se ocultan con transiciones basadas en `roll`, `car`, `closeup` y `powder`, compatibles con el casting y acompañadas de destello no estroboscópico y sonido sincronizado.
- **FEAT-0002:REQ-2.6** — Las apariciones de risita mantienen el borde inferior recortado del sprite fuera del lienzo durante toda la aparición.
- **FEAT-0002:REQ-2.7** — El catálogo de sprites usa la figura que corresponde semánticamente a cada mini-guion: elfa fuera de la caja, elfo fuera de la taza, elfo colgado y los elfos risueños de los dos closeups de apertura. Si la figura ya incluye su prop, no se añade una caja o taza duplicada.
- **FEAT-0002:REQ-2.8** — Al empezar el vídeo automático se muestra un closeup risueño cada vez, se retira el primero antes de mostrar el segundo y queda 1 segundo sin ninguno de los dos antes del cruce que entrega el regalo y la taza. El resto de mini-guiones usa poses coherentes con su acción: colgarse, trepar, balancearse y caer en diagonal.
- **FEAT-0002:REQ-2.9** — Los mini-guiones automáticos distribuyen los props en reposo por todo el ancho y alto útil de la escena, no solo cerca del centro horizontal, conservando sprites legibles y reacciones de colisión.
- **FEAT-0002:REQ-2.10** — Tras su entrada, el regalo, la taza y los elfos emergentes de la apertura permanecen estáticos mientras reposan; no oscilan, balancean ni se mecen. La apertura narrativa conserva su cambio de estado inicial y sus salidas guionizadas.
- **FEAT-0002:REQ-2.11** — Los dos closeups risueños iniciales se colocan más abajo para que el borde inferior oculte su recorte inferior, en orden secuencial, con visibilidad individual y un segundo de ausencia compartida antes del cruce de entrega.
- **FEAT-0002:REQ-2.12** — El primer closeup risueño entra por un lateral de la escena y no tapa el HUD de fecha/hora.

### 3. Parpadeo, cierre y fotografía final

- **FEAT-0002:REQ-3.1** — La fotografía final comienza exactamente en `D - 3` y permanece hasta el final sin objetos ni elfos animados. Las nuevas acciones terminan antes de ese corte.
- **FEAT-0002:REQ-3.2** — La fotografía final permanece reconocible y visible hasta el final, sin tarjeta opaca ni aparición anticipada.
- **FEAT-0002:REQ-3.3** — La fotografía final ocupa los últimos 3 segundos. La transición única termina exactamente en `D - 3` y al revelarse la foto todos los objetos y elfos han desaparecido.
- **FEAT-0002:REQ-3.4** — El cierre se resuelve con un único blink entre 25,9 y 27,0 segundos en el que el elfo que cubre la escena, la retirada de props y elfos temporales y el cambio de fotografía forman una misma transición. La foto cambia con cobertura máxima y, al retirarse el elfo, la fotografía final permanece limpia durante los últimos 3 segundos, sin una fase de limpieza separada.
- **FEAT-0002:REQ-3.5** — La grabación debe mantener visible la fotografía final durante el cierre. La marca se limita al HUD discreto durante el vídeo y a un cierre textual en el último segundo, sin tarjeta opaca.
- **FEAT-0002:REQ-3.6** — **Caos total** usa el motor común para generar 30 segundos con 105 acciones, ritmo solapado y transición aleatoria.

### 4. HUD, marco y render de cámara

- **FEAT-0002:REQ-4.1** — El vídeo debe componerse en un lienzo panorámico de 1280 × 720 a 30 fps con estética de cámara de seguridad nocturna: grano, rótulos, marco, HUD y efectos equivalentes.
- **FEAT-0002:REQ-4.2** — El HUD mantiene la estética de cámara de seguridad con marco, `REC`, batería, nombre de habitación, fecha/hora, `#ElfoCam`, indicadores de efecto y texto en el idioma congelado al grabar. Los closeups se recortan bajo el lienzo y la marca del último segundo permanece.
- **FEAT-0002:REQ-4.3** — El marco tiene líneas de esquina más largas y gruesas. El punto rojo y `REC` van sin fondo; arriba a la derecha se muestra batería; arriba en el centro el nombre de habitación; abajo a la izquierda `#ElfoCam` sin fondo; en el centro inferior fecha y hora con fondo translúcido.
- **FEAT-0002:REQ-4.4** — En la esquina inferior derecha se muestran indicadores activos/inactivos de `B/W`, resolución (`HD`/`SD`) y cobertura, coherentes con blanco y negro, pixelado y errores de cámara.
- **FEAT-0002:REQ-4.5** — Las esquinas del marco de grabación tienen el grosor definido por la base del HUD y usan longitudes horizontales cinco veces y verticales tres veces esa base.

## Fuera de alcance

- No incluye un editor visual de coreografía ni creación manual de secuencias.
- No usa IA generativa remota para redactar o decidir los guiones.
- No simula física realista ni colisiones complejas dentro del modo automático.
