# FEAT-0011 — Hub de minijuegos y navegación a pantalla completa

**Checklist:** [tasks.md](./tasks.md)

## Propósito

ElfoCam deja de ser una web con scroll y se organiza como un hub de minijuegos con vistas exclusivas a pantalla completa. La landing se reduce a una portada de juego, el botón «Jugar» abre un menú en cuadrícula y cada minijuego se abre en su propia vista con cabecera contextual. La primera versión del hub incluye dos juegos activos —«Crea tu vídeo» y «Elfo Snap»— y tarjetas de próximos juegos. El catálogo crece con specs independientes; FEAT-0017 añade «Elfo Musical» y actualiza las referencias de navegación y hub de esta spec.

## Requisitos

### 1. Navegación entre vistas

- ~~**FEAT-0011:REQ-1.1** — La aplicación se organiza en cinco vistas exclusivas: landing, hub de juegos, Crea tu vídeo, Elfo Snap y ayuda. En cada momento se muestra una única vista y el cambio de vista no deja secciones de la vista anterior visibles.~~ Actualizado por **FEAT-0017:REQ-1.2**: se añade la vista exclusiva Elfo Musical (`#/musical`).
- ~~**FEAT-0011:REQ-1.2** — Cada vista tiene una ruta hash estable y recargable: `#/` para la landing, `#/juegos` para el hub, `#/crear` para Crea tu vídeo, `#/snap` para Elfo Snap y `#/ayuda` para la ayuda. Al entrar directamente en una ruta se abre la vista correspondiente.~~ Actualizado por **FEAT-0017:REQ-1.2**: se añade la ruta recargable `#/musical` para Elfo Musical.
- **FEAT-0011:REQ-1.3** — Los controles de navegación son enlaces o botones con destino explícito y funcionan con los controles de atrás y adelante del navegador. Al cambiar de vista, el foco y el desplazamiento se sitúan al inicio de la nueva vista.
- ~~**FEAT-0011:REQ-1.4** — La cabecera es contextual. En landing, hub y ayuda muestra marca, selector de idiomas y botón de ayuda `?` a la derecha de las banderas. En Crea tu vídeo y Elfo Snap muestra un control para volver al hub y la marca; la cabecera de cada juego identifica el juego con un título minimalista.~~ En móvil, la vista de ayuda sustituye el botón `?` por el botón de volver en el mismo hueco: véase **FEAT-0016:REQ-2.1**.
- **FEAT-0011:REQ-1.5** — La landing y el hub no tienen scroll vertical de página en escritorio ni en móvil. La vista de ayuda ocupa la pantalla y solo permite scroll interno si el contenido no cabe. Elfo Snap ocupa la pantalla sin scroll de página y su paleta puede tener scroll interno cuando no cabe. Crea tu vídeo es la única vista que puede tener scroll de página.

### 2. Landing de juego

- **FEAT-0011:REQ-2.1** — La landing conserva el hero de ElfoCam hasta la banda animada inferior, sin secciones de «Cómo funciona», estudio embebido, inspiración, comunidad ni footer completo.
- **FEAT-0011:REQ-2.2** — La acción principal del hero es «Jugar» / «Play» y abre el hub de juegos. La landing mantiene el mensaje de privacidad local y funciona en móvil, tablet u ordenador.
- **FEAT-0011:REQ-2.3** — En la landing, el selector de idiomas está arriba a la derecha, el botón de ayuda `?` queda a su derecha y el control de música está abajo a la derecha, accesible como botón/píldora flotante sin tapar la acción principal.
- **FEAT-0011:REQ-2.4** — La landing mantiene la ilustración del elfo visible en móvil y no provoca desbordamiento horizontal a 320 ni a 390 px.

### 3. Hub de minijuegos

