# V2 E16 · Invitaciones: modelo mixto

Objetivo: invitar a un equipo siempre pide que la persona acepte (por equipo); Administración y Pastor entran directas; quien invitó se entera y queda historial. Rama `claude/v2-e16-invitaciones-mixtas-acc5ed` (worktree, sin push). Estrategia de entrega: `ask-on-risk`, un commit por tarea. Runner: `npm test` (vitest) y `npm run test:rls` (PGlite); Docker apagado, así que no se aplica nada al Supabase local por ahora. Plan: [V2-PLAN-ETAPAS-12-21](../../docs/V2-PLAN-ETAPAS-12-21.md) §7.

## Specs

- **S1** Frontera: la decisión citada. Una invitación con Administración entra directa con correo verificado (como hoy, `DECISIONS.md:643`); la invitación con acceso Pastor también entra directa (P2); cualquier equipo o nivel queda como oferta que la persona acepta.
- **S2** Acta L663 «una persona con cuenta que recibe una invitación a varios equipos ve una sola notificación y decide aceptar o rechazar cada equipo por separado, sin motivo. Puede dejar equipos pendientes y responderlos después sin impedir la activación de los aceptados; los pendientes mantienen la vigencia de 30 días.» L664 persona nueva: igual tras verificar el correo. L665 «Ningún equipo aceptado inicialmente: la cuenta verificada queda creada sin acceso a esos equipos. Al ingresar, la persona ve sus invitaciones pendientes y puede responder […] Quien invitó ve que completó la cuenta pero todavía no aceptó equipos.» L662 «solo aceptar o rechazar, sin pedir ni ofrecer nota o motivo. Si rechaza, conserva sus accesos anteriores; quien invitó recibe una notificación interna y el historial registra "No aceptada".»
- **S3** Cancelar: acta L645 «quien invitó o Administración pueden cancelar por separado cada equipo todavía pendiente, sin afectar los ya aceptados». L646 «ese equipo figura como "Cancelada" y deja de ofrecer "Aceptar" y "Rechazar". La persona recibe una notificación interna, por ejemplo "Se canceló tu invitación a Sonido", sin correo.» L647 «al abrir una invitación vencida se muestra "Esta invitación venció"». L649 vencimiento durante el registro: «la invitación vencida no se vincula ni concede acceso. Se le explica que necesita una nueva.»
- **S4** Aviso e historial: acta L659 «se registra quién lo otorgó, qué acceso recibió y cuándo lo activó, y se notifica internamente a quien invitó. Administración puede consultar todo el historial, incluidas invitaciones creadas por Responsables de equipo o de Programa.»
- **S5** Persona con cuenta: acta L661 «proponer la incorporación a otro equipo mediante notificación interna con opciones de aceptar o rechazar, sin enviar correo; el acceso adicional se activa al aceptar. […] Una invitación para asumir una responsabilidad nueva, como pasar de Integrante a Responsable, también requiere aceptación previa». «La baja de un nivel o la salida de un equipo se aplica y se comunica por notificación interna, sin correo.»
- **S6** Solicitud propia con nota: acta L655 «la persona puede pedir sumarse a otro equipo y escribir una nota opcional de hasta 500 caracteres […] Pueden leerla quien solicitó, el Responsable del equipo destinatario y Administración; si el equipo no tiene Responsable, también Responsable de Programa […] Al aprobarse, se activa directamente su acceso como Integrante, sin pedirle que acepte otra vez».
- **S7** Pedido para otro equipo: acta L654 «el Responsable puede solicitar que la persona invitada también se sume a otro equipo, pero no concede ese acceso por sí mismo: la solicitud la resuelve el Responsable del equipo destinatario. […] El acceso solicitado al otro equipo requiere tanto aprobación como aceptación individual. Si el equipo destinatario no tiene Responsable designado, la solicitud llega a Responsable de Programa y Administración».
- **S8** Apodo y Web Share: acta L643 «Quien invita elige el acceso y puede añadir una referencia o apodo.» L634 «Web Share abre el selector nativo mediante acción del usuario […] Su resultado no prueba entrega ni lectura. Prever copia del enlace si no está disponible. No implica automatizar WhatsApp.»

