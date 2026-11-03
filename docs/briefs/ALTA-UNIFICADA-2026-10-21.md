# Brief — alta unificada de personas

**Estado: dirección aprobada por el propietario el 21/10; implementación por unidades. T1 Editor y T2 modelo de funciones cerrados localmente; formulario unificado e invitación pendientes.** Skills: Impeccable shape + Dashboard UX/UI Reviewer + UI/UX Pro Max + revisión del contrato Supabase. Producto confirmado en `PRODUCT.md`; PRD/decisiones mantienen autoridad.

## Trabajo y público

Un administrador o planificador carga una persona sin ir y volver entre directorio, detalle de contacto, equipo y administración. Solo administración puede configurar accesos. El flujo no permite a un responsable elevar sus permisos ni consultar contactos de otros equipos.

## Resultado y prueba

Una sola superficie para datos, equipos/funciones y acceso opcional. Guardar debe confirmar las filas efectivamente persistidas; no basta un toast. Funciones múltiples por equipo y Editor limitado fueron confirmados por el propietario el 21/10.

## Dirección e interacción propuestas

- Un formulario, no un wizard que obliga a avanzar por páginas. Tres secciones identificables; contacto opcional visible junto a nombre/apellido.
- Desktop: panel de alta amplio que conserva contexto del directorio. Móvil: superficie de detalle casi completa, una columna, acciones accesibles sin tapar el teclado. Reutilizar el patrón existente de detalle/foco/volver.
- Equipos seleccionables; por cada equipo, selección múltiple de sus funciones. Agregar otro equipo no borra lo ya escrito. Mostrar opciones vigentes y no mezclar asignación habitual con un puesto concreto de una reunión.
- Acceso visible solo para administración. Por defecto «Sin acceso». Mostrar qué permite cada perfil y su alcance; Editor no equivale a Planificador.
- «Guardar persona» no envía invitaciones. «Guardar e invitar» muestra antes un resumen de destinatario, perfil, alcance y aprobación pendiente; solo envía mediante una confirmación explícita. El correo de invitación puede requerir confirmación separada del correo de contacto.

## Wireframe escrito propuesto

```text
┌ Agregar persona ──────────────────────────── Cerrar ┐
│ DATOS PERSONALES                                   │
│ Nombre* [              ] Apellido* [              ] │
│ Correo  [              ] Teléfono  [              ] │
│                                                     │
│ EQUIPOS Y FUNCIONES                                 │
│ Equipo: Música       Funciones: [Voz] [Instrumento]  │
│ Equipo: Multimedia   Funciones: [Proyección]         │
│ [+ Agregar equipo]                                  │
│                                                     │
│ ACCESO A CRONO US — solo administración              │
│ [Sin acceso / Integrante / Responsable / Editor / …] │
│ Editor: cronogramas y contenidos. Sin contactos      │
│ ni administración de cuentas/permisos.               │
│                                                     │
│ [Cancelar] [Guardar persona] [Guardar e invitar…]     │
└─────────────────────────────────────────────────────┘
```

Elipsis en el selector representa los perfiles existentes, no un permiso nuevo genérico. El CTA de invitación estará deshabilitado u oculto sin permiso/destinatario/perfil válidos; no invitaciones implícitas. «Editor» y múltiples funciones están pendientes de implementación, no son opciones reales actuales.

## Estados y rangos

Nombre/apellido con límites actuales; contactos opcionales con validación existente. Cero, uno o varios equipos; cero, una o varias funciones de cada equipo. Límites máximos de lote deben definirse con validación de servidor, no solo en cliente. Carga de opciones, sin equipos, búsqueda vacía, error de campo, guardando, éxito, permisos revocados y cierre con cambios sin guardar. No persistir entradas privadas en URL o almacenamiento local.

## Contrato técnico propuesto, no migración aplicada

1. Guardar datos nominales, contactos y vínculos autorizados en una transacción para evitar altas parcialmente confirmadas. El fallo conserva el formulario; reintento no duplica personas por un doble clic. No imponer unicidad al correo de contacto ni al nombre para simular deduplicación.
2. Modelar funciones habituales por persona/equipo como relación normalizada; no reutilizar asignaciones de una reunión ni custom fields. Validar misma organización, pertenencia al equipo, función aplicable y permisos reales.
3. Separar permisos de contactos de `plan` antes de ofrecer Editor. Revisar también el guard compuesto `can_edit_meetings`/`editor_allowed`, que exige asignación/personas además de planificación/contenidos, y su acoplamiento con CRUD nominal del directorio. No resolver la apertura del editor concediendo gestión global de personas accidentalmente. Preservar los accesos legítimos actuales de administración/planificación/responsables; probar Editor por API directa, no solo por ocultación UI.
4. La cuenta Auth y el envío no comparten una transacción SQL con el directorio. Si se guarda la persona y falla la invitación, mostrar ese resultado parcial exacto y reintentar solo el envío/provisión sin crear otra persona. Conservar identidades existentes ante resultados inciertos.
5. `approve_member` hoy agrega grants, no reemplaza un perfil. Elegir Editor para una cuenta existente no debe afirmar que eliminó permisos previos. Cualquier reducción de permisos necesita operación explícita y resumen del acceso efectivo, sin revocaciones silenciosas.
6. Elegir un perfil en el alta no aprueba la cuenta. Definir dónde se conserva el perfil solicitado hasta la aprobación sin conceder grants utilizables a una cuenta pendiente ni perder la elección del formulario.

## Fuera de alcance

Sin envío real durante la auditoría, sin autoaprobación, sin ampliar OAuth, sin WhatsApp, sin rediseño global, sin reemplazar biblioteca de calendario ni desplegar Production. Esta pasada es de revisión/brief: las correcciones se implementan después de confirmar la dirección de interacción.

## Aceptación para implementación

- [ ] Alta completa en una superficie desktop/mobile, sin paso posterior obligatorio para contacto/equipo.
- [ ] Contactos y cuentas siguen independientes; privilegios fallan cerrados.
- [ ] Varias funciones por equipo, sin combinaciones cross-org ni duplicados.
- [ ] Editor puede editar cronograma/contenido y no contactos, cuentas o permisos.
- [ ] La UI muestra permisos efectivos de cuentas existentes; no promete una reducción inexistente.
- [ ] Transacción de directorio, idempotencia del reintento y fallo parcial de invitación cubiertos.
- [ ] Tests RLS, de acciones, E2E desktop/mobile, labels, foco, teclado y errores.
- [ ] Migraciones probadas localmente y activación compartida con alcance explícito.


## Checkpoint local — 21/10/2026

Contratos base implementados y probados, aún sin activación remota: [Editor/contactos](../producto/EDITOR-CONTACTOS-2026-10-21.md) y [funciones habituales](../producto/FUNCIONES-EQUIPO-2026-10-21.md). No marcar completado el formulario por tener su modelo ni la transacción por tener RLS; siguientes T3/T4. La aprobación de la dirección no autoriza aplicar migraciones compartidas ni enviar correos reales.
