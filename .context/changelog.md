# Estado publicado

Versión actual de ElfoCam integrada en `main` y publicada como beta:

- Hub de minijuegos a pantalla completa con navegación hash (landing reducida, cuadrícula de juegos, Crea tu vídeo, Elfo Snap y ayuda), cabecera con banderas ES/EN y botón de ayuda, y música flotante persistente entre vistas.
- «Crea tu vídeo»: dos fotos, tres parejas de ejemplo, modos estándar y caos total de 30 s, ajustes de HUD y cámara, música y efectos locales, grabación WebM prioritaria con duración reparada, reproducción, descarga y compartición con `@elfocam.ig`.
- «Elfo Snap»: sandbox sin scroll de página con 20 elfos en 10 poses, 10 props con variantes y bola de nieve, física, gravedad, texto, selección, filtro, fullscreen, límite de 10 efectos, PNG en ambos ratios y vídeo de 3/5/10 s con branding.
- Ayuda a pantalla completa con privacidad local, enlace al repositorio y atribución musical; footer mínimo en Crea tu vídeo.
- 51 sprites, 3 canciones, 12 efectos, 6 JPEG de ejemplo, favicon navideño, interfaz responsive hasta 320 px, privacidad local y 85 pruebas Playwright.

## Integraciones
- **2026-12-20 — FEAT-0011 Minigame hub:** integración en `dev` y `main` del hub de minijuegos, vistas exclusivas a pantalla completa, landing reducida, ayuda y adaptación responsive; 85/85 pruebas Playwright, lint y build verdes.
- **2026-12-21 — FEAT-0015 y FEAT-0016 Elfo Snap:** integración en `dev` de webcam con espejo frontal, micrófono, controles multimedia, popups centrados, topbar móvil compacta, icono de música silenciada, copia generalizada de minijuegos y botón de volver en ayuda móvil; 22/22 pruebas de FEAT-0015, 7/7 de regresión fullscreen, lint y build verdes.
