# Crono Unidos — láminas para explicar la aplicación

**28/10/2026 · Mapas explicativos del objetivo acordado. No son una implementación ni una nueva aprobación de permisos.**

Fuentes: [Unificación Códex](../../../UNIFICACION-CODEX.md), [Continuidad](../../../archivo/CONTINUIDAD-CODEX-2026-10-28.md), [DECISIONS](../../../DECISIONS.md), [arquitectura](../../../ARCHITECTURE.md) y PDFs conservados en el catálogo (retirado del árbol; ver [DECISIONS](../../../DECISIONS.md#limpieza-del-árbol--03112026)).

## Las dos láminas

1. [Grafo por roles](01-grafo-por-roles-v2.png): entradas y recorridos principales; no es una enumeración exhaustiva de estados de error y concurrencia.
2. [Mapa general en ocho paneles](02-mapa-app-ocho-paneles-v2.png): composición inspirada en la imagen del propietario, con contenido de Crono. **Solo se toma el formato:** no se incorporan mezcla de monitores, metrónomo, transposición ni conducción musical sincronizada de aquella referencia.

Ambas describen **base existente + objetivo aprobado por construir**. La fase nueva sigue postergada hasta otra autorización. La segunda lámina separa base del código y evolución pendiente. Cada PNG tiene un sidecar con prompt, procedencia y alcance; el texto editable siguiente conserva la lectura normativa si un rótulo generado resulta ambiguo.

## Lectura por rol

| Perfil | Recorrido y alcance |
|---|---|
| Admin | Aprobar/vincular cuentas, gestionar personas/permisos y usar todas las herramientas autorizadas del dominio, incluido vivo y PDF. Conserva controles de integridad/versión y operador único |
| Producción | Inicio → reuniones/planificación → borrador → publicar → programa publicado. Desde publicado puede compartir PDF; desde la entrada En vivo opera la consola. Consulta preparación, cobertura y pedidos; no cambia manualmente estado de áreas ni administra contactos por ser Producción |
| Responsable de área | Mi área → equipo/tareas/indicaciones/pedidos → preparación. Asigna tareas y gestiona Colabora/Solo ve de cuentas existentes; no crea accesos ni nombra responsables |
| Colabora | Inicio/Mi área → asignaciones, tareas y contenidos de su área/reuniones autorizadas. Puede completar la tarea de la que es responsable. Si pertenece a Música, carga canciones pero no comparte repertorio por ese rol |
| Solo ve | Consultar reunión/área autorizada, sin editar ni conducir |
| Consulta / pastor | Programa autorizado, material privado propio y pedidos habilitados; modo escenario pastoral en celular. No edita programa ni publica ni conduce por ser pastor |
| Público sin cuenta | Programa publicado mínimo: títulos de bloques públicos, horario y duración. Nunca nombres, canciones, notas, bloques internos o borradores |

En cuentas nuevas hay aprobación de Admin. La pertenencia a un área no abre todas las reuniones. Una tarea asignada habilita el ámbito de su área en esa reunión. Personas sin cuenta y extras se confirman por Producción; Admin conserva facultad global. Los roles pueden coexistir con funciones de trabajo; una función como «camarógrafo» no concede permiso por sí sola.

## Fuente editable del grafo

```mermaid
flowchart LR
  CU[Cuenta nueva] --> PA[Pendiente de aprobación]
  PA --> AD[Admin aprueba y vincula]
  AD --> R[Menú y acceso según rol]
  R --> A[Admin]
  R --> P[Producción]
  R --> E[Responsable de área]
  R --> C[Colabora]
  R --> V[Solo ve]
  R --> Q[Consulta o pastor]
  A --> AA[Personas, permisos y todas las herramientas]
  P --> B[Borrador: preparar y asignar]
  B --> G[Guardar borrador]
  G --> B
  B --> X[Publicar cambios]
  X --> S[Versión publicada]
  CAL[Calendario o elegir reunión autorizada] --> S
  S --> D[PDF publicado: Admin o Producción]
  P --> L[Entrada En vivo: consola de operación]
  A --> L
  S -. revisión publicada congelada .-> L
  E --> EQ[Equipo existente, tareas e indicaciones]
  EQ --> EP[Estado del área y pedidos]
  C --> CT[Consultar tareas y contenido autorizado]
  CT --> CL[Completar tarea propia si es responsable]
  V --> VC[Consulta sin edición]
  Q --> QC[Programa, material propio y pedidos]
  Q --> QE[Escenario en su celular]
  PUB[Público sin cuenta] --> MIN[Títulos públicos, horario y duración]
```

### Cómo leer las flechas

- Expresan acceso o recorrido principal, no una obligación de visitar cada pantalla en ese orden.
- «Publicado» no significa «público»: una persona interna autorizada puede consultar información que el anónimo nunca recibe.
- Calendario → Publicado **no cambia automáticamente a vivo** cuando empieza la reunión. La consola tiene otra entrada.
- Guardar no publica; PDF y enlace público no consultan el borrador. La copia compartida del repertorio tiene su propio hito de compartir, independiente de publicar el programa.
- La operación usa revisión publicada/congelada; los bloqueos de operador, idempotencia, permisos y versiones no desaparecen por tener Admin.
- Si una reunión aún solo tiene borrador, resolver su entrada autorizada en implementación; no inventar un snapshot publicado ni abrirlo al público.

## Contenido de los ocho paneles

1. **Mapa de la app:** Inicio, reuniones/calendario, Mi área, personas/accesos según rol, avisos y En vivo.
2. **Qué ve Colabora:** participación, confirmación, tareas propias y contenidos autorizados; Música ve repertorio y letra, sin operación de mezclas.
3. **Producción en vivo:** Ahora arriba, Sigue grande debajo, nota visible, plan vs real/desfase, controles autorizados y operador único; áreas/pedidos en consulta.
4. **Roles y permisos:** Admin global; Producción coordina; responsable gestiona área; Colabora participa; Solo ve consulta; pastor consulta/material/pedidos; público mínimo.
5. **Gestión y preparación:** personas/equipos, biblioteca/repertorio, reuniones/plantillas, tareas y PDF público/equipo. Responsable comparte repertorio, con excepción Admin. Multimedia ve canción/letra desde preparación, no notas/cifrados; demás áreas ven copia compartida hasta próximo compartir.
6. **Arquitectura:** PWA móvil/escritorio → Next.js/servidor en Vercel → Supabase Auth, PostgreSQL/RLS, Storage, Realtime. No puente de audio local ni integración de consola.
7. **Domingo:** plantilla/borrador → asignar/preparar → publicar → vivo → cierre/feedback. Compartir repertorio es independiente y puede ocurrir antes.
8. **Base vs siguiente construcción:** existen bases de editor/versiones/confirmaciones/cobertura/vivo; evolución de áreas/tareas, repertorio/material, PDF y nuevo sistema visual aún por implementar. No medir porcentaje de entrega desde una ilustración.

## Límites de entrega

Las láminas ayudan a explicar, no certifican UI funcional, accesibilidad, latencia, audio o producción. Los contratos técnicos pendientes siguen en Continuidad. No se cambió código de aplicación, datos, migraciones o deploy al generar estos diagramas.

## Revisión factual de las imágenes entregadas

Se corrigieron las etiquetas de gestión de integrantes (no cuentas), publicación «según permisos», cierre por responsable de tarea y separación de las dos rutas de música (consulta temprana de Multimedia / compartir por responsable). Las variantes sin `-v2` se conservan como historial de generación; para explicar usar los archivos `-v2` enlazados arriba.

No se añaden funciones de la imagen de referencia ni se cambia el alcance aprobado. No se realizó investigación en Reddit/GitHub en esta tarea: se usaron skills locales y los documentos propios. La fuente editable aclara que las flechas son recorridos principales, no todos los caminos/errores de la aplicación.
