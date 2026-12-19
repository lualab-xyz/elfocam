# Diseño técnico

## Arquitectura
ElfoCam es una aplicación de una página con React 19, TypeScript y Vite 8. Todo el flujo —selección de imágenes, animación, audio, grabación y descarga— ocurre en el dispositivo del usuario, sin backend ni almacenamiento remoto de fotografías.

`VITE_BASE_PATH` define la base de Vite. Los recursos públicos se resuelven con `import.meta.env.BASE_URL`, de modo que la aplicación funciona en la raíz de un dominio o detrás del proxy de CodePods. En desarrollo, el plugin `accept-stripped-base` restaura el prefijo que CodePods retira al reenviar peticiones HTTP y WebSockets de HMR, sin modificar las URLs públicas ni provocar redirecciones. La ruta de preview (`/api/proxy/ElfoCam/elfocam/`) es independiente del dominio público configurado mediante `VITE_APP_URL` (`https://elfocam.lualab.xyz`).

## Identidad y configuración
- `VITE_APP_URL`: dominio mostrado sin protocolo en el HUD y en el CTA de exportación.
- `VITE_SOCIAL_HANDLE`: `@elfocam.ig`.
- `VITE_INSTAGRAM_URL`: `https://www.instagram.com/elfocam.ig/`.
- `VITE_BASE_PATH`: `/` o ruta completa del proxy, siempre con `/` final.

## Módulos
- `App`: landing bilingüe ES/EN, cabecera con banderas, secciones de cómo funciona, inspiración y comunidad, footer, diálogos, atribución musical, idioma persistente y metadatos de página.
- `VideoStudio`: mantiene el estado independiente de los dos modos superiores y monta `CreateStudio` y `SandboxStudio`.
- `CreateStudio`: flujo de dos fotos, validación JPG/PNG/WebP de hasta 15 MB, tres parejas de ejemplo aleatorias, ajustes, previsualización, grabación, reproducción, descarga y compartición. Reproducir el resultado pausa la música web sin reanudarla automáticamente. El idioma y la música se congelan al iniciar cada grabación.
- `SandboxStudio`: escenario interactivo con carga de fotos, paleta, dados, física, gravedad, música, selección, texto, filtro de color, fullscreen, captura PNG y grabación de vídeo de 3, 5 o 10 segundos con cuenta atrás.
- `i18n`: diccionario tipado ES/EN, preferencia en `localStorage` (`elfocam-language`), meses del HUD, textos accesibles y de error. Marca, URL, hashtag, usuario, títulos musicales, atribución legal y nombre de habitación no se traducen.
- `MusicPlayer`: selección entre tres pistas o `Sin música`, autoplay con recuperación en la primera interacción compatible, reproducción/pausa, loop y velocidad 1× en landing y paso 1, 1,5× en paso 2 y juego, y silencio en el resultado. La reproducción automática se gestiona solo desde React, sin atributo nativo `autoPlay`.
- `PhotoUploader` y `photos`: carga accesible por selector o arrastre, miniaturas, validación y URLs de objeto revocables.
- `choreography`: plan aleatorio reproducible con PRNG, guiones, mini-guiones, transiciones, casting, apertura narrativa, blink único y objetivos de 75 acciones en estándar y 105 en caos total. Los eventos nuevos terminan antes de la foto final, reservada a los últimos 3 segundos.
- `elfoEngine`: composición Canvas 1280 × 720 a 30 fps con tres estados de fotos, elfos, humo, objetos, grano, efectos de cámara, HUD de seguridad, fecha/hora configurable con cambio de día, URL discreta, cierre con `#ElfoCam` y CTA, y branding en el último segundo.
- `audioAssets` y `audio`: manifiesto y mezcla Web Audio de tres canciones locales y doce efectos CC0, con decodificación previa, sincronización con el plan, rampas de ganancia, loop, errores y liberación de recursos.
- `recorder`: grabación en una sola pasada con `canvas.captureStream`, pista de audio y `MediaRecorder`. En WebM aplica `webmDuration` para conservar `TimecodeScale`, `Info` y clusters, y añadir `Duration` buscable.
- `props`: 10 props de paleta, bola de nieve para dado/juego y variantes reales `v2`, `v3`, etc. con resolución de archivos y nombres localizados.
- `sandboxEngine`: física ligera con fricción, colisiones y gravedad; orientación vertical por defecto en móvil; filtro Normal/Colorido con saturación y hue; texto movible y rotatorio; límite de 10 efectos simultáneos; elfos que ríen por delante, ordenados por tamaño y anclados a bordes en captura; closeups; branding con logo y CTA de dos líneas.
- `Artwork`: 51 PNG en `public/sprites/` —4 closeups, 18 elfos y 29 props—, tres parejas de fotos de ejemplo, tres canciones, doce efectos y favicon.

## Salida de vídeo
- **Crea tu vídeo**: 1280 × 720, 30 fps, 30 segundos. La fotografía final ocupa los últimos 3 segundos sin objetos animados. El HUD parte de la fecha y hora configuradas y avanza en directo, incluido el cambio de día. La URL derivada de `VITE_APP_URL` permanece abajo a la izquierda; el último segundo añade `#ElfoCam` y un CTA sin ocultar la foto final. La banda sonora entra a los 5,4 s, con rampa y velocidades planificadas (1× estándar y hasta 2× en caos total). El branding incluye dominio, `@elfocam.ig` y `#ElfoCam`.
- **Crea tu vídeo** prioriza WebM VP9/VP8 con Opus y deja MP4 H.264/AAC como fallback.
- **Sandbox**: PNG de 1280 × 720 en horizontal y 720 × 1280 en vertical, y clips WebM/MP4 de 3, 5 o 10 segundos con branding y pista de audio. El sandbox prioriza MP4 H.264/AAC y usa WebM como fallback.

## Recursos
Los sprites optimizados, escenas de ejemplo, canciones y efectos viven en `public/`. Las hojas originales y el inventario de recorte se conservan en `art/`, con generación reproducible mediante `npm run sprites`. Las canciones son de Kevin MacLeod (incompetech.com) bajo CC BY 4.0 y el footer atribuye la selección activa. Los efectos aportados son CC0 y su licencia se conserva junto a ellos. Las imágenes del usuario se mantienen como URLs de objeto y se revocan al sustituirlas o desmontar el estudio.

## Validación
Playwright ejecuta 68 pruebas en Chromium sobre la suite completa:

- `actions.spec.ts` (4): coreografía y acciones de paleta.
- `choreography.spec.ts` (10): PRNG, densidad, transiciones, props, apertura, blink y colisiones.
- `i18n.spec.ts` (1): diccionario y textos.
- `rendering.spec.ts` (23): plan de vídeo, audio, grabación, metadatos WebM, HUD, fecha/hora, efectos de cámara, sandbox físico, captura, branding y límites.
- `studio.spec.ts` (30): landing, modo creación, música web, autoplay, fotos de ejemplo, responsive, footer, captura y flujos de UI.

Las operaciones asíncronas obsoletas se descartan mediante `AbortController` para evitar que una generación anterior modifique una nueva.

## Deuda técnica conocida
- `tests/studio.spec.ts` incluye la aserción `mobile.heroPadding`, que espera valores fijos frente a `clamp()` del CSS.
- `VideoStudio` mantiene montado `SandboxStudio` oculto; su bucle RAF sigue dibujando y puede añadir un `REC` extra en pruebas que interceptan `fillText` globalmente.
- El WebM exportado por el sandbox no aplica el parche de duración de `webmDuration`; los clips cortos funcionan en los navegadores soportados.
