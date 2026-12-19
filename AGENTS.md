# AGENTS.md

Guía operativa para agentes y colaboradores del proyecto.

## Objetivo
ElfoCam se desarrolla bajo un modelo guiado por especificaciones: la especificación es la fuente de verdad del comportamiento, el código la implementa y el progreso es siempre visible sin documentación adicional.

## Sobre CodePods
El agente puede ejecutarse dentro de **CodePods**, un gestor de agentes en contenedores Docker aislados. Si el servidor MCP de CodePods está disponible, puede usarse para abrir y cerrar servicios y comunicarse con la plataforma. Si no está disponible, el trabajo continúa con normalidad sobre el repositorio.

## Mapa documental
Cada tipo de información tiene un único hogar. No se copia contenido entre documentos; se referencia.

- `specs/<NNN>-<feature>/spec.md` — especificación vigente de un área: intención, alcance y comportamiento como requisitos numerados y verificables (REQ). Fuente de verdad.
- `specs/<NNN>-<feature>/tasks.md` — checklist de verificación del área. Las casillas sin marcar indican el frente de trabajo activo.
- `specs/_shared/` — especificaciones transversales futuras (contratos de error, convenciones).
- `.context/task.md` — puntero de trabajo: qué spec está activa, qué tarea está en curso y notas breves. No contiene detalle de trabajo; apunta a las specs.
- `.context/todo.md` — trabajo candidato sin spec (ideas, descubrimientos y deuda conocida). Nada de aquí se implementa hasta convertirse en spec y tarea.
- `.context/design.md` — resumen técnico estable de la solución.
- `.context/decisions.md` — decisiones vigentes del proyecto y su justificación.
- `.context/changelog.md` — estado publicado actual.

## Convenciones de especificación
- Cada área tiene un identificador global estable `FEAT-XXXX`, asignado al crearse y nunca reutilizado.
- Los requisitos se numeran `FEAT-XXXX:REQ-x.y` y se escriben de forma verificable: disparador + comportamiento esperado (CUANDO/ENTONCES, SI/ENTONCES, EL sistema DEBE...).
- Un requisito implementado no se reescribe en silencio. Un cambio de comportamiento posterior se documenta como requisito nuevo y el anterior queda marcado como obsoleto con puntero a su reemplazo. La numeración solo se libera si el requisito nunca se implementó.
- Cada spec enumera explícitamente lo que el área NO hace (fuera de alcance).
- Las tareas citan los REQ que satisfacen: `T2  implementar X  refs FEAT-0001:REQ-1.1, REQ-1.2`.
- Los tests nombran los REQ que verifican: `test_FEAT0001_REQ11_<qué>`.

## Reglas duras
1. No hay cambio de código sin (a) un REQ vigente y no obsoleto que lo motive y (b) una tarea sin marcar en el `tasks.md` del área que lo cubra. Excepción: cambios puramente mecánicos (formato, erratas, renombrados sin efecto de comportamiento ni contrato), que se listan en el informe final.
2. Los cambios de spec requieren confirmación explícita del usuario. Se propone el texto nuevo o el diff en la conversación, se discute y se espera aprobación. Nada bajo `specs/` se modifica antes de esa aprobación.
3. No se inventan ni asumen requisitos. Ante ambigüedad, hueco o contradicción: detenerse y preguntar, ofreciendo opciones concretas.
4. No se marca una tarea como terminada sin la orden de verificación (tests / lint / build) en verde en la sesión actual, indicando orden y resultado como evidencia.
5. No se debilitan, omiten ni eliminan tests para hacer pasar la verificación. Un test solo se modifica cuando la spec cambió y lo justifica.
6. Se informa, no se corrige en silencio. Las desviaciones, REQ incumplidos o deuda encontrada en código existente se registran en `todo.md` o se proponen como REQ/tarea nueva para debate del usuario.
7. Los cambios relevantes (stack, arquitectura, decisiones transversales) requieren confirmación explícita antes de tocar `design.md`, `decisions.md` o cualquier spec.

## Ramas y ejecución de tareas
- No se trabaja directamente sobre `main` ni `dev`.
- Todo trabajo ocurre en ramas `feature/<nombre-tarea>`.
- Una tarea nueva e independiente usa una rama `feature/...` nueva y una entrada nueva en `task.md` (y una spec nueva si se confirma). Si la misma tarea crece de alcance, se mantiene la rama y se actualizan el puntero y `tasks.md`.
- El trabajo descubierto a mitad de tarea que no forma parte de ella se registra como candidato en `todo.md`; no se actúa sobre él sin el usuario.
- Antes de fusionar una feature a `dev`, se confirma explícitamente con el usuario que la feature está terminada.
- Se realizan commits y push de checkpoint con frecuencia durante el desarrollo, incluso con trabajo sin terminar, para sincronizar el progreso y poder recuperar el estado.

## README y documentos extra
- `README.md` vive en la raíz del repositorio; breve y con propósito; sin historial de versiones ni crecimiento ilimitado.
- Otros documentos (despliegue, integraciones...) van en `docs/`, pero se pregunta siempre al usuario antes de crear documentos fuera del mapa obligatorio.

## Flujo obligatorio por interacción
1. Leer `.context/task.md`; abrir la spec activa y su `tasks.md`.
2. Si no hay tarea activa: leer `todo.md` y esperar a que el usuario elija. No autoasignarse trabajo.
3. Ejecutar únicamente los cambios de la tarea actual (código, tests y documentos de flujo).
4. Ejecutar la verificación (tests / lint / build). Si está en verde, marcar la tarea en `tasks.md`.
5. Actualizar `.context/task.md` (paso actual y notas breves). Mover contexto estable a `design.md`, `decisions.md` o `changelog.md` cuando corresponda.
6. Cerrar con un informe: tareas tocadas, REQ implicados, evidencia de verificación, desviaciones detectadas (regla 6) y preguntas abiertas.

## Comandos de verificación
- `npm run lint`
- `npm run build`
- `npm run test:e2e -- --workers=1`

Las pruebas Playwright usan la base `/api/proxy/ElfoCam/elfocam/` y `CHROMIUM_EXECUTABLE_PATH` para seleccionar un Chromium local. El detalle de arquitectura, configuración y deuda conocida está en `.context/design.md` y `.context/todo.md`.
