# ElfoCam

ElfoCam convierte dos fotos de una habitación —ordenada y desordenada— en un vídeo navideño de «cámara de seguridad» de 30 segundos, 1280 × 720 y 30 fps. Los elfos traviesos aparecen, se cruzan, dejan humo y trastos navideños, protagonizan primeros planos riéndose y cierran con la foto final. Incluye música y efectos locales, HUD con fecha y hora configurables, branding de campaña e interfaz ES/EN. Todo el procesamiento, la animación, el audio y la grabación ocurren en el navegador; las fotos no se envían a ningún servidor.

La aplicación tiene dos modos independientes:

- **Crea tu vídeo**: sube las fotos inicial y final, elige ajustes y graba la travesura descargable.
- **Juega y crea capturas**: sandbox interactivo para colocar elfos, objetos y textos, simular física y exportar capturas PNG o clips de vídeo con branding.

## Desarrollo

Requisitos: Node.js 22 o superior.

```sh
npm install
npm run dev
```

Comandos disponibles:

- `npm run build`: comprobación de TypeScript y build de producción.
- `npm run lint`: análisis estático con Oxlint.
- `npm run test:e2e`: pruebas reales de navegador con Playwright.
- `npm run preview`: sirve el build de producción.
- `npm run sprites`: recorta y optimiza los PNG transparentes a partir de las hojas originales de `art/source/`.

## Uso

### Crea tu vídeo

1. Sube la foto ordenada inicial y la desordenada final. Se admiten JPG, PNG y WebP de hasta 15 MB; las imágenes se mantienen como URLs locales revocables. Para mejor encuadre se recomiendan fotos horizontales desde el mismo ángulo.
2. Si falta la foto ordenada, la ayuda enlaza a Gemini para generarla con la misma composición. También puedes pulsar **Probar con fotos de ejemplo**, que elige aleatoriamente una de tres parejas reales incluidas en la aplicación.
3. Elige **Travesura estándar** (75 acciones) o **Caos total** (105 acciones). Ajusta el nombre de la habitación (`40` caracteres máximo), la fecha local, la hora inicial (`23:59:05` por defecto), blanco y negro, pixelado, errores de cámara, banda sonora y efectos.
4. Pulsa **Grabar mi trastada**. La generación dura 30 segundos porque `MediaRecorder` captura la animación en tiempo real.
5. Reproduce, descarga o comparte el resultado. El archivo se descarga como `elfocam-travesura.webm` o `.mp4` según el formato seleccionado por el navegador. Reproducir el resultado pausa la música de la web sin reanudarla automáticamente. El resultado enlaza a Instagram con `@elfocam.ig` y `#ElfoCam` para animar a compartir la creación.

### Juega y crea capturas

1. Pasa a la pestaña **Juega y crea capturas**. El escenario mantiene su propio estado al alternar entre modos.
2. Usa la paleta para colocar o arrastrar elfos y elfos femeninos en diez poses cada uno, objetos navideños con variantes, textos editables, borrador, gravedad, música, dado, marco de cámara, filtro de color y selección de actores.
3. El botón de vídeo abre un diálogo con clips de 3, 5 o 10 segundos y cuenta atrás; el botón de cámara exporta una captura PNG directa de 1280 × 720 en horizontal o 720 × 1280 en vertical.
4. Las capturas y los vídeos exportados incluyen el branding de campaña. El modo captura congela la escena, conserva los actores y ancla a los elfos que ríen a los bordes.

La selección musical, el idioma ES/EN y el filtro de color se recuerdan durante la sesión y en `localStorage` cuando corresponde. El pie muestra la atribución de la canción activa y los perfiles sociales configurados.

## Pruebas de navegador

```sh
npx playwright install chromium
npm run test:e2e -- --workers=1
```

La suite contiene 68 pruebas Playwright que levantan Vite automáticamente y verifican:

