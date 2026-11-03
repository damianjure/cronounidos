# Notas del proyecto

Anotador rápido de ideas y trabajo por resolver. Las entradas se registran en español y se mantienen accionables.

## Bandeja de entrada

## Ideas

### 2026-10-23 — pendiente — Prioridad contextual: «Mío, mi equipo y lo que necesitamos»

- En cada cronograma, ayudar a cada persona a reconocer primero sus actividades, luego las de sus equipos y después las que dependen de esos equipos.
- Propuesta de jerarquía visual: **Mío** con borde/indicador y etiqueta «Tu asignación»; **Mi equipo** con acento del equipo y contador de pendientes; **Necesita a mi equipo** con un indicador de dependencia o cobertura, sin confundirlo con una asignación propia.
- No depender solo del color: sumar icono, texto y filtro; conservar contraste y los temas claro/oscuro. Ofrecer filtros rápidos «Mío», «Mi equipo» y «Todo» sin ocultar accidentalmente actividades relevantes.
- Primer caso de uso: una persona de Stream, Sonido o Multimedia abre la misma reunión y ve qué debe ejecutar, qué está preparando su equipo y qué actividad espera una intervención técnica.
- Preguntas para resolver antes de diseñar: cómo declarar la dependencia de un equipo cuando no existe una asignación directa; qué equipos deben tener color propio; si la prioridad se guarda como preferencia personal o se calcula siempre desde membresías y roles.

### 2026-10-23 — pendiente — Cronogramas secundarios operativos derivados del principal

- Crear vistas secundarias de una misma reunión, no cronogramas duplicados: el cronograma principal continúa siendo la fuente única de horario y duración.
- Perfiles iniciales a explorar:
  - **Técnica**: Stream, Sonido y Multimedia; muestra llamados previos, prueba técnica, entradas/salidas de contenido, indicaciones en vivo, responsables y dependencias técnicas.
  - **Músicos**: prueba de sonido, ensayo, canciones con tonalidad/BPM/letra, transiciones y responsables musicales.
  - **Ujieres**: hora de convocatoria, apertura de accesos, momentos de recepción/ofrenda, circulación, cierre y responsables.
- Cada vista ordena los mismos bloques por hora, puede resaltar preparación previa y permite imprimir/exportar solo lo relevante para ese equipo; no debe permitir cambiar duración u orden fuera del editor principal.
- Primer piloto sugerido: filtros de equipo y etiquetas de preparación sobre el cronograma actual; después, plantillas de vista por tipo de reunión y preferencias guardadas por equipo.

## Pendientes

## Modificaciones propuestas

### 2026-10-23 — pendiente — Datos de reunión con tipo y serie buscables/creables

- Quitar el campo visible de zona horaria de los datos de reunión: usar siempre la zona horaria configurada para la organización. No eliminar la zona de los datos persistidos ni de las APIs, porque continúa siendo necesaria para representar instantes y agendas públicas.
- Reordenar los datos de reunión: **Tipo de reunión**; **Serie** solo cuando exista o se esté seleccionando; después **Fecha**, **Hora de inicio** y **Hora de finalización**.
- Reemplazar el desplegable cerrado de **Tipo de reunión** por un combobox: al escribir muestra coincidencias existentes y, si no hay coincidencia exacta, ofrece «Crear tipo “…”». Proponer inicialmente Reunión, Evento, Ensayo y Oración, sin impedir otros tipos que una organización necesite.
- Aplicar el mismo patrón a **Serie**: búsqueda por nombre mientras se escribe, selección de una serie existente o «Crear serie “…”». Si la reunión no tiene serie, no mostrar el rectángulo/resumen de serie en los datos.
- Mantener tipo y serie como entidades normalizadas: crear desde el flujo debe devolver el ID nuevo y seleccionarlo, no guardar texto libre en la reunión.
- Resolver el contrato de **hora de finalización** antes de implementar: hoy la duración/fin surge de los bloques del cronograma. Alternativas a evaluar: mostrarla calculada y no editable, o al crear una reunión usarla para generar un bloque Libre inicial/una duración explícita sin duplicar la fuente de verdad.
- Validar permisos y rollback: solo quien pueda planificar podrá crear tipos o series; si falla la creación/selección, conservar lo escrito y no dejar referencias parciales.

### 2026-10-23 — pendiente — Modelo de dependencias de equipos para vistas operativas

- Evaluar una relación normalizada «actividad necesita equipo» distinta de responsables/puestos. Ejemplo: una predicación puede necesitar Stream y Sonido aunque nadie esté asignado todavía.
- Esta relación alimentaría los avisos de cobertura, la prioridad contextual y los cronogramas secundarios, sin reemplazar asignaciones, roles ni confirmaciones.
- Definir permisos: planificación puede editar dependencias; integrantes solo las consultan según el acceso vigente a agenda/equipo.

## Decisiones

### 2026-10-23 — dirección aprobada; implementación pendiente — Prioridades del Roadmap v2

- El propietario aprobó empezar por vistas por tarea, prioridad «Mío / Mi equipo / Necesita a mi equipo», datos de reunión más simples y coordinación en vivo medida, conservando múltiples funciones por persona y el cronograma único.
- Las ideas y modificaciones anteriores se integran en [Roadmap v2](docs/ROADMAP-V2.md): carga (V2-1), dependencias (V2-2), prioridad (V2-3), vistas (V2-4) y cues (V2-5). Siguen pendientes de implementación; no duplicar esas entradas como funcionalidades nuevas.
- [Respuestas larga y corta](docs/producto/EVOLUCION-CRONO-ANALISIS-2026-10-23.md) conservadas como contexto. Teleprompter, ajustes automáticos, setlist en vivo y capacitación quedan para otra etapa; chat, herramientas musicales avanzadas, ProPresenter y marca blanca, más adelante.
- Este pedido autoriza documentación, no implementación, migraciones compartidas ni despliegues. Los contratos técnicos del roadmap requieren cierre previo por unidad.

## Hecho o descartado
