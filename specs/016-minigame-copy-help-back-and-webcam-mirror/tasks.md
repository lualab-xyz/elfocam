# FEAT-0016 — Checklist

Especificación: [spec.md](./spec.md)

- [x] T1 Copy general de minijuegos en landing, hub y ayuda en español e inglés, con metadatos e `index.html` alineados — refs FEAT-0016:REQ-1.1–1.4
- [x] T2 Botón de volver en la cabecera de ayuda móvil, ocultando el del contenido solo en móvil y conservando escritorio — refs FEAT-0016:REQ-2.1–2.2
- [x] T3 Detección de cámara frontal y espejo horizontal solo del fondo de webcam en Elfo Snap, con limpieza al apagar o cambiar de fondo — refs FEAT-0016:REQ-3.1–3.3
- [x] T4 Tests Playwright de copy, navegación de ayuda móvil/escritorio y espejo de webcam frontal/trasera, actualizando aserciones de metadatos afectadas — refs FEAT-0016:REQ-1.1–3.3
- [x] T5 Alinear specs afectadas y contexto de tarea, y ejecutar lint, build y suite Playwright completa — refs FEAT-0016:REQ-1.1–3.3

Verificación (2026-12-20):
- `npm run lint`: 0 errores, 2 avisos preexistentes.
- `npm run build`: OK.
- `npx playwright test tests/feat0016.spec.ts`: 4/4 verdes.
- Suite completa: 102 pruebas ejecutadas; ejecución con 2 workers 99/102 con 3 crashes aislados de Chromium (`Target crashed`/`Page crashed`) y ejecución con 1 worker 100/102 con 2 fallos transitorios de timing; las 5 pruebas afectadas se reejecutaron en aislamiento y pasaron. No se modificó ninguna prueba para ocultar fallos.
