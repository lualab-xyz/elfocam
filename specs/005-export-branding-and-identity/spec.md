# FEAT-0005 — Exportación, marca e identidad

**Checklist:** [tasks.md](./tasks.md)

## Propósito

El vídeo y las capturas exportadas mantienen la identidad visual de ElfoCam y un resultado compatible con Android y con las redes sociales. Esta especificación cubre los formatos de descarga y duración, el branding en vídeo y PNG, la marca SVG de cámara, el favicon, el dominio público y los enlaces sociales y de autoría.

## Requisitos

### 1. Formatos de vídeo y exportación

- **FEAT-0005:REQ-1.1** — El usuario debe poder descargar el resultado como `elfocam-travesura.webm` o `elfocam-travesura.mp4` según el formato realmente generado.
- **FEAT-0005:REQ-1.2** — «Crea tu vídeo» debe realizar una única grabación `MediaRecorder` y priorizar WebM con VP9/Opus, VP8/Opus o WebM genérico; solo usa MP4 H.264/AAC como fallback cuando el navegador no admite WebM. No se reintenta otro formato sobre los mismos recursos de grabación.
- **FEAT-0005:REQ-1.3** — El archivo WebM del creador debe conservar `TimecodeScale`, `Info` y todos los clusters de nivel superior, y añadir `Duration` en `Info` para que reproductores, galerías y redes sociales reconozcan la duración completa.

### 2. Branding de vídeo y exportaciones

- **FEAT-0005:REQ-2.1** — La marca del vídeo mantiene la URL discreta y el cierre textual `#ElfoCam` con llamada a la acción en el último segundo, sin barra opaca y con la foto final visible. Las risitas no muestran el corte de cintura del sprite.
- **FEAT-0005:REQ-2.2** — La marca final del vídeo queda ligeramente más alta sin tocar la fecha/hora, omite el punto final tras la URL y presenta explícitamente la web en ambos idiomas: «Graba tu elfo en la web elfocam.lualab.xyz» en español y «Make your elf video on the web elfocam.lualab.xyz» en inglés.
- **FEAT-0005:REQ-2.3** — El branding de exportación y vídeo coloca un logotipo circular al pie izquierdo con borde izquierdo entre 30 y 40 px, `#ElfoCam` alineado a la izquierda separado 5–20 px del logotipo, y un CTA localizado de dos líneas alineado a la derecha en `x = ancho - 34`: «Juega y captura tus elfos en» / «Play and capture your elves at» encima de `elfocam.lualab.xyz` en negrita (`bold`/700). El PNG siempre incluye la marca; `setVideoBranding(true)` la activa y `setVideoBranding(false)` la desactiva en la captura de vídeo.

### 3. Marca de cámara y favicon

- **FEAT-0005:REQ-3.1** — La marca de cámara se dibuja como SVG inline en cabecera y pie con el mismo arte. Usa `viewBox="0 0 128 128"`, no incorpora un círculo exterior de fondo (`:scope > circle` ausente), contiene cinco círculos, dos rectángulos y el gorro con el trazado exacto `M 32 46 C 36 16, 76 12, 98 30 C 103 34, 102 41, 95 43 C 88 45, 81 40, 74 39 C 59 37, 46 42, 32 46 Z`. El contenedor `.brand__mark` mide 39×39 px y no añade un `span` interno. El favicon usa el círculo exterior oscuro `<circle cx="64" cy="64" r="62" fill="#122620"/>` y el mismo motivo de cámara con gorro.
- **FEAT-0005:REQ-3.2** — La marca permanece visible, nítida y sin recortes en cabecera y pie a 1440, 390 y 320 px de ancho, sin generar desbordamiento horizontal ni romper la alineación del header.
- **FEAT-0005:REQ-3.3** — La marca de cámara se usa en la identidad visual de la aplicación y del footer como un único motivo, sin sustituirla por logotipos distintos ni introducir recursos remotos. La versión del favicon mantiene el círculo exterior para asegurar contraste en las pestañas del navegador.
- **FEAT-0005:REQ-3.4** — El favicon muestra una cámara sobre un círculo exterior oscuro con un gorro navideño inclinado de borde claro y pompón, legible a tamaño favicon. El SVG declara `viewBox="0 0 128 128" width="128" height="128"`, con el cuerpo de cámara `<rect x="16" y="50" width="82" height="62"`, el lente `<circle cx="57" cy="81" r="21"`, el gorro iniciado en `M 32 46 C 36 16, 76 12, 98 30` y el pompón `<circle cx="101" cy="40" r="10.5"`.

### 4. Dominio, URL pública y redes

- **FEAT-0005:REQ-4.1** — La URL pública, el usuario de campaña y el perfil de Instagram deben ser configurables mediante variables de entorno. El valor vigente es `@elfocam.ig`, `https://www.instagram.com/elfocam.ig/` y `https://elfocam.lualab.xyz`.
- **FEAT-0005:REQ-4.2** — La URL pública por defecto es `https://elfocam.lualab.xyz`, configurable mediante `VITE_APP_URL`. La URL se muestra sin protocolo durante el vídeo y el cierre usa el dominio configurado; `.env.example` y la documentación reflejan este valor. El cambio no afecta a `VITE_BASE_PATH` ni a la ruta de preview de CodePods (`/api/proxy/ElfoCam/elfocam/`).
- **FEAT-0005:REQ-4.3** — Todos los enlaces sociales y referencias de comunidad apuntan únicamente a Instagram `@elfocam.ig` (`https://www.instagram.com/elfocam.ig/`), con `#ElfoCam` como hashtag de campaña.

### 5. Autoría y atribución

- **FEAT-0005:REQ-5.1** — El pie muestra una línea de atribución accesible y responsive en español e inglés. En español, «Aplicación creada con IA por Bruno Grillo. Un experimento de Lualab.xyz.»; en inglés, «AI-powered app by Bruno Grillo. A Lualab.xyz experiment.». `Bruno Grillo` enlaza a `https://brunogrillo.dev` y `Lualab.xyz` a `https://lualab.xyz`, como enlaces externos seguros (`target="_blank"`, `rel="noreferrer"`). Las URLs no se muestran como texto entre paréntesis. El pie incluye también privacidad, copyright y atribución musical.

## Fuera de alcance

- No incluye cuentas de usuario, marca de agua configurable ni alojamiento de vídeos.
- No transcodifica en servidor ni genera formatos distintos de WebM y MP4.
- No integra SDK ni API de redes sociales para publicar automáticamente.
