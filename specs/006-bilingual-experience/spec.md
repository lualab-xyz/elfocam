# FEAT-0006 — Experiencia bilingüe ES/EN

**Checklist:** [tasks.md](./tasks.md)

## Propósito

Toda la experiencia es bilingüe en español e inglés, en interfaz, metadatos y contenido del vídeo. Esta especificación cubre la cobertura de copys, el cambio de idioma, el selector, la persistencia, los metadatos del documento y el contenido traducido del vídeo.

## Requisitos

### 1. Cobertura y cambio de idioma

- **FEAT-0006:REQ-1.1** — El idioma inicial es español y existe inglés completo en la landing, carga de fotos, música, creación, sandbox, captura, errores, estados, diálogos y textos para compartir.
- **FEAT-0006:REQ-1.2** — El cambio de idioma se aplica sin recargar la página y actualiza los diccionarios de interfaz y los textos accesibles.
- **FEAT-0006:REQ-1.3** — El inglés debe cubrir todos los textos del estudio y la página, incluidos `Sin música`/`No music`, `GRABACIÓN 01`/`RECORDING 01`, los meses del HUD `ENE…DIC`/`JAN…DEC`, las ayudas, los modos, la paleta, el sandbox, la captura y los errores.
- **FEAT-0006:REQ-1.4** — Todos los textos de modos, paleta, dado, acciones, progreso, sandbox, captura y estados están traducidos en español e inglés, sin traducir marca, URL, usuario social, títulos de canciones ni atribución legal.
- **FEAT-0006:REQ-1.5** — Los diccionarios español e inglés mantienen paridad y traducen los modos, pasos, HUD y estados, sin traducir marca, URL, usuario, canciones ni atribución legal.

### 2. Selector, persistencia y metadatos

- **FEAT-0006:REQ-2.1** — El selector ES/EN está en la cabecera, presentado con dos botones de bandera tanto en escritorio como en móvil. La última elección se recuerda localmente en `localStorage` (`elfocam-language`). Al cambiar de idioma se actualizan `html lang`, el título y las metadescripciones.

### 3. Contenido traducido del vídeo y activos no traducidos

- **FEAT-0006:REQ-3.1** — El vídeo debe usar el idioma seleccionado en el momento de grabarlo: meses, rótulo por defecto, risa y llamada a la acción. Cambiar el idioma después no altera vídeos ya generados ni sus textos.
- **FEAT-0006:REQ-3.2** — No se traducen la marca `ElfoCam`, `#ElfoCam`, la URL configurada, el usuario `@elfocam.ig`, los títulos de las canciones, la atribución legal de Creative Commons ni el nombre de habitación introducido por el usuario.

## Fuera de alcance

- No añade idiomas distintos de español e inglés.
- No traduce automáticamente texto introducido por el usuario ni nombres propios.
- No incluye un portal editorial o CMS para gestionar traducciones.
