# Ruta de revisión completa por roles — 2026-11-27

Objetivo: recorrer toda la aplicación **como la usaría cada persona real**, probando (1) el ingreso de datos de cada rol, (2) qué ve cada rol, (3) que los avisos/mensajes lleguen a quien corresponde **y solo a quien corresponde**, (4) qué pantallas se sienten confusas o duplicadas. Al final queda una lista de hallazgos para decidir simplificaciones.

Ambiente: `http://127.0.0.1:3000` (local). Contraseñas de todos: `CronoLocal-2026`.

| Usuario | Rol | Qué representa |
|---|---|---|
| `integrante-musica@crono-local.test` | Integrante (Ana, Música colaboradora) | Persona común del equipo |
| `responsable-musica@crono-local.test` | Responsable (Bruno, Música responsable) | Responsable de equipo, carga Alabanza |
| `coordinador@crono-local.test` | Coordinación (Camila, Programa responsable) | Arma el programa, tareas, en vivo |
| `pastor@crono-local.test` | Pastor (David, integrante) | Rol pastor, sin responsabilidades de equipo |
| `admin@crono-local.test` | Admin (Elena) | Administración: formaciones, roles, personas, en vivo, cierre |

Regla de oro: **cada dato lo carga quien lo cargaría en la vida real** (Ana no crea tareas; Bruno no arma el programa). Si la app te deja hacer algo que no corresponde, es un hallazgo.

## Cómo registrar hallazgos

Al final de este archivo hay una sección `## Hallazgos`. Por cada problema anotar:

```
H# | Rol/pantalla | Qué pasó | Gravedad (bloquea / confunde / mejoraría) | Idea de simplificación
```

Categorías a vigilar en todo el recorrido:

- **Cruce de mensajes**: un aviso llegó a alguien que no debía, o NO llegó a quien sí debía.
- **Claridad**: no se entiende qué hacer, texto ambiguo, botón con nombre raro.
- **Duplicación**: dos pantallas hacen lo mismo, o hay que cargar el mismo dato dos veces.
- **Camino corto**: algo que debería ser 1 toque toma 4.

---

## Fase 0 — Ingresos (todos, ~10 min)

| # | Acción | Qué observar |
|---|---|---|
| 0.1 | Abrir `/` sin sesión | ¿El mensaje inicial explica qué es la app y qué hacer? |
| 0.2 | Login con cada uno de los 5 | ¿El login es igual para todos? ¿A dónde cae cada uno? |
| 0.3 | Ana (integrante) recién entrada | ¿El Inicio le dice claramente qué le toca HOY? |
| 0.4 | Elena (Admin) recién entrada | ¿La Admin ve algo distinto en Inicio? ¿Se entiende dónde está su poder? |
| 0.5 | Menú «Más» de cada rol | Anotar las diferencias de menú entre roles: ¿cada ítem extra se entiende? ¿algo aparece que no corresponde al rol? |

## Fase 1 — El día a día de Ana (Integrante, ~20 min)

| # | Acción | Qué observar |
|---|---|---|
| 1.1 | Inicio → «Te toca» / «Ahora» | ¿Se entiende qué se le pide sin entrar a nada más? |
| 1.2 | Confirmar asistencia de una reunión futura (Sí / No puedo) | ¿Queda claro que confirmó? ¿Puede cambiarlo? |
| 1.3 | Cargar disponibilidad (días que puede) | ¿El formulario es claro? ¿Se puede corregir después? |
| 1.4 | Ver una tarea que le asignen (viene de Fase 3, hacerla después) | ¿Cómo se entera? ¿Puede completarla/marcarla? |
| 1.5 | Responder un aviso (viene de Fase 3) | ¿Es claro dónde responder? ¿El que envió ve la respuesta? |
| 1.6 | Ver su propia ficha / equipo | ¿Qué puede editar de sí mismo? ¿Es lo esperable? |
| 1.7 | Suscribirse al calendario (botón calendario) | ¿El flujo termina en algo útil? |

## Fase 2 — Bruno (Responsable Música, ~30 min)

