# Construir lo decidido el 23/12/2026

Objetivo: construir las decisiones de `docs/DECISIONS.md › Decisiones pendientes, tandas 1 a 6`. Rama: `claude/decisiones-pendientes-7079bf` (sale de `origin/main` 2c08d4a). Entrega: commits locales, sin push ni PR (subsesión). Pruebas: Vitest enfocado, `npx eslint`, `tsc`; E2E local por `vigia-run.py`.

## Specs

- **S1 · Alta en un solo paso.** Sin invitación, guardar los datos pide acceso y el botón lo dice. Con invitación, igual que hoy. Suspendida o ya pendiente no vuelve a pedir.
- **S2 · Choques.** El puesto de una persona y una actividad suya de la misma reunión no son choque. Siguen avisando dos reuniones a la vez y dos actividades al mismo tiempo.
- **S3 · Un solo número de confirmados:** puestos obligatorios confirmados, igual en todas las pantallas.
- **S4 · «Escribinos por WhatsApp»** en «Más». Falta el número: sin número configurado no se muestra.
- **S5 · Inicio en vivo** no dice «Sin empezar» ni «Completar equipos pendientes».
- **S6 · Todo Responsable figura en la lista de su equipo**, incluido Programa. No cambia permisos.
- **S7 · «¿Vos también vas a servir?»** al empezar a armar el equipo. Boceto antes de construir.
- **S8 · «Equipo» va en «Personas»** en el menú.
- **S9 · «Te falta»** de Mi servicio lleva el borde de atención; «Ahora» no.
- **S10 · Calendario:** entrada a «Reunión de equipo» para el Responsable; en Inicio no.
- **S11 · Ficha de actividad:** sin lista para elegir personas si el equipo tiene puestos; lo ya cargado sigue como «De antes» y se puede quitar; quién conduce no cambia.
- **S12 · Hoja de la canción** abierta con lo escrito y el error si falla el guardado de letra o cifrado.
- **S13 · Historial:** eliminación de canción con quién, cuándo y título, sin copiar contenido.
- **S14 · Reportes:** la carga por persona cuenta reuniones.
- **S15 · Cuatro textos aprobados** (tanda 5).
- **S16 · `supabase/config.toml`:** límites fijos, comentarios al día y sin direcciones `/crono`.

## Tasks

- [x] T1 · S1 · inline · d20ebdb
- [x] T2 · S2 · inline · riesgo: base de datos · 2b1ef08
- [x] T3 · S3 · inline · a212c1f
- [x] T4 · S4, S5 · inline · 1777e74, a212c1f
- [x] T5 · S6 · inline · riesgo: datos existentes (item 1) · 06a8b66, 7114d55, bb31d8e, 512e8b9, y `20270218125300`
- [x] T6 · S8, S9, S10, S15 · inline · a212c1f, ce0a313
- [x] T7 · S11 · inline · d9b519c
- [x] T8 · S12, S13 · inline · d9b519c, c44a6d6
- [x] T9 · S14, S16 · inline · b935aca, 7536a2a
- [x] T10 · S7 · inline · riesgo: permisos (item 2) · boceto aprobado el 24/12/2026 · `20270218125400`

## Log

- **L1 (24/12/2026)**, propietario: «Arrancá con lo de antes de los testers además comitiá de todo responsable y todo lo que figura después después también una razón».
- **24/12/2026 · Revisión independiente de las migraciones**: figurar en la lista ampliaba permisos (datos privados, ausencias y acceso al equipo después de quitar el rol). Corregido con la marca `by_lead_role` (`20270218124850`, antes de `20270218124900`).
- **24/12/2026 · Segundo repaso**: bajar de Responsable, cambiar la persona vinculada y mover la fila marcada quedaron cerrados (`20270218125200`, `20270218125300`). Queda para decidir: por figurar en la lista, quien asigna ve las fechas en que el Responsable no puede y puede justificar asignarlo igual.
- **24/12/2026 · Prueba en la app**: el aviso «¿Cerrar sin guardar?» no volvía después de un cifrado rechazado; corregido en `keep-form.tsx`.
- **24/12/2026**, propietario, sobre el boceto de S7: «Aprobado». Construido y visto en la app a 360 px, claro y oscuro. La revisión encontró que un «no puedo» posterior no anulaba el «Sí» y que no valía para una fecha en borrador: corregido, con prueba.
- **24/12/2026**, propietario, sobre editar tres migraciones locales ya commiteadas: «Corregilas». `20270218124850`, `20270218125000` y `20270218125200` ahora se pueden aplicar dos veces; no cambia lo que hacen.