- Coreografía y densidad: 75/105 acciones, guiones, transiciones, acumulación de objetos, foto final, blink único, colisiones y gravedad con multitud.
- Grabación y descarga real: WebM con duración reparada, audio, cortes de foto, fecha/hora con cambio de día, HUD, cierre del último segundo, errores y cancelación.
- Música y audio: tres pistas locales, atribución CC BY 4.0, `Sin música`, autoplay recuperable, mezcla y sincronización, velocidad 1,5× y pausa al reproducir.
- Interfaz: ES/EN persistente, metadatos, cabecera con banderas, formulario compacto, landing, inspiración, footer, ayuda, viewport móvil de 320 y 390 px y ausencia de overflow.
- Sandbox: paleta de 10 elfos + 10 elfos femeninos + acciones, dado, gravedad, filtro de color, selección en movimiento, límite de 10 efectos de sonido, física, captura congelada, PNG en ambos ratios, texto, borrador, fullscreen, risitas ancladas, closeups y branding.
- Recursos y despliegue: tres parejas de fotos de ejemplo, 51 sprites con variantes de props, base de CodePods con prefijo restaurado y ausencia de redirecciones.

Se recomienda un worker por el límite de procesos del contenedor. `CHROMIUM_EXECUTABLE_PATH` permite usar otro ejecutable local de Chromium si fuera necesario. La suite usa la ruta de proxy `/api/proxy/ElfoCam/elfocam/` como en el entorno de preview.

## Configuración

Copia `.env.example` a `.env.local` para personalizar:

| Variable | Uso |
| --- | --- |
| `VITE_BASE_PATH` | Base de Vite: `/` o la ruta completa del proxy, siempre con `/` final |
| `VITE_APP_URL` | URL pública que aparece en el cierre del vídeo y en el branding; por defecto `https://elfocam.lualab.xyz` |
| `VITE_SOCIAL_HANDLE` | Usuario público de campaña; por defecto `@elfocam.ig` |
| `VITE_INSTAGRAM_URL` | Perfil de Instagram; por defecto `https://www.instagram.com/elfocam.ig/` |

El dominio público por defecto es `https://elfocam.lualab.xyz`. El nombre visible de la aplicación es **ElfoCam**; el usuario de Instagram y el hashtag acompañan al branding de las exportaciones.

Para el proxy de desarrollo de CodePods se usa `VITE_BASE_PATH=/api/proxy/ElfoCam/elfocam/`, de modo que la preview queda disponible en `https://codepods.brunogrillo.dev/api/proxy/ElfoCam/elfocam/`. Debe estar definida al arrancar `npm run dev` y al ejecutar `npm run build`; scripts, sprites, escenas, audio y favicon usan esa misma base. El dominio público `VITE_APP_URL` es independiente de la ruta de preview.

CodePods mapea la URL pública a `/` del puerto publicado. En desarrollo, Vite restaura internamente el prefijo para las peticiones HTTP y los WebSockets de HMR, compatible con URL con y sin prefijo, evitando redirecciones mientras el navegador conserva las URLs prefijadas.

## Arquitectura

- **React 19 + TypeScript + Vite 8**: interfaz de una sola página y build estático.
- `src/App.tsx`: landing bilingüe, cabecera, inspiración, comunidad, footer, atribución musical, diálogos y estado compartido de idioma y música.
- `src/components/VideoStudio.tsx`: alterna los modos **Crea tu vídeo** y **Juega y crea capturas** manteniendo el estado de ambos.
- `src/components/CreateStudio.tsx`: flujo de dos fotos, validación, muestras aleatorias, ajustes, progreso, reproducción, descarga y compartición.
- `src/components/SandboxStudio.tsx`: escenario interactivo, paleta de herramientas, física, captura congelada, exportación PNG y grabación de vídeo 3/5/10 s.
- `src/lib/choreography.ts`: plan reproducible de 30 segundos con PRNG, guiones, transiciones, mini-guiones, apertura narrativa, blink único y objetivos de 75/105 acciones.
- `src/lib/elfoEngine.ts`: render Canvas 1280 × 720 a 30 fps, elfos, humo, props, closeups, HUD, fecha/hora, efectos de cámara y end card con branding.
- `src/lib/sandboxEngine.ts`: motor interactivo con física ligera, colisiones, gravedad, orientación, filtro de color, texto, actores, efectos limitados y branding de exportación.
- `src/lib/props.ts`: catálogo de 10 props de paleta, bola de nieve para dado/juego, variantes reales y resolución de archivos.
- `src/lib/audioAssets.ts` y `src/lib/audio.ts`: manifiesto y mezcla Web Audio de música y efectos locales, con loop, rampas, límite de concurrencia y liberación de recursos.
- `src/lib/recorder.ts`: captura con `canvas.captureStream`, `MediaRecorder`, audio y reparación de duración WebM.
- `src/lib/webmDuration.ts`: parche EBML que conserva `Info`/clusters y añade `Duration` respetando `TimecodeScale`.
- `src/lib/photos.ts`: lectura, validación, miniaturas y URLs de objeto revocables.
- `src/components/MusicPlayer.tsx` y `src/components/ActionPalette.tsx`: controles musicales y paleta accesible del sandbox.
- `src/i18n.ts`: diccionario tipado ES/EN, persistencia, textos accesibles y de error.
- `public/`: 51 sprites (4 closeups, 18 elfos, 29 props con variantes), 3 canciones, 12 efectos de audio, 6 JPEG de ejemplo en 3 parejas y favicon.