- ~~**FEAT-0011:REQ-3.1** — El hub presenta una cuadrícula de tarjetas de minijuegos con dos juegos activos: «Crea tu vídeo», que abre `#/crear`, y «Elfo Snap», que abre `#/snap`. Cada tarjeta activa tiene título, descripción breve, icono o ilustración y una acción clara para jugar.~~ Actualizado por **FEAT-0017:REQ-1.1**: el hub pasa a tener tres juegos activos, incluido «Elfo Musical», que abre `#/musical`.
- ~~**FEAT-0011:REQ-3.2** — El hub muestra tres tarjetas adicionales en estado deshabilitado con la etiqueta «Próximamente» / «Coming soon», sin enlace ni acción, para comunicar que se publicarán más juegos.~~ Actualizado por **FEAT-0017:REQ-1.1**: quedan dos tarjetas «Próximamente» / «Coming soon» al activarse Elfo Musical.
- **FEAT-0011:REQ-3.3** — El hub cabe sin scroll de página en escritorio y en móvil, mantiene una jerarquía legible y no provoca desbordamiento horizontal a 320 ni a 390 px.
- **FEAT-0011:REQ-3.4** — El hub mantiene el selector de idiomas y el botón de ayuda en la cabecera, y el control de música flotante abajo a la derecha.

### 4. Crea tu vídeo como minijuego

- **FEAT-0011:REQ-4.1** — La vista Crea tu vídeo reutiliza el wizard actual de fotos, ajustes y resultado, con su estado propio, y se presenta con cabecera de juego, título minimalista y footer mínimo.
- **FEAT-0011:REQ-4.2** — Crea tu vídeo puede tener scroll de página, mantiene la privacidad local y no muestra los controles de modo ni las secciones de landing antiguas.
- **FEAT-0011:REQ-4.3** — El footer mínimo de Crea tu vídeo incluye enlace de privacidad/ayuda y referencia al repositorio de GitHub, sin el bloque musical completo ni las columnas de la landing clásica.

### 5. Elfo Snap como minijuego

- **FEAT-0011:REQ-5.1** — La vista Elfo Snap reutiliza el sandbox interactivo actual con su estado propio y se presenta con cabecera de juego y título minimalista.
- **FEAT-0011:REQ-5.2** — Elfo Snap se ajusta a la pantalla sin scroll de página en escritorio y móvil; el área de juego y la paleta se adaptan al alto disponible y la paleta puede desplazarse internamente cuando no cabe.
- **FEAT-0011:REQ-5.3** — Elfo Snap mantiene el botón de pantalla completa del propio juego, y al salir de pantalla completa vuelve a la vista de juego sin scroll de página.

### 6. Ayuda a pantalla completa

- **FEAT-0011:REQ-6.1** — El botón `?` de la cabecera abre la vista de ayuda a pantalla completa con secciones claras sobre privacidad local, ausencia de envío de datos al servidor, funcionamiento de los minijuegos, código en GitHub y música con licencia CC BY 4.0.
- **FEAT-0011:REQ-6.2** — La ayuda muestra la atribución de la pista musical seleccionada, con enlaces a `incompetech.com` y Creative Commons, y un enlace al repositorio `https://github.com/lualab-xyz/elfocam`.
- **FEAT-0011:REQ-6.3** — La ayuda dispone de un control visible para volver a la vista anterior o al hub, y mantiene el selector de idiomas y el control de música flotante.

### 7. Música y experiencia transversal

- **FEAT-0011:REQ-7.1** — La música mantiene el reproductor compartido actual: la pista se conserva al cambiar de vista y el control flotante de landing, hub y ayuda permite cambiar pista y reproducir o pausar.
- **FEAT-0011:REQ-7.2** — Crea tu vídeo y Elfo Snap exponen sus propios controles musicales dentro del juego; Elfo Snap conserva el botón de música de la paleta y Crea tu vídeo conserva la banda sonora en ajustes.
- **FEAT-0011:REQ-7.3** — La experiencia mantiene la privacidad local, el idioma persistente, la ausencia de UI publicitaria y el enlace al repositorio. El almacenamiento local del navegador queda disponible para preferencias y futuras memorias de juego sin enviar datos a servidores.

## Fuera de alcance

- No incluye autenticación, cuentas, backend, publicidad activa ni analítica.
- No implementa juegos nuevos ni la mejora de webcam y controles multimedia ampliados de Elfo Snap, que se especifican en FEAT-0015; cada juego o ampliación tendrá su spec independiente.
- No guarda todavía fotos ni partidas completas en almacenamiento local; solo quedan preparadas las preferencias actuales.
- No fusiona la rama feature con `dev` o `main` sin confirmación explícita.
