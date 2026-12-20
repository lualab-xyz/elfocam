# Trabajo futuro

- Confirmar datos de contacto publicitario y posibles ampliaciones de perfiles sociales (la identidad pública vigente es `@elfocam.ig` y `https://elfocam.lualab.xyz`).
- Añadir más paquetes de elfos, trastadas y bandas sonoras originales.
- Revisar y mejorar el layout responsive de escritorio y móvil sin rediseñar el flujo actual.
- La publicidad permanece desactivada hasta disponer de tráfico y validar el producto; cualquier activación futura se concretará en una spec aparte.
- Valorar conversión MP4 local mediante WebCodecs/WASM para navegadores sin soporte de grabación MP4.
- Añadir analítica respetuosa con la privacidad solo después de definir consentimiento y proveedor.
- Preparar cuentas, moderación y dinámica de la campaña de vídeos etiquetados.
- Ampliar la validación de grabación a Safari/WebKit y Firefox, especialmente audio y MP4.

## Deuda técnica conocida
- `mobile.heroPadding` en `tests/studio.spec.ts` espera valores fijos mientras el CSS usa `clamp()`.
- El `SandboxStudio` oculto mantiene su bucle RAF y puede interferir en pruebas que interceptan `fillText` globalmente.
- El WebM exportado por el sandbox no aplica el parche de duración de `webmDuration`.
- `standardSummaryDesc` y `totalSummaryDesc` en `src/i18n.ts` mencionan «alrededor de 22/45 acciones» mientras los modos generan 75/105 acciones.
- `sandboxExportUrl` en `src/i18n.ts` está fijado a `elfocam.lualab.xyz` en lugar de derivarse de `VITE_APP_URL`.

- Conflicto de specs detectado al validar FEAT-0011: FEAT-0001:REQ-2.1 exige dos pestañas con estado independiente y FEAT-0011:REQ-1.1 usa vistas exclusivas que desmontan componentes. Decidir si se deprecia REQ-2.1 o se conserva estado entre vistas.
- Inestabilidad ocasional de la suite Playwright completa: crashes aislados de Chromium (`Target crashed`/`Page crashed`) y una condición de carrera en `tests/studio.spec.ts` al leer `.hub-card` justo después de pulsar «Jugar»; las reejecuciones aisladas pasan. Endurecer la espera de render del hub y revisar recursos del entorno de pruebas.
