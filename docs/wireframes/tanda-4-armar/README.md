# Armar la reunión · tanda 4: reunión habitual y «Copiar la anterior»

**Aprobada por el propietario el 12/12/2026** (boceto y textos). Sin construir. Boceto: [index.html](index.html). Etapa 2 de [PLAN-ARMAR-REUNION.md](../../PLAN-ARMAR-REUNION.md); aplica «Crear una reunión en 3 preguntas» (25/11/2026).

## Cómo queda

- «Nueva reunión» hace una pregunta por pantalla: ¿desde dónde?, ¿cuándo?, ¿qué equipos?
- Desde una habitual son 3 toques (la habitual, «Siguiente», «Crear borrador»); copiando, también 3. Sin contar publicar. Estimado, sin medir.
- «Copiar la anterior» muestra la última de cada reunión (por reunión habitual; si no tiene, por título), sin canceladas ni reuniones de equipo. No pregunta equipos: trae los de la original.
- Fecha propuesta: habitual, su próximo día; copia, una semana después de la original (si ya pasó, el próximo mismo día de la semana). Llegando desde el calendario, manda el día tocado.
- Copiar usa los mismos campos y textos que «Duplicar» (tanda 3).
- La habitual se carga en Ajustes de reuniones; los campos nuevos son opcionales. Sin título, usa el nombre.
- «Personas» muestra primero los equipos elegidos. Sin equipos elegidos, queda como hoy.
- Los avisos de hoy siguen igual: otra reunión a esa hora, fecha pasada, habitual ya creada ese día, plazos vencidos de la plantilla y borrador de Alabanza.

## Textos

| Dónde | Hoy | Propuesto |
|---|---|---|
| Arriba de cada paso | (nada) | Paso {n} de {total} |
| Paso 1, pregunta | 1 · ¿Desde dónde? | ¿Desde dónde arrancás? |
| Tarjeta 1 | — | Copiar la anterior · Actividades, puestos y personas |
| Tarjeta 2 | Reunión habitual / Sin reunión habitual | Reunión habitual · Título, equipos y plantilla |
| Tarjeta 3 | Plantilla / Sin plantilla | Plantilla · Actividades y puestos |
| Tarjeta 4 | — | En blanco · Sin nada cargado |
| Sin habituales | No hay reuniones habituales cargadas. | Igual, con el mismo botón |
| Paso 2, pregunta | 2 · ¿Cuándo? | ¿Cuándo? |
| Paso 2, volver | — | ‹ Atrás (no borra lo elegido) |
| Paso 2, botón | — | Siguiente |
| Repetir | Repetir cada semana hasta (opcional), a la vista | Pliegue «Repetir cada semana» |
| Paso 3, pregunta | 3 · ¿Qué equipos participan? | ¿Qué equipos participan? |
| Paso 3, pliegue | — | Más opciones (Tipo, Plantilla, Nombre de la serie) |
| Paso 3, botón | Crear borrador | Igual |
| Copiar, subtítulo | — | Copia de {título} · {día} |
| Copiar, pliegue y explicación | — | Qué se copia · Las personas quedan por confirmar, salvo quien ya dijo que puede ese día. |
| Copiar, botón | — | Copiar |
| Ajustes, campos nuevos | — | Título de la reunión · Tipo · Plantilla · Equipos |
| Personas, grupos | (una sola lista) | Equipos de esta reunión · Otros equipos |
| Cómo funciona, «Reunión habitual» | Trae su horario y sus respuestas. | Trae día, hora, título, equipos, plantilla y respuestas. |

## Revisión de flujo

Hecha leyendo código; sin probar ningún rol.

- **Entradas (no cambian):** Cronograma (2 botones), Inicio (2), Calendario (con fecha), «Primeros pasos» y la vuelta desde Ajustes. «De mi equipo» queda igual.
- **Repetido en la pantalla:** hoy «Plantilla» y «Reunión habitual» son dos listas que se pisan; pasan a ser caminos separados. Dentro del camino de la habitual, la plantilla se cambia en «Más opciones».
- **Repetido en otras pantallas:** «Copiar la anterior» y «Duplicar reunión» son la misma operación: mismos campos, textos y función. «Guardar como plantilla» no cambia.
- **Permisos (no cambian):** crear y copiar piden permiso de edición (`editor_allowed`); cada uno ve las habituales que la base le deja (`can_see_base`) y las edita quien hoy puede (`can_edit_base`). Quien solo responde por un equipo no ve estos caminos.
- **Sin salida:** iglesia sin reuniones ve «En blanco» y el botón a Ajustes; sin plantillas o sin anterior, esa tarjeta no aparece.

## Qué necesita la base

Leído en las migraciones; no ejecutado.

| Cambio | ¿Migración? |
|---|---|
| La habitual guarda título, tipo, plantilla y equipos | **Sí:** columnas nuevas, equipos y `save_meeting_base` |
| Crear desde la habitual con esos datos | No para título, tipo y plantilla (los manda la pantalla); los equipos usan `set_meeting_teams` |
| Copiar conserva los equipos y la reunión habitual | **Sí:** `duplicate_editor_meeting` no copia `meeting_teams` ni `base_id` |
| «Repetir cada semana» con equipos y habitual | **Sí:** `create_meeting_series` |
| Lista de «la anterior» | No |
| «Personas» con los elegidos primero | No: la pantalla lee `meeting_teams` |

Riesgo alto (datos y permisos): migración aditiva, `rls-reviewer`, verificador y OK antes de producción. La plantilla y los equipos de una habitual tienen que ser de la misma organización.

## Decisiones

1. **Decidido 12/12/2026:** «Copiar la anterior» muestra una lista y se elige.
2. **Decidido 12/12/2026:** la habitual se carga en Ajustes de reuniones.
3. **Aprobados el 12/12/2026** el boceto y los textos.

## Queda afuera

Crear varias fechas de una vez y «Guardar como habitual» desde una reunión.

Al construir: registrar en `DESIGN.md` y marcar la etapa 2 en el plan.