| # | Acción | Qué observar |
|---|---|---|
| 2.1 | Inicio como Bruno | ¿Distingue sus cosas deResponsable de las de integrante? |
| 2.2 | **Carga Alabanza**: Música → canciones, letras, acordes (una canción SIN letra a propósito) | ¿El flujo de alta de canción es corto? ¿Dónde queda la letra? |
| 2.3 | Compartir repertorio («Compartir» = el OK) | ¿Se entiende que compartir habilita el programa? ¿Puede deshacerlo? |
| 2.4 | Voz/voces por canción (1–3 personas) | ¿La pantalla de voces es clara? ¿Se puede corregir? |
| 2.5 | Equipo del día (quién hace qué: leads, Letras) | ¿Se entiende la diferencia con la asignación del programa? |
| 2.6 | Crear un ensayo para su equipo | ¿A quién avisa? ¿El integrante lo ve? |
| 2.7 | Marcar «Equipo listo» | ¿A quién le llega el aviso? ¿El texto del aviso se entiende? |
| 2.8 | QR / invitación de nuevo integrante | ¿El link generado funciona? ¿Se ve quién está pendiente? |
| 2.9 | Día SIN programa → borrar borrador de Alabanza y ver la «Nueva reunión» que ofrece retomarlo | ¿El mensaje de retomar borrador es claro? |

## Fase 3 — Camila (Coordinación, ~40 min) — acá se cruzan los mensajes

| # | Acción | Qué observar |
|---|---|---|
| 3.1 | Inicio como Camila | ¿Ve en un solo lugar lo que le falta decidir? |
| 3.2 | Crear nueva reunión (3 preguntas) | ¿Las 3 preguntas se entienden? ¿Qué pasa si responde distinto? |
| 3.3 | Retomar el borrador de Alabanza (oferta de «Nueva reunión») | ¿El borrador queda bien integrado al programa? |
| 3.4 | Armar el programa del día: bloques, canciones compartidas, «Sigue» | ¿Las canciones de Bruno aparecen solas? ¿El botón «Sigue» explica qué hace? |
| 3.5 | Asignar personas a bloques/tareas → **asignar una tarea a Ana** | ¿Qué aviso le llega a Ana y a quién más? |
| 3.6 | Aviso general a un equipo (ej. a Música) | ¿Llega a Bruno y a Ana? ¿Llega a otros equipos? (no debe) |
| 3.7 | Aviso del día a «Letras» (cuando Alabanza está OK) | ¿Llega a Multimedia responsable y a la persona de Letras, y SOLO a ellos? |
| 3.8 | Aviso «Alabanza habilitada» a Multimedia | ¿El aviso dice cuántas canciones/letras faltan y nada de contenido privado? |
| 3.9 | Publicar el programa | ¿A quién avisa la publicación? ¿Los integrantes lo ven en Inicio? |
| 3.10 | Modificar algo ya publicado | ¿Se avisa del cambio? ¿Se entiende qué cambió? |
| 3.11 | Respuestas de Ana (confirmaciones, tarea, disponibilidad) | ¿Camila las ve consolidadas o hay que cazarlas pantalla por pantalla? |

## Fase 4 — Elena (Admin, ~30 min)

| # | Acción | Qué observar |
|---|---|---|
| 4.1 | Personas: alta, edición, aprobación de pendientes | ¿El flujo de aprobación es claro? ¿Se puede desaprobar? |
| 4.2 | Roles: dar/quitar responsabilidades (ej. hacer a Ana responsable de otro equipo) | ¿Se entiende el efecto inmediato? ¿Y revertirlo? |
| 4.3 | Formaciones/puestos: crear, asignar a alguien, quitar | ¿Se cruza bien con los equipos? ¿Duplica info? |
| 4.4 | Equipos: crear un equipo nuevo con Ana como responsable | ¿Aparece en los menús de los afectados sin recargar raro? |
| 4.5 | Cierre del día / feedback | ¿Quién puede y en qué momento? ¿El informe es legible? |
| 4.6 | **En vivo** (ensayo o culto con Camila) | ¿La pantalla de en vivo es utilizable el domingo? ¿Quién más la ve? |
| 4.7 | Cobertura / personas por día | ¿Detecta huecos? ¿El aviso de hueco llega a alguien útil? |

## Fase 5 — David (Pastor, ~10 min)

| # | Acción | Qué observar |
|---|---|---|
| 5.1 | Inicio y menú como pastor | ¿Qué ve distinto un pastor sin equipo? ¿Le falta algo? ¿Le sobra algo? |
| 5.2 | Ver el programa publicado y en vivo | ¿Puede seguir el culto sin toquecitos raros? |

