# FEAT-0017 — Checklist

Especificación: [spec.md](./spec.md)

- [x] T1 Hub, ruta `#/musical`, vista de juego y textos ES/EN — refs FEAT-0017:REQ-1.1–1.5, REQ-6.4
- [x] T2 Motor de piano de 41 teclas, canciones locales y síntesis Web Audio — refs FEAT-0017:REQ-3.1–3.4, REQ-4.1–4.3
- [x] T3 Modos Práctica, Desafío y Libre con pistas, errores y progreso — refs FEAT-0017:REQ-5.1–5.6
- [x] T4 Diseño navideño, elfo, orientación apaisada y responsive sin scroll — refs FEAT-0017:REQ-2.1–2.3, REQ-6.1–6.3
- [x] T5 Tests Playwright de hub, ruta, teclado, modos, orientación y responsive — refs FEAT-0017:REQ-1.1–6.4
- [x] T6 Alinear FEAT-0011 y contexto de tarea — refs FEAT-0017:REQ-1.5
- [x] T7 Agrupar fragmentos por fraseo musical, ajustar progreso y tests — refs FEAT-0017:REQ-5.2

Verificación (2026-12-22, tras T7): `npm run lint` (0 errores), `npm run build` (OK), `tests/feat0017.spec.ts --workers=1` (16/16).
Verificación previa (2026-12-21): `npm run lint` (0 errores; avisos preexistentes/patrón en MusicPlayer, MusicalGame y rendering.spec), `npm run build` (OK, 2254 módulos), `tests/feat0017.spec.ts --workers=1` (15/15). Tests existentes afectados: 8/8 (`feat0016.spec.ts`, `i18n.spec.ts`, selección de `studio.spec.ts`).
