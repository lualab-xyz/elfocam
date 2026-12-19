# FEAT-0010 — Publicidad futura

**Checklist:** [tasks.md](./tasks.md)

## Propósito

La aplicación reserva el contrato para incorporar publicidad en el futuro sin alterar la experiencia actual. Esta especificación documenta la ausencia de anuncios activos y las condiciones que debe cumplir cualquier activación posterior.

## Requisitos

### 1. Estado actual

- **FEAT-0010:REQ-1.1** — La versión pública no debe mostrar bloque publicitario, enlaces `Anúnciate`, diálogo de publicidad ni textos o estilos asociados.

### 2. Activación futura

- **FEAT-0010:REQ-2.1** — Cualquier activación futura requiere aprobación explícita del usuario y configuración específica. Los espacios propios irían etiquetados como publicidad, sin red externa ni seguimiento por defecto, sin bloquear privacidad ni funciones principales, y con consentimiento previo si se incorpora analítica. No se abren tareas de desarrollo hasta que se apruebe.

## Fuera de alcance

- No muestra anuncios ni integra redes publicitarias en el estado actual.
- No define formatos, tamaños ni ubicaciones concretas de anuncios futuros.
- No incluye seguimiento publicitario ni cesión de datos de usuario.
