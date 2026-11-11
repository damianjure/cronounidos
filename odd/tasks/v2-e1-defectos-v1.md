# V2 etapa 1 — defectos de V1
Objetivo: corregir los defectos de V1 ya reproducidos (plan `docs/V2-PLAN-ETAPA-1.md`, Anexo B). Rama `fix/v2-e1-defectos-v1`. Entrega: un commit por tarea, sin push ni PR. Runner: vitest (`npm run verify`).

## Specs
- S1 Mi área abre la reunión pedida por enlace aunque no esté entre las seis primeras; si no existe o no hay permiso, lo dice y no muestra otra.
- S2 Si falla la lectura de reuniones, Mi área muestra un error con «Reintentar»; «No hay próximas reuniones para preparar» solo si la lectura funcionó.
- S3 El servidor rechaza publicar mientras haya una revisión pendiente desactualizada (`stale`); sin revisión pendiente, o tras reenviar, publicar sigue igual.
- S4 Ante error de red al guardar/publicar se consulta el estado real antes de reintentar; mensaje en español, sin culpar a otra persona si la versión guardada es la propia.
- S5 «Repetir cada semana» respeta «Empezar vacías» y copia las tareas de la plantilla, igual que una creación individual.
- S6 Tras cerrar sesión y entrar con otra cuenta, el lector offline abre para la cuenta nueva y no muestra nada de la anterior.
- S7 Sin red, «Tomar el control» y su confirmación quedan deshabilitados con explicación visible.
- S8 Un filtro Mío / Mi equipo sin resultados muestra un solo mensaje, el del filtro.
- S9 Hallazgos de accesibilidad: validar a mano, corregir lo confirmado, anotar lo descartado. Colores solo en `src/app/tokens.css`.

## Tasks (orden: T1, T7, T6, T8, T4, T3, T5, T2)
- T1 S1,S2 inline — hecho (commit T1)
- T7 S8 inline — pendiente
- T6 S7 inline — pendiente
- T8 S9 inline — pendiente
- T4 S5 migración nueva — pendiente
- T3 S4 inline — pendiente
- T5 S6 inline — pendiente
- T2 S3 migración nueva, commit propio, rls-reviewer — pendiente

## Log
L1 (2026-11-11, propietario vía sesión): «Corregí los defectos de V1 de Crono Unidos (etapa 1 del plan de la versión 2) ... Anexo B (sección 9): requisitos S1 a S9 y tareas T1 a T8, en el orden sugerido (T1, T7, T6, T8, T4, T3, T5, T2) ... no hagas push ni abras pull request.»
