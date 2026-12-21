# FEAT-0015 — Checklist

Especificación: [spec.md](./spec.md)

- [x] T1 Webcam en topbar, permiso bajo demanda, alternancia de cámaras y fondo vivo en el motor con limpieza de pistas — refs FEAT-0015:REQ-1.1–1.6
- [x] T2 Checkbox de micrófono en el diálogo de vídeo, mezcla de audio en la grabación y fallback sin micrófono — refs FEAT-0015:REQ-2.1–2.3
- [x] T3 Popup de música con check de uso, selector de pista, velocidades 1×/1,5×/2× y coordinación con el reproductor compartido — refs FEAT-0015:REQ-3.1–3.4
- [x] T4 Popup de filtro con check de activación, sliders deshabilitados, pista cromática de tono y conservación de Selección — refs FEAT-0015:REQ-4.1–4.5
- [x] T5 Textos ES/EN, accesibilidad, cierre de popups y responsive sin scroll a 320/390 px — refs FEAT-0015:REQ-5.1–5.2
- [x] T6 Tests Playwright de webcam, micrófono, música, filtro y regresiones con dispositivos falsos de medios — refs FEAT-0015:REQ-1.1–5.2
- [x] T7 Alinear specs afectadas (FEAT-0003, FEAT-0004 y FEAT-0011) y contexto de tarea — refs FEAT-0015:REQ-1.1–5.2
- [x] T8 Centrar los popups de música y filtro en el viewport en escritorio y móvil — refs FEAT-0015:REQ-5.3
- [x] T9 Mantener en una sola fila los controles de la topbar de Elfo Snap en pantalla completa móvil con tamaño compacto — refs FEAT-0015:REQ-5.4
- [x] T10 Mostrar `volume-off` en el botón de música cuando no hay música activa y `music-2` cuando suena — refs FEAT-0015:REQ-3.5

Verificación: `npm run lint` (0 errores, 2 avisos preexistentes), `npm run build` (OK), Playwright `tests/feat0015.spec.ts` (22/22 verdes) y `tests/studio.spec.ts -g fullscreen` (7/7 verdes) — 2026-12-21.