No hay backend ni almacenamiento de fotografías. Google Fonts es la única dependencia externa de presentación. Los recursos de audio y sprites se sirven localmente.

## Formatos de vídeo

- **Crea tu vídeo** prioriza WebM (VP9/Opus, VP8/Opus o WebM genérico) y deja MP4 H.264/AAC como fallback para navegadores sin soporte WebM. El parche EBML garantiza que la duración y los clusters sean consistentes en reproductores, galerías y redes sociales.
- **Sandbox** prioriza MP4 H.264/AAC cuando el navegador lo ofrece y usa WebM como alternativa. Los clips cortos se graban con `captureStream(30)` y la pista de audio del escenario.

## Recursos y marca

Las tres parejas de escenas de ejemplo son originales del proyecto. Los 51 sprites proceden de las imágenes transparentes aportadas y conservan sus fuentes en `art/source/`; `art/manifest.json` documenta el inventario reproducible. Las canciones **Deck the Halls B**, **Jingle Bells 3** y **Up on a Housetop** son de Kevin MacLeod (incompetech.com), bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); el footer muestra la atribución de la selección activa. Los efectos locales son CC0 y la licencia del paquete cartoon se conserva en `public/audio/effects/cartoon-license.txt`. Los iconos de interfaz proceden de Lucide, salvo el icono social dibujado localmente.

La publicidad visible está desactivada; su contrato futuro se describe en `FEAT-0010`. La aplicación enlaza únicamente al perfil configurado y no publica automáticamente en redes.

## Documentación

- `specs/001-video-creation/spec.md` — fotos, privacidad, modos, creación y resultado.
- `specs/002-automatic-engine-and-choreography/spec.md` — motor determinista, guiones, coreografía, HUD y cierre.
- `specs/003-music-audio-and-playback/spec.md` — música, efectos, mezcla, reproducción y licencias.
- `specs/004-interactive-sandbox-and-capture/spec.md` — sandbox, herramientas, física ligera y captura PNG/clips.
- `specs/005-export-branding-and-identity/spec.md` — exportación, branding, marca, dominio y redes.
- `specs/006-bilingual-experience/spec.md` — experiencia bilingüe ES/EN.
- `specs/007-landing-navigation-and-footer/spec.md` — portada, cómo funciona, cabecera, navegación y footer.
- `specs/008-responsive-and-mobile-ui/spec.md` — interfaz responsive, móvil y revisión a 320 px.
- `specs/009-platform-assets-and-deployment/spec.md` — recursos, motor compartido, ruta base y despliegue estático.
- `specs/010-future-advertising/spec.md` — contrato de publicidad futura.

Cada spec incluye su checklist `tasks.md`. La documentación técnica estable está en `.context/design.md`, las decisiones vigentes en `.context/decisions.md`, el estado publicado en `.context/changelog.md`, el puntero de trabajo en `.context/task.md` y las ideas futuras en `.context/todo.md`.
