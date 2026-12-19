# Decisiones vigentes

## Producto y privacidad
- **Stack:** React + TypeScript + Vite, sin backend.
- **Privacidad:** las fotos se procesan exclusivamente en el navegador y se mantienen como URLs de objeto revocables; no se envían ni almacenan.
- **Dos modos:** «Crea tu vídeo» y «Juega y crea capturas», con estado independiente y conmutables desde la cabecera de la aplicación.
- **Creación:** dos fotos exactas (inicial ordenada y final desordenada), JPG/PNG/WebP hasta 15 MB, sin foto intermedia. Los modos automáticos son «Travesura estándar» y «Caos total», ambos de 30 segundos, 1280 × 720 y 30 fps.
- **Inspiración:** tres parejas de fotos reales de ejemplo; el botón de muestras elige una al azar. El hero muestra la escena SVG del salón.
- **Marca:** ElfoCam, dominio público `https://elfocam.lualab.xyz`, usuario `@elfocam.ig`, perfil `https://www.instagram.com/elfocam.ig/` y hashtag `#ElfoCam`.
- **Atribución:** «Aplicación creada con IA por Bruno Grillo. Un experimento de Lualab.xyz.» en español y su equivalente en inglés, con enlaces externos accesibles, además de privacidad, copyright y atribución musical.
- **Publicidad:** sin UI ni estilos publicitarios en la versión actual. Cualquier activación futura requiere aprobación explícita, configuración propia y consentimiento si añade analítica.

## Vídeo y audio
- **Coreografía:** PRNG reproducible; 75 acciones en estándar y 105 en caos total; guiones `assault`, `workshop` y `paper`; transiciones `roll`, `car`, `closeup` y `powder`; mini-guiones de aparición; apertura narrativa con regalo y taza cerrados; blink único; foto final reservada a los últimos 3 segundos; colisiones y empujes ligeros; props distribuidos por grid y estáticos tras entrar.
- **HUD y cierre:** fecha local de hoy y hora `23:59:05` configurables, con cambio de día; nombre de habitación hasta 40 caracteres; URL discreta abajo a la izquierda; cierre del último segundo con `#ElfoCam` y CTA; idioma congelado al grabar; efectos de blanco y negro, pixelado y errores de cámara.
- **Música:** tres canciones locales de Kevin MacLeod (incompetech.com) bajo CC BY 4.0, atribución visible en el footer, `Sin música` disponible en la creación. La web intenta autoplay y se recupera ante bloqueo; suena a 1× en inicio, 1,5× en juego/paso 2, se pausa al generar/reproducir vídeo sin reanudación automática y se silencia en el paso de resultado. La pista y velocidad alimentan la exportación.
- **Música del vídeo:** entrada a 5,4 s con rampa, velocidad 1× en estándar y progresión hasta 1,5×/2× según el plan; `Sin música` silencia la banda sonora.
- **Efectos:** doce recursos locales CC0 (risitas, pop, cristal y movimiento) más campanillas sintetizadas complementarias; sincronizados con el plan; límite de 10 efectos simultáneos en el sandbox.
- **Formatos:** «Crea tu vídeo» prioriza WebM VP9/VP8 con Opus y usa MP4 H.264/AAC como fallback; el sandbox prioriza MP4 H.264/AAC y usa WebM como fallback. El WebM del creador repara su duración mediante parche EBML.

## Sandbox y exportación
- **Paleta:** 10 elfos, 10 elfos femeninos en 10 poses cada uno, 10 props de paleta con variantes reales, bola de nieve para dado/juego, dado con 11 props, borrador, texto, selección, gravedad, música, marco de cámara, filtro de color y cámara PNG/vídeo.
- **Escenario:** marco de captura replicado del de grabación; orientación vertical por defecto en móvil; física con fricción, colisiones y gravedad; texto movible y rotatorio; loops de aparición con delay; risitas siempre por delante, ordenadas por tamaño, con volteo horizontal, sonido en bucle y anclaje a bordes durante la pausa/captura; closeups por delante y mayores al final.
- **Captura:** congela sin limpiar actores; mantiene poses y las convierte en elfos activos al salir; exporta PNG 1280 × 720 o 720 × 1280 y vídeo de 3, 5 o 10 segundos con cuenta atrás; ambos incluyen branding con logo alineado, CTA de dos líneas, `#ElfoCam` y dominio.
- **Nombres reales:** Guirnalda de luces navideñas, Calcetín navideño, Gorro de Papá Noel, Galleta de jengibre, Bola de Navidad, Rollo de papel de regalo, Cascabel dorado, Zapatilla navideña, Piña navideña, Caja de regalo y Bola de nieve. Los textos del HUD del juego no usan numeración genérica.
- **Filtro y selección:** filtro Normal/Colorido con saturación/hue persistente al cerrar el popup; la herramienta Selección permite mover actores aun con la escena en movimiento.
- **UI:** tipografía compacta, banderas ES/EN en cabecera sin selector desplegable, formulario de creación reducido, footer con dock musical y sin overflow a 320 px.
