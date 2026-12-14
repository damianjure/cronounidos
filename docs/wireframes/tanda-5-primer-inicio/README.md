# Armar la reunión · tanda 5: primer inicio y plantillas

**Aprobada por el propietario el 13/12/2026** (boceto y textos, con el «Culto dominical» propuesto). Construida el 13/12/2026. Cambio posterior del propietario (13/12/2026): Reuniones sin ninguna reunión muestra solo título, menú y la tarjeta «Armá tu primera reunión» (ver DESIGN.md). El 14/12/2026 se amplió: sale siempre que no haya ninguna próxima, con «Armá la próxima reunión» y «Ver historial» si ya hubo reuniones. Boceto: [index.html](index.html). Etapa 4 de [PLAN-ARMAR-REUNION.md](../../PLAN-ARMAR-REUNION.md).

## Cómo queda

- **Inicio:** mientras no haya ninguna reunión publicada, quien arma reuniones ve «Tu primera reunión» en lugar de «Preparar una reunión», con el próximo domingo, cuatro pasos con su estado y un solo botón (el primer paso que falta y que esa persona puede hacer). «Terminar después» la saca. Lo urgente (vivo, asignación propia, pedidos) sigue ganando.
- **Roles:** varios a la vez, con sugeridos ya marcados.
- **Personas:** «Cargar varias», una por línea, con revisión antes de guardar.
- **Plantillas:** se crean en Ajustes de reuniones. «Culto dominical» es un formulario ya escrito, no un dato sembrado: no existe hasta que alguien toca «Guardar».
- **Cronograma:** si nunca hubo una reunión, el botón principal es «Crear reunión».

## Lo que se encontró

| Cosa | Dónde |
|---|---|
| Toda iglesia nace con 6 equipos base: el paso «Crear los equipos» siempre figura hecho | `supabase/migrations/20261103090700_base_teams_seed.sql`, `20261112100000_sonido_stream.sql` |
| Los roles se cargan de a uno | `src/app/(interno)/personas/page.tsx` («Agregar rol») |
| Las plantillas solo se crean desde el editor | `src/app/(interno)/cronograma/catalogos/page.tsx` |
| «Primeros pasos» de Admin está plegado al final; el de las demás cuentas no tiene pasos de armado | `src/lib/onboarding.ts`, `src/components/inicio/after-folds.tsx` |
| Ya existe «no volver a mostrar» por cuenta | `first_steps_dismissals` |

## Textos

| Dónde | Hoy | Propuesto |
|---|---|---|
| Inicio, título de la tarjeta | Prepará la próxima reunión | Tu primera reunión |
| Paso 1 | Definir los roles de cada equipo | Roles de los equipos · Qué hace cada persona / {n} roles en {m} equipos |
| Paso 1, sin permiso | — | Música y Sonido: los carga Admin o su responsable |
| Paso 2 | Cargar a las personas | Personas · Solo vos por ahora / {n} cargadas |
| Paso 3 | Preparar la primera reunión | Reunión · Actividades y puestos / {n} actividades · {m} puestos |
| Paso 4 | — | Publicar · Recién ahí se avisa |
| Estado de cada paso | — | Falta · ✓ Listo |
| Botón de la tarjeta | Preparar una reunión | Cargar los roles · Cargar personas · Armar la reunión · Publicar · Seguir armando |
| Salida | — | Terminar después |
| Roles, pantalla | Agregar rol | Roles · Otro rol… · Guardar {n} roles |
| Personas, entrada | — | Cargar varias |
| Personas, campo | — | Una por línea: nombre y apellido · Equipo (opcional) · Qué hacen (opcional) |
| Personas, revisión | — | Entran {n} · Falta el apellido · Ya está cargado · No entra · No se envía ninguna invitación. · Cargar {n} personas |
| Ajustes, sin plantillas | Todavía no hay plantillas. | Igual, con «Usar el ejemplo «Culto dominical»» y «+ Plantilla en blanco» |
| Ajustes, formulario | — | Nueva plantilla · Nombre · Actividades: una por línea, con los minutos · {n} min en total · Puestos · Guardar plantilla |
| Cómo funciona, «Plantillas» | Se crean desde el editor, con «Guardar como plantilla». | Se crean acá o desde el editor, con «Guardar como plantilla». |
| Nueva reunión, «Cómo funciona» | Para crear una, guardá una reunión y elegí «Guardar como plantilla» en el editor. | Se crean en Ajustes de reuniones o desde el editor. |
| Cronograma vacío | Todavía no hay reuniones próximas · Creá una o mirá el historial. · Ver historial | Todavía no hay reuniones · Armá la primera. · Crear reunión |

## Revisión de flujo

1. **Quién y para qué:** Admin y Coordinación arman la primera reunión, una vez. Después la tarjeta no vuelve.
2. **Entradas y vueltas:** Inicio → roles, personas, «Nueva reunión» (con el domingo y la hora) o el borrador; todo vuelve a Inicio. Plantillas: Cronograma → Ajustes → Nueva plantilla, y vuelta.
3. **Repetido en la pantalla:** la tarjeta reemplaza a «Preparar una reunión»; «Primeros pasos» deja de repetir los cuatro pasos que la tarjeta muestra (queda «Vincular tu cuenta» e «Invitar»).
4. **Repetido en otras pantallas:** «Cargar varias» y «Roles» usan las mismas altas de Personas y equipos, que sigue siendo la dueña. La plantilla de Ajustes y «Guardar como plantilla» guardan lo mismo.
5. **Sobra:** el paso «Crear los equipos».
6. **Permisos (manda la base):**

| Rol | Tarjeta | Roles | Personas | Plantillas |
|---|---|---|---|---|
| Admin | Sí | Todos los equipos | Sí | Sí |
| Coordinación | Sí | Solo los equipos que puede editar; los otros se nombran | Sí, salvo equipos con responsable (se piden, como hoy) | Sí |
| Responsable de equipo | No | Su equipo, como hoy | Su equipo, como hoy | No |
| Integrante y Pastor | No | No | No | No |

7. **Nombres:** se usa «rol», como en Personas y equipos. Otras pantallas dicen «función» para lo mismo; no se toca en esta tanda.

## Base de datos

**No necesita migración.** Roles y plantillas se insertan con las reglas de acceso de hoy; las personas, con la función de alta actual, una por una (si una falla, se dice cuál). «Terminar después» usa `first_steps_dismissals`. «Publicada o no» se lee de las reuniones. Falta comprobar al construir que Coordinación pueda leer los conteos; si no puede, ese paso no se muestra.

## Cambia DESIGN.md (al construir)

- Cronograma vacío: hoy dice «Crear» no se repite y se ofrece «Ver historial». Pasa a valer solo si hay historial; si nunca hubo reuniones, el único botón es «Crear reunión», lleno.

## Contenido aprobado

- **Culto dominical:** Bienvenida 5 · Alabanza 25 · Anuncios 5 · Ofrenda 5 · Prédica 35 · Oración final 5. Puestos: Voz 2, Guitarra, Teclado, Batería, Consola, Proyección y Cámara 1.
- **Roles sugeridos:** los de arriba, más Bajo.
- El día propuesto es el domingo y la hora 10:00, editables.

## Sin verificar

«Hoy» está dibujado desde el código, no son capturas. No se midió en la app ni se probó por rol: todavía no hay nada construido.