Decisiones que mandan: P2 (Pastor directo), P3 (subir de nivel pide aceptación; bajar o sacar se aplica directo con aviso), P4 (pendientes pasan a ofertas con su vigencia original; antes se cuentan en producción con «sí» del propietario), P5 (la única vía es Personas), P6 (nombre antes de canjear).

## Tasks

| T | S | Ruta | Estado | Commit |
| --- | --- | --- | --- | --- |
| T1 | S1 | inline · bloqueada: requiere «sí» del propietario | pendiente | — |
| T2 | S1, S2 | inline · rls-reviewer | hecha (RED→GREEN, 8 pruebas; rls-reviewer sin hallazgos altos) | ver commit |
| T3 | S1, S2 | inline · rls-reviewer · verificación independiente | hecha (RED→GREEN) | ver commit |
| T4 | S2 | inline | pendiente | — |
| T5 | S3 | inline | pendiente | — |
| T6 | S4 | inline | pendiente | — |
| T7 | S5 | inline | pendiente | — |
| T8 | S6 | inline | pendiente | — |
| T9 | S7 | inline | pendiente | — |
| T10 | S8 | inline | pendiente | — |

## Log

- L1 (13/11/2026, pedido original de la sesión que me abrió): «Construí la etapa E16 «Invitaciones: modelo mixto» de Crono Unidos V2. Está definida en `docs/V2-PLAN-ETAPAS-12-21.md` §7 (requisitos, 10 tareas, archivos, datos, pruebas, riesgo). […] NO hagas push, PR ni merge. NO apliques ninguna migración a producción ni consultes la base de producción (el proyecto Supabase `ivmhgizuofxdvvvzdxnl`) sin un «sí» explícito del propietario en esta conversación […] Solo se usa el Supabase local […]. E15 (vivo completo) corre en paralelo en otra rama y otra sesión: no toques sus archivos (consola del vivo, `live_*`).»
- L2: T1 necesita un «sí» del propietario para la consulta de solo lectura en producción: queda bloqueada y no se consulta. Las pruebas de base corren en PGlite.
- L3: T2. Las ofertas se crean al registrar la cuenta invitada (no al canjear): `private.create_offers_for_request` es el único punto; Administración por invitación no tiene ofertas (directa); Pastor es acceso especial, no un equipo, y sigue directo. Las ofertas de un enlace de un solo uso llevan `link_id` (sin invitación). `rls-reviewer` pidió pruebas de insert/delete directos, lectura por `created_by` y casos excluidos: agregadas.
- L4: T3. Migración `20261122100000`. Decisiones: (a) la oferta se crea al registrar la cuenta (`finish`/`resume`) y, como red de seguridad idempotente, también en `claim_my_invitation`; (b) el canje del enlace aprueba la cuenta (el invitador la avaló) y deja la oferta, el acceso y la nómina del equipo se dan al aceptar (T4); (c) la aprobación manual de un administrador (`p_via <> 'invitation'`) sigue dando todo el acceso y cancela las ofertas pendientes (el administrador lo otorga explícitamente); (d) `cancel_directory_invitation` cancela las ofertas pendientes (hallazgo del verificador independiente). Pruebas antiguas cambiadas a propósito: 7 en `v2-invitaciones.test.ts` y 1 en `invitation-preapproval.test.ts` (esperaban entrada directa de equipos).
- L5: Pendiente anotado por el verificador (bajo): solicitudes legacy `requested_role='leader'` siguen dando Responsable directo al canjear; no se tocó (no hay invitaciones nuevas con esa forma). Y `respond_invitation_offer` (T4) debe ser idempotente ante dos ofertas pendientes para la misma persona y equipo (enlace + invitación).
