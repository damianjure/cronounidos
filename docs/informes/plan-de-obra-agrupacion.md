# Plan de obra: agrupación y navegación

Fecha: 16/11/2026. Es un plan propuesto, sin aprobar ni empezar. Lo aprobado está en [DECISIONS.md](../DECISIONS.md) (sección «Agrupación y navegación» y siguientes) y los wireframes en esta carpeta. Cada paso se registra en `DESIGN.md` en el mismo cambio que toca la interfaz.

## Reglas para todos los pasos

- Las rutas viejas siguen respondiendo (redirigen) hasta el paso 12; hay avisos, correos y WhatsApp que las enlazan.
- Una rama y un PR por paso, de unas 400 líneas de cambio o menos. Pruebas junto con el cambio: `npm run check` antes de fusionar y `npm run build` (las exportaciones `use server` deben ser funciones asíncronas).
- Migraciones solo aditivas y nuevas; nunca se edita una ya versionada. Toda migración o cambio de acceso a datos pasa por el agente `rls-reviewer`.
- Sin datos reales: semilla ficticia. No se toca nada de caja-chica ni docu-media-us.

## Orden

| # | Paso | Base de datos | Depende de | Riesgo |
|---|------|---------------|------------|--------|
| 1 ✅ | Canciones: letra, íconos, «Cargar letra» | No (la función `save_song_lyrics` ya existe) | nada | Bajo |
| 2 | Cobertura en una pantalla | No | nada | Bajo |
| 3 | Entre equipos en una pantalla | No | nada | Bajo |
| 4 | Mi cuenta en una pantalla | No | nada | Bajo |
| 5 | Personas y equipos en una pantalla | No | nada | Medio: toca Administración y permisos de lectura |
| 6 | Enlaces en el bloque y Contenidos «Por reunión» | Sí: `messages.slides_url`, `resources.note` (columnas aditivas) | nada | Medio: permisos de crear recursos |
| 7 | Respuestas: pantalla de tres pestañas | No | nada | Medio |
| 8 | Respuestas: motivo opcional | Sí: tabla del motivo y función que responde | 7 | Alto: revierte una decisión y cambia funciones de la base |
| 9 | Respuestas: tarjeta con puesto, nota del encargado, «Aún no lo sé» y recordatorios | Sí: columna de nota, estado nuevo, avisos a 7 y 2 días | 7 y 8 | Alto: valor nuevo en un tipo de la base y contadores |
| 10 | Inicio en tres grupos | No | 7 (el «Ver todo» abre Respuestas) | Medio |
| 11 | Reunión por momento (Preparar / En vivo / Cierre) | No | 7 (Confirmaciones pasa a Respuestas) | Medio: es la pantalla más usada durante el culto |
| 12 | Menú por rol y «Música por reunión» | No | 2 a 11 | Medio: navegación de uso diario |
| 13 | Vocabulario y mensajes | No | decisiones ya tomadas | Bajo |

## Qué puede ir en paralelo

- **Primera tanda (archivos que no se cruzan):** pasos 1, 2, 3 y 4. Cada uno en su propia sesión y su propia rama.
- **Segunda tanda:** pasos 5, 6 y 7. El 6 y el 7 tocan base de datos y reglas de acceso: sus migraciones no se mezclan en una sola.
- **En serie:** 8 y 9 después del 7, de uno en uno; 10 después del 7; 11 después del 7; 12 al final, porque necesita que existan todos los destinos; 13 puede ir en cualquier momento.

## Antes de empezar cada paso

- **Paso 5:** leer qué permite «Permisos finos» y resolver si Colabora ve Personas (dos reglas vigentes no coinciden).
- **Paso 6:** comprobar quién puede crear un recurso desde el bloque del cronograma.
- **Paso 7:** comprobar la vista de gestión de Confirmaciones (agrupa por persona) y decidir si queda en Puestos.
- **Paso 9:** definir quién escribe y quién ve la nota; revisar si el aviso `reminder_pending` se reutiliza; agregar el valor al tipo de estado en una migración aparte (un valor nuevo de un tipo enumerado no se puede usar en la misma transacción que lo crea).
- **Paso 11:** verificar cómo se vuelve de En vivo a la reunión, quién ve cada momento y quién envía y lee observaciones.
- **Pasos 2 y 3:** verificar los cinco números del resumen de Cobertura frente a «Para atender» de Inicio, y quién ve cada pestaña de Entre equipos.

## Decisiones del propietario

Decididas el 16/11/2026 (ver [DECISIONS.md](../DECISIONS.md), «Vocabulario y accesos»):

1. «Equipo», no «área».
2. «Admin» para el rol; «Administración» como título de la sección.
3. «Planificación» no es un rol: pasa a «Programa».
4. «Agenda pública» sale del menú.

5. La reunión por momento (Preparar / En vivo / Cierre) quedó aprobada y entra como paso 11; el menú pasa a ser el 12 y el vocabulario el 13.

## Cómo verificar cada paso

- Paso con pantalla: `npm run check`, luego `npm run test:e2e` del flujo tocado, y revisión en celular (el uso principal) con `visual-qa`.
- Paso con base de datos: `npm run test:rls`, revisión de `rls-reviewer`, y comprobar que una persona sin permiso no ve ni escribe.
- Navegación (paso 12): pruebas de `nav` por rol y recorrido de cada rol.
