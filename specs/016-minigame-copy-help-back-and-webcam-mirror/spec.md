# FEAT-0016 — Copy de minijuegos, volver en ayuda móvil y espejo de webcam frontal

**Checklist:** [tasks.md](./tasks.md)

## Propósito

ElfoCam se presenta como una colección creciente de minijuegos navideños, no como una web limitada a los dos juegos disponibles en cada momento. La ayuda mantiene su navegación de escritorio y, en móvil, el botón de volver ocupa el hueco del botón de ayuda de la cabecera. En Elfo Snap, la webcam frontal se muestra como espejo para que mover una mano en el lado real coincida con el lado mostrado.

## Requisitos

### 1. Copy general de ElfoCam como minijuegos

- **FEAT-0016:REQ-1.1** — La landing presenta ElfoCam como minijuegos navideños con elfos traviesos, sin reducir la propuesta a los dos juegos activos. Mantiene la acción «Jugar» / «Play», la marca ElfoCam, el mensaje de privacidad local, el funcionamiento en móvil, tablet u ordenador y el acceso gratuito sin registro. El texto de apoyo puede resumir la oferta como «Crea tu vídeo, prepara capturas y mucho más» o equivalente.
- **FEAT-0016:REQ-1.2** — El hub y la ayuda describen una colección creciente de minijuegos. La ayuda explica que habrá nuevas travesuras sin enumerar solo «Crea tu vídeo» y «Elfo Snap» como si fueran toda la oferta. Las tarjetas y cabeceras de los juegos activos conservan sus nombres y descripciones propias.
- **FEAT-0016:REQ-1.3** — El título del documento, la descripción, los metadatos Open Graph y los valores estáticos de `index.html` se alinean con el enfoque de minijuegos en español e inglés, manteniendo las palabras clave de elfos traviesos, magia navideña y privacidad local.
- **FEAT-0016:REQ-1.4** — Todos los textos nuevos existen en español e inglés con paridad de claves, y se conservan las menciones obligatorias a privacidad local, ausencia de envío a servidores, código en GitHub, música CC BY 4.0 y ausencia de cuentas o anuncios activos.

### 2. Botón de volver en la ayuda móvil

- **FEAT-0016:REQ-2.1** — La cabecera contextual muestra marca, selector de idiomas y botón de ayuda `?` a la derecha de las banderas en landing, hub y ayuda; en Crea tu vídeo y Elfo Snap muestra un control para volver al hub, la marca y el título del juego. En móvil, dentro de la vista de ayuda, el hueco derecho de la cabecera ocupado por el botón de ayuda muestra en su lugar un botón de volver con el mismo estilo, tamaño y etiqueta accesible localizada; al pulsarlo vuelve a la vista anterior o al hub. En escritorio la ayuda conserva el botón `?` en la cabecera y el botón de volver dentro del contenido.
- **FEAT-0016:REQ-2.2** — En móvil se oculta el botón de volver del contenido de ayuda para evitar duplicidad y se mantiene el de la cabecera. El cambio no provoca desbordamiento horizontal ni altera la navegación, el selector de idiomas, la música flotante o el resto de vistas en 320 px y 390 px.

### 3. Espejo de la webcam frontal en Elfo Snap

- **FEAT-0016:REQ-3.1** — Con permiso concedido, la imagen de la cámara se dibuja en directo como fondo de la escena cubriendo el lienzo sin deformarse. Cambiar de cámara sustituye la fuente activa y, al apagar la webcam, se liberan las pistas y se restaura el fondo seleccionado antes de encenderla. Si la cámara activa es frontal, la imagen de fondo se dibuja invertida horizontalmente; si es trasera o no se puede determinar, se dibuja sin invertir.
- **FEAT-0016:REQ-3.2** — La detección de cámara frontal consulta `getSettings().facingMode` (`user` como frontal y `environment` como trasera), después `getCapabilities().facingMode` cuando el ajuste no está disponible y, como último recurso, el nombre de la pista con indicios de cámara frontal o trasera. La detección se recalcula en cada cambio de cámara y al apagar la webcam no queda ningún espejo activo.
- **FEAT-0016:REQ-3.3** — El espejo se aplica solo a la capa de fondo de la escena, incluido el PNG y el clip de vídeo exportados. Los elfos, objetos, textos, marco de cámara y filtro de color se dibujan sin invertir. Las fotos de fondo y el fondo restaurado al apagar la webcam nunca se espejan.

## Fuera de alcance

- No añade minijuegos nuevos ni modifica las mecánicas internas de Crea tu vídeo o Elfo Snap.
- No añade un control manual para activar o desactivar el espejo, ni zoom, recorte, rotación o encuadre de la webcam.
- No cambia la estructura de secciones de la ayuda ni el diseño de escritorio de la ayuda.
- No añade idiomas distintos de español e inglés.
- No modifica la política de privacidad local ni incorpora backend, cuentas, analítica o publicidad activa.
