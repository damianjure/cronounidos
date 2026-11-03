# Modo en vivo v2 y puntualidad — 22/10/2026

## Estado

| Dónde | Estado |
|---|---|
| Código | En `main` desde el 22/10/2026 (PR #2, `243087c`). |
| Base de datos | 4 migraciones aplicadas al Supabase compartido `ivmhgizuofxdvvvzdxnl` (también lo usa Production). |
| Preview | [Alias estable de la rama](https://crono-unidos-git-codex-live-mode-v2-damianjure-5692s-projects.vercel.app/inicio), protegido por Vercel. |
| Production | En `unidos.digital/crono` desde el 22/10/2026 (`dpl_BfZP6uPsaKUaNkmS9BiG5pnfMZ6N`). |
| Pruebas en celular y escritorio con sesión | A cargo del propietario. |

Especificación y bitácora: `odd/tasks/live-mode-v2.md` (retirado del árbol; ver [DECISIONS](DECISIONS.md#limpieza-del-árbol--03112026)). Wireframes aprobados: canvas «Modo en vivo — antes y después» (fila «Propuesta final»).

## Qué cambia

### Consola en vivo
- **Ahora** (azul claro) y **Sigue** (lila claro): cada tarjeta lleva su etiqueta escrita; el color nunca es la única señal. El ámbar queda reservado para alertas de cobertura.
- **Prepararse:** en los últimos 2 minutos de la actividad en curso, «Sigue» cambia a «Prepararse» con borde más marcado y cuenta regresiva.
- **Pasado de tiempo:** si la actividad excede su duración, «Ahora» pasa a rojo con «+N min» y «Sigue» muestra «demorado N min».
- **Antes de iniciar:** no hay «Ahora»; «Sigue» es la primera actividad. Solo en ese momento aparece «Antes de empezar: N no disponible · N sin responder · Ver».
- **Última actividad:** en lugar de «Sigue», «Después: cierre de la reunión».
- **Barra fija** con «Finalizar y avanzar» y el menú «⋯» (finalizar sin avanzar, sincronizar, cerrar reunión).
- **Planificado vs. real:** finalizadas plegadas; la actual y la siguiente resaltadas con su etiqueta.

### Tarjeta «Sigue»
- **Personas:** hasta 3, con nombre y rol; con más, un resumen por equipos («Música (8) · Voces (2) · Sonido (1)») y «Ver los N». Durante la reunión no se muestran estados de confirmación.
- **Indicación para en vivo:** texto corto (máx. 140) que se carga en el editor, por actividad. No son las notas privadas del bloque.
- **Archivos** vinculados a la actividad, que abren en otra pestaña.

### Vista escenario
Ahora y Sigue/Prepararse en letra grande, con los nombres o equipos de quienes siguen. **Nunca** muestra notas, indicaciones, archivos ni confirmaciones: es una pantalla que ve todo el mundo.

### Mensajes en vivo
Desde la consola, «Enviar mensaje»:
- **Escenario:** se ve arriba de todo en la vista escenario, uno a la vez, hasta quitarlo o reemplazarlo.
- **Todos los equipos** o **un equipo:** llega como aviso (campana y Avisos) y como cartel sobre cualquier pantalla a las personas asignadas en esa reunión que tengan la app abierta.
- Mensajes rápidos («Estirar 2 min», «Ir cerrando», «Cortar ya», «Subir al escenario») o texto libre de hasta 80 caracteres.

### Puntualidad (Reportes)
En Administración › Reportes, sección «Puntualidad»: por cada reunión cerrada desde el modo en vivo, cuántas actividades salieron a tiempo, cuánto se demoró el inicio y la duración total contra lo previsto. Al desplegar, cada actividad con inicio y duración previstos y reales, y las diferencias en minutos. Una actividad está «a tiempo» si duró hasta 1 minuto más de lo previsto.

## Quién ve qué

| Dato | Quién lo ve |
|---|---|
| Ahora/Sigue, tiempos, mensaje de escenario | Quien puede abrir el modo en vivo (`read_agenda`, `plan` u `operate_live`) |
| Nombres de quienes intervienen | La propia persona, o quien tenga `read_people` sobre ese equipo; el resto ve solo el rol |
| Archivos de la actividad | Quien tenga `read_content` (misma regla que la tabla de recursos) |
| Indicación para en vivo | Operación en vivo y planificación |
| Aviso «Antes de empezar» | Operación en vivo y planificación, solo antes de iniciar |
| Enviar o quitar mensajes | Solo `operate_live` |
| Mensajes a equipos | Cuentas aprobadas vinculadas a personas asignadas (sin rechazos ni reemplazos), nunca quien envía |
| Puntualidad | Solo `administer` |

## Datos y migraciones

| Migración | Contenido |
|---|---|
| `20261023090000_live_snapshot_details` | Columna `meeting_blocks.live_note` (1–140); editor guarda y devuelve `liveNote`; `get_live_snapshot` con personas, archivos, indicación y aviso previo |
| `20261023100000_live_message_kind` | Tipo de aviso `live_message` |
| `20261023100100_live_messages` | Tabla `live_messages` con RLS; `send_live_message`, `clear_live_message`; `meeting_live_state.message_version`; avisos agregados a Realtime |
| `20261023110000_timing_report` | `timing_report` para Puntualidad |

Todas las funciones nuevas son `SECURITY DEFINER` con `search_path` vacío, chequean permiso del que llama y no son ejecutables por `anon`. En la base compartida se aplicaron con verificación md5 del archivo y de cada función contra una base nueva armada desde los mismos archivos.

**Convivencia con Production:** la UI de Production no muestra los campos nuevos y su editor guarda sin `liveNote` (queda vacío). Los mensajes no se generan si nadie los envía.

## Cómo probarlo

Requisito: una reunión **publicada** con personas asignadas que tengan cuenta aprobada y vinculada al directorio. Las tres reuniones DEMO actuales son borradores.

1. **Editor:** en una actividad, completar «Indicación para en vivo» y publicar.
2. **Antes de iniciar:** abrir «Modo en vivo»; ver la primera actividad como «Sigue» y el aviso de confirmaciones si hay pendientes.
3. **Iniciar:** ver «Ahora» en azul y «Sigue» en lila con personas, indicación y archivos.
4. **Prepararse / pasado de tiempo:** usar una actividad corta y dejar correr el reloj.
5. **Mensajes:** «Enviar mensaje» → Escenario (abrir «Vista escenario» para verlo) y → un equipo (con otra cuenta asignada en ese equipo y la app abierta, debe aparecer el cartel).
6. **Puntualidad:** cerrar la reunión desde «⋯ › Cerrar reunión» y revisar Administración › Reportes.

## Verificación

- Unitarias + SQL: **561** pruebas / **74** archivos; lint (1 advertencia previa) y tipos.
- E2E: autenticada **59** aprobadas / 1 omitida; base **87** / 15 no aplicables; `/crono` **8/8**. La base también pasa con un build **sin** Supabase configurado, como en la CI.
- Verificador independiente: un bloqueante (archivos visibles con solo `read_agenda`), corregido y confirmado; dos advertencias aplicadas.
- No cubierto por E2E: el cartel del destinatario sobre otras pantallas (no hay una cuenta asignada en los datos E2E); cubierto por la prueba SQL de destinatarios y la unitaria del cartel.

## Límites conocidos

- Sin notificaciones push: con la app cerrada el teléfono no avisa. En iPhone requeriría además instalar la PWA.
- Un solo mensaje de escenario a la vez.
- Puntualidad solo cuenta reuniones cerradas desde el modo en vivo; un tablero que junte varias reuniones queda para más adelante.
- Horas de Reportes en zona `America/Argentina/Buenos_Aires`, como el resto de la app.

## Paso 6 — Partes, control nominado y «Ahora» público (28/10/2026, sin fusionar ni aplicar)

- **Siguiente parte:** en un bloque con partes, el botón principal pasa a «Siguiente parte» y avanza dentro del bloque; con la última parte en curso vuelve a «Finalizar y avanzar» (pasa al próximo bloque). «Finalizar actividad sin avanzar» cierra el bloque y sus partes. Cada avance es un comando versionado con `requestId`, como los demás.
- **Vistas por área:** «Ahora» arriba y «Sigue» grande debajo con su nota visible para quien no opera; en celular el «Planificado vs. real» queda plegado; en escritorio (≥1024 px) Ahora y Sigue van en dos columnas. La vista escenario sigue disponible para cualquier lector de la reunión (también el pastor, en su celular).
- **Control:** quien tiene el control puede cederlo a una cuenta Producción o Admin desde el selector «Ceder a»; «Soltar el control» deja el control sin titular, como antes.
- **Público:** `/` y `/reuniones/[id]` marcan «Ahora» sobre el bloque público en curso.
- Calendario y vista publicada no se convierten en consola (A65): hay un test que lo vigila.