## Fase 6 — Cruce de mensajes (matriz final, ~20 min)

Recorrer con dos sesiones abiertas (dos pestañas, un usuario en cada una) y completar esta matriz. Marcar ✔ llega, ✘ no llega, ⚠ llega a quien no debía:

| Emisor → Acción | Debe llegar a | ¿Llegó? | ¿Texto claro? |
|---|---|---|---|
| Bruno: Equipo listo | Camila | | |
| Bruno: Compartir repertorio | Camila (programa) | | |
| Camila: tarea asignada | Ana (y el equipo correcto) | | |
| Camila: aviso a Música | Bruno + Ana | | |
| Camila: publica programa | Todos los del día | | |
| Camila: Alabanza habilitada | Multimedia resp. + Letras del día | | |
| Elena: aprueba/rol nuevo | La persona afectada | | |
| Ana: responde tarea/aviso | Camila (emisor) | | |

## Fase 7 — Simplificaciones (mentalidad de dueño, ~15 min)

Al terminar el recorrido, responder por escrito:

1. ¿Qué pantalla entraste más de 3 veces? ¿Podría estar en Inicio?
2. ¿Qué dato cargaste dos veces?
3. ¿Qué pantalla usarías 1 vez al año? ¿Se puede esconder en «Más»?
4. ¿Qué texto te hizo dudar de qué botón apretar?
5. ¿Qué flujo harías en la app de otra manera (más corto)?

---

## Hallazgos

_(vos contás lo que ves; yo lo registro acá, con sus palabras)_

```
H# | Rol/pantalla | Qué pasó | Gravedad | Idea de simplificación
```

### Registro de hallazgos

L2 (Fase 0, copiloto con navegador automatizado 390 px, capturas en `/tmp/crono-review/fase0`):

```
H2 | Ana (Integrante) · «Más» | El menú muestra «Personas y equipos» a una Integrante; la decisión del 25/11 lista su «Más» sin Personas | verificar | Si es intencional (directorio restringido), OK; si no, ocultarlo por permiso
H3 | Bruno (Responsable) · «Más» | Aparece «Cronograma» además del listado decidido (Mi servicio · Recursos · Calendario · Notas y pedidos · Personas · Cuenta) | verificar | Coordinador lo tiene en la barra; para Responsable podría sobrar
H4 | Ana · Inicio · tarjeta «AHORA» | La tarjeta verde solo muestra la píldora «Música · Integrante» y «Ocultar», sin ninguna acción ni texto de «nada para hoy» | confunde | Cuando no hay tarea ni confirmación pendiente, decir «Nada para hoy» en vez de quedar vacía
H5 | David (Pastor) · «Más» | La tarjeta personal dice «Consulta · Mi cuenta»: el nombre del rol viejo («consulta») llega a la UI en vez de «Pastor» | confunde | Mostrar «Pastor»; «consulta» es vocabulario heredado solo interno (migración 20261021164630)
H6 | Sin sesión · Agenda pública | Muestra dos reuniones el mismo día a distinta hora (viernes 4 a 20:00 y 23:30) | verificar | Si es dato del seed, normalizar; si no, revisar por qué hay dos
H7 | Todos · Inicio | Bruno y Elena tardan y se capturan solo los esqueletos de carga; Camila llegó a renderizarse en blanco unos segundos | verificar ( rendimiento) | Repetir con espera más larga en Fase 1 antes de darlo por defecto
```

Verificado bien en Fase 0 (sin hallazgo): la barra inferior de cada rol sale exactamente como la decisión del 25/11 (Ana «Mi servicio», Bruno «Equipo», Camila «Crono», David «Pedidos», Elena como Coordinador); los contadores de Elena («1 por aprobar», «2» en Notas) se ven y se entienden; la agenda pública y su «¿Servís en un equipo? Ingresar» son claros; el login en dos pasos funciona igual para los cinco; hay «Saltar al contenido».

_Copiloto (27/11/2026): registro yo, digita el propietario. No se toca código durante la revisión._
_Origen de la guía y la división de roles: el propietario (L1)._


---

## Orden sugerido de ejecución

Fase 0 → 1 → 2 → (pausa: deja datos para) 3 → 4 → 5 → 6 (matriz con lo ya cargado) → 7. Las fases 3–6 dependen de los datos de 1–2, por eso el orden importa. Tiempo total estimado: **2–2.5 h** con dos sesiones abiertas.
