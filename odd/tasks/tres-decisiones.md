# Tres decisiones del propietario: «Volver», «Quitar del puesto» y plantillas

Objetivo: construir los tres cambios aprobados el 26/12/2026 sobre la lámina «Tres cambios para aprobar» (antes y después).
Rama `feat/tres-decisiones`, un PR (lleva migraciones y permisos: tanda propia). Entrega: `single-pr`. Pruebas: `npx vitest run <archivo>`; `npm run verify` una sola vez, en el commit final. Fusionar y aplicar migraciones en la base real necesita el OK del propietario.

## Specs

- S1. En vivo › «···» › grupo «Control»: «Volver a «{actividad}»», primero del grupo. Solo mientras la reunión sigue en vivo y para quien tiene el control. Deshace el último avance, de a una actividad: la anterior sigue con su hora de inicio y la que se había abierto vuelve a pendiente.
- S2. S1 en los bordes: después de «Finalizar actividad sin avanzar» o de terminar la última, vuelve a la que terminó. En una actividad con partes, vuelve a la parte anterior; en la primera parte, a la actividad anterior. Sin nada anterior, no se ofrece. No cruza una interrupción de la jornada (la pausa contaría como tiempo de la actividad). Cerrar la reunión sigue siendo definitivo.
- S3. Personas › hoja de la persona › «Más opciones»: «Quitar del puesto», arriba de «Historial de personas», en los puestos de la reunión. Al tocarlo: «¿Quitar a Hugo Medina de Batería?», «El puesto queda vacío. Le avisamos a Hugo que ya no está.», «Cancelar» y «Quitar del puesto». Lo usa quien puede reemplazar en ese puesto; no en una reunión terminada o cancelada.
- S4. S3 deja el puesto vacío, sin anotar que la persona no puede. El aviso sale solo si la reunión está publicada; el texto promete el aviso solo cuando sale (sin cuenta: «{nombre} no tiene cuenta: avisale vos.»). Un pedido de cambio pendiente de ese puesto se cancela. El historial dice «Se quitó del puesto».
- S5. Plantillas de reunión: solo Admin y el Coordinador las crean, cambian o eliminan, en la pantalla y en la base. «Aplicar a reuniones existentes» vive en esa misma sección y deja de verse; su función en la base no cambia, porque modifica reuniones, que el Integrante ya puede editar. Un Integrante de Coordinación no ve «Plantillas de reunión» en Ajustes ni «Guardar como plantilla» en el editor. «Las sigue pudiendo elegir en «Nueva reunión».»

Supuestos: las plantillas de actividad no cambian (la lámina no las toca).

## Tasks

- [x] T1 · S1, S2 · inline · migración `volver_en_vivo` + consola (rojo: 9 pruebas; verde: las 9)
- [x] T2 · S3, S4 · inline · migración `quitar_del_puesto` + hoja de la persona (rojo: 8 pruebas de base; verde)
- [x] T3 · S5 · inline · migración `plantillas_solo_coordinador` + Ajustes, editor y «Nueva reunión»
- [x] T4 · todas · revisión de permisos (`rls-reviewer`), recorrido por rol con antes y después, documentos (`ad722e1`, `e137d42`, `1f5b347`)
- [x] T5 · todas · `npm run verify` y PR (PR 641, `71e5aa1`)

## Log

- L1 (26/12/2026), pedido original: «Sí, vamos con las tres como recomendás»; sobre la lámina: «Sí, aprobados».
- 26/12/2026: `rls-reviewer` sin fallas de permisos; cuatro hallazgos menores corregidos en `e137d42` (entre ellos: quien se quita del puesto no vuelve sola con un «Puedo» posterior a ese equipo). Revisión cruzada: siete hallazgos confirmados, corregidos en `1f5b347`. Ocho roturas a propósito: las pruebas notaron las ocho. Revisión nativa (riesgo y confiabilidad): aprobada; su única sugerencia, la prueba del texto «Volver a «…»», quedó agregada.
- 26/12/2026, propietario: «Sí, aplicalos y fusioná». Las tres migraciones se aplicaron al Supabase real antes de fusionar; las ocho funciones y las reglas de las dos tablas quedaron con la misma huella que en una base limpia con todas las migraciones. PR 641 fusionado.
