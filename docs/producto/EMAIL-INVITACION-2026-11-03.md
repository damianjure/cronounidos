# Mail de invitación — qué decir y cómo armarlo

**03/11/2026 · propuesta; el 04/11/2026 se implementó la plantilla y los datos (ver [STATUS](../STATUS.md)); falta aplicarla en el panel de Supabase y probarla con envíos reales.** Pedido del propietario: que la persona invitada reciba un mail que explique en pocas líneas qué es la aplicación, qué rol y qué permisos tiene, y cómo entrar. Se revisó qué hacen otras aplicaciones y qué recomiendan las guías.

## 1. Qué encontré

**Límite de la búsqueda.** Las fuentes son blogs y ayudas de producto, no estándares; no pude ver los mails reales de Slack, Notion o GitHub (la búsqueda devolvió solo sus páginas de ayuda). Lo que sigue son **convenciones comunes**, no requisitos. Fuentes: [guía de invitaciones de usuarios](https://bentonow.com/posts/user-invitation-email-best-practices), [secuencia de invitación de equipo](https://www.sequenzy.com/blog/team-invite-email-sequence), [20+ ejemplos de «invitá a tu equipo»](https://userlist.com/blog/invite-your-team-emails/), [invitaciones en Slack](https://slack.com/help/articles/201330256-Invite-new-members-to-your-workspace-Invite-new-members-to-your-workspace-Invite-new-members-to-your-workspace), [diseño de mails transaccionales](https://bentonow.com/posts/email-design-guide) y [accesibilidad de mails transaccionales](https://styles.trimble.com/components/web/transactional-emails/accessibility/).

| Práctica que se repite | Cómo la aplicamos |
|---|---|
| **Una sola acción principal:** un botón, «Aceptar invitación» | Un botón. Todo lo demás es texto |
| **Quién te invita**, por nombre | «Damián te invitó…» (el nombre de quien invita) |
| **El rol y una lista corta de qué podés hacer** | Un párrafo de 2–3 líneas y una lista de 3 a 4 puntos, según el rol |
| **Vencimiento a la vista** | Se dice cuánto dura el enlace y qué hacer si venció |
| **Contacto humano:** a quién preguntar | El nombre de quien invita; sin dirección de correo en el cuerpo |
| **Qué hacer si no esperabas el mail** | Una línea: «Si no esperabas esta invitación, ignorá este mensaje» |
| Slack: invitaciones activas **30 días**, el administrador puede **reenviar** | Misma idea: invitación vigente 30 días, reenviable por el administrador |
| Mails transaccionales: texto vivo (no imágenes de texto), tablas para el diseño, 16 px, no depender del color, resumen de vista previa corto | Ver sección 4 |

## 2. Qué dice el mail (propuesta de texto, voseo)

**Asunto:** `Damián te invitó a Crono US`
**Vista previa (menos de 90 caracteres):** `Entrá con este mismo correo para ver tu lugar en el equipo.`

> **Hola, Ana.**
>
> **Damián te invitó a Crono US**, la aplicación donde el equipo de Unidos arma y sigue el programa de cada reunión: quién hace qué, a qué hora y cómo va el domingo.
>
> **Tu lugar:** *Colabora en Música.* Con este rol vas a poder:
> - ver el programa de las reuniones donde participás y confirmar tu asistencia,
> - ver el repertorio y las indicaciones de tu área,
> - ver el domingo en vivo desde el celular.
>
> No vas a poder cambiar el programa ni ver datos privados de otras personas.
>
> **[ Aceptar invitación ]**
>
> Podés entrar de dos maneras, con este mismo correo (*ana@gmail.com*): elegir una contraseña con el botón de arriba, o tocar **«Continuar con Google»** en la pantalla de ingreso.
> La invitación vale 30 días. Si el botón ya no funciona, pedile a Damián que te la reenvíe.
>
> Si no esperabas esta invitación, ignorá este mensaje. Nadie entra a Crono US sin que un líder lo haya invitado.
>
> — Crono US

**Reglas del texto:** nunca va una contraseña ni un código en el mail; una sola acción; sin jerga («permisos» se dice «qué vas a poder hacer»); el rol siempre con su nombre exacto de la aplicación.

## 3. Qué hace falta para armarlo

- **Datos que viajan con la invitación** (`inviteUserByEmail(..., { data })`; la plantilla los lee como `{{ .Data.* }}`): nombre de quien invita, nombre de la persona, rol y área, y la lista corta de lo que puede hacer. Hoy solo viaja `display_name` **[V]** (`src/lib/directory-invitation.ts`). Esos datos los pone el administrador al invitar; si la persona los cambia después en su perfil, el mail ya enviado no cambia.
- **Redacción de cada rol, una vez, en un solo lugar** de la aplicación (no en la plantilla de Supabase), para que el mail, la ficha del administrador y la pantalla «Tu cuenta está lista» digan lo mismo. **A confirmar con el propietario:** el texto de cada rol (Responsable, Colabora, Solo ve, Producción, Consulta, Admin) y el nombre provisorio «Integrante». Los permisos reales siguen siendo los de la base de datos; el mail solo los describe y no otorga nada.
- **Vencimiento del enlace.** Los enlaces de invitación usan el mismo vencimiento que los códigos de un solo uso de Supabase, que por defecto es **1 hora**, y su máximo permitido es de 24 horas (según la documentación de Supabase). Para una invitación, una hora es poco. Propuesta: **24 horas** para el enlace, y que la invitación en sí (la pre-aprobación por correo) siga vigente **30 días**: pasado el día, la persona entra con Google o pide un enlace nuevo. **[S]** el valor actual del proyecto real: no se pudo leer; hay que mirarlo en el panel.
- **Reenviar y cancelar.** El administrador necesita «Reenviar invitación» (renueva el enlace y la vigencia sin crear cuentas duplicadas) y «Cancelar invitación».
- **Enlace resistente a escáneres.** El botón del mail apunta a nuestra página intermedia (`/confirmar-enlace`), no consume el enlace al abrirlo (ver el plan de contraseñas, PR 3).
- **Alta por Google con el mismo correo.** Ver «Invitación como pre-aprobación» en [DECISIONS](../DECISIONS.md): decidida el 03/11/2026; es un PR propio.

## 4. Cómo se construye el HTML (convenciones, a validar con envíos reales)

- Diseño en **tablas**, estilos en línea, ancho máximo de unos 600 px, texto de 16 px o más, interlineado cómodo, `lang="es"`.
- **Texto vivo**, sin imágenes con texto; si hay logo, con texto alternativo; el botón es un enlace con texto claro, no una imagen.
- Contraste suficiente y **sin depender del color** para indicar nada; funciona en modo oscuro con colores que se lean sobre fondo claro y oscuro.
- Los colores de la plantilla se toman de la paleta «Papel y tinta» (`src/app/tokens.css`) como valores fijos, porque un correo no puede leer variables CSS: se documenta cada valor y su origen.
- **Versión de solo texto:** Supabase envía solo HTML; se deja la dirección del enlace visible bajo el botón para que quien no vea botones pueda copiarla. **[S]** si el proveedor SMTP (Brevo) agrega una parte de texto; se comprueba con un envío real.
- Sin seguimiento de enlaces (el seguimiento reescribe el enlace y lo rompe; lo dice la documentación de Supabase) y sin imágenes remotas obligatorias.
- Se prueba con envíos reales a Gmail, Outlook y un cliente de iPhone, y con un escáner (un GET previo al enlace).

## 5. Pasos

1. El propietario revisa el texto de la sección 2 y redacta o aprueba la frase de cada rol.
2. Un lugar único con la redacción de cada rol y su prueba.
3. La plantilla `supabase/templates/invite.html` nueva y los datos de `directory-invitation.ts`; envío de prueba a una dirección propia del propietario.
4. Aplicar la plantilla en el panel de Supabase (acción del propietario) y fijar el vencimiento del enlace.
5. «Reenviar» y «Cancelar» invitación, junto con la pre-aprobación por correo.

## Qué no está verificado

- No vi mails reales de otras aplicaciones; las prácticas vienen de guías.
- No se pudo leer la plantilla ni el vencimiento reales del proyecto de producción.
- Nada de esto se probó con un envío real.
