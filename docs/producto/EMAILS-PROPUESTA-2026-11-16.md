# Correos de Crono US — propuesta de textos (primera tanda)

**16/11/2026 · propuesta, nada implementado.** Pedido del propietario: revisar cómo se manejan los correos, qué hacen otras aplicaciones y qué correos hacen falta. Esta es la primera tanda: pulir los 3 correos de cuenta que quedaron pobres y definir los 3 correos operativos que más importan. El de invitación ya está en [EMAIL-INVITACION](EMAIL-INVITACION-2026-11-03.md) y sirve de molde.

**Límite de lo investigado.** No se vieron correos reales de otras aplicaciones; las prácticas salen de páginas de ayuda y guías (Planning Center, Linear, guías de correo transaccional). Son convenciones, no requisitos.

## 1. Reglas comunes

- **Una sola acción:** un botón. El enlace queda visible debajo por si el botón no se ve.
- **Asunto concreto,** con lo que importa (rol y día), nunca «Aviso de Crono US».
- **Sin datos privados en el cuerpo.** El detalle se ve al entrar, como ya hace el correo de feedback. Nunca va una contraseña ni un código.
- **Botón a la aplicación, no «Aceptar» dentro del correo.** Planning Center deja aceptar o rechazar desde el correo; acá rechazar exige un motivo de 3 a 300 caracteres ([DECISIONS](../DECISIONS.md), «Motivo al rechazar»), así que todo se resuelve entrando.
- **Plantilla única** calcada de `supabase/templates/invite.html`: tablas, estilos en línea, 560 px, 16 px, paleta «Papel y tinta» con los valores fijos de `tokens.css`.
- **Nombre:** «Crono US» en asuntos y cuerpo (hoy tres plantillas y los asuntos de `config.toml` dicen «Crono Unidos»).
- **Pie de los correos operativos:** «Recibís este correo porque tenés una cuenta en Crono US. Podés apagar estos avisos en Tu cuenta.» *(la preferencia todavía no existe; ver sección 5)*.
- **Brevo** manda HTML y texto plano; Supabase Auth solo HTML.

## 2. Correos de cuenta (Supabase Auth)

### 2.1 Confirmar correo — `confirmation.html`

**Asunto:** `Confirmá tu correo en Crono US`
**Vista previa:** `Un toque y tu cuenta queda lista.`

> **Hola.**
>
> Confirmá este correo para terminar de crear tu cuenta en Crono US.
>
> **[ Confirmar correo ]**
>
> El enlace vale {vencimiento} y se usa una sola vez. Si el botón no se ve, copiá esta dirección en el navegador: {enlace}
>
> Si no creaste esta cuenta, ignorá este mensaje: no pasa nada.

### 2.2 Recuperar contraseña — `recovery.html`

**Asunto:** `Elegí una contraseña nueva para Crono US`
**Vista previa:** `Si no lo pediste, tu contraseña no cambia.`

> **Hola.**
>
> Recibimos un pedido para cambiar la contraseña de **{correo}**.
>
> **[ Elegir contraseña nueva ]**
>
> El enlace vale {vencimiento} y se usa una sola vez. Si el botón no se ve, copiá esta dirección: {enlace}
>
> Si no lo pediste, ignorá este mensaje: tu contraseña solo cambia si tocás el botón.

### 2.3 Aviso de cambio de contraseña — `password_changed_notification.html`

**Asunto:** `Cambió tu contraseña de Crono US`
**Vista previa:** `Si fuiste vos, no tenés que hacer nada.`

> **Hola.**
>
> La contraseña de tu cuenta de Crono US (**{correo}**) se cambió hace un momento.
>
> **Si fuiste vos,** no tenés que hacer nada.
>
> **Si no fuiste vos,** pedí una contraseña nueva desde «Olvidé mi contraseña» en la pantalla de ingreso y avisale a un líder del equipo.

*(Cambia solo el nombre y la vista previa; el texto actual ya está bien.)*

## 3. Correos operativos (Brevo, nuevos)

Las variables entre llaves salen del aviso in-app correspondiente; hay que confirmar que cada una existe en el dato del aviso antes de armar la plantilla **[S]**.

### 3.1 Te asignaron un puesto — pedido de confirmación

**Asunto:** `Te asignaron {rol} el {día} {número}` *(ej.: «Te asignaron Sonido el domingo 22»)*
**Vista previa:** `Confirmá si podés. Lleva un minuto.`

> **Hola, {nombre}.**
>
> {quien} te asignó **{rol}** en la reunión del **{día y fecha}**, {hora}.
>
> **[ Ver y confirmar ]**
>
> Entrá para confirmar que podés o avisar que no. Si no podés, te vamos a pedir un motivo breve para que el equipo busque reemplazo.

### 3.2 Recordatorio: falta tu confirmación

**Asunto:** `Falta tu confirmación: {rol}, {día}`
**Vista previa:** `Todavía no confirmaste tu lugar.`

> **Hola, {nombre}.**
>
> Todavía no confirmaste **{rol}** para la reunión del **{día y fecha}**, {hora}.
>
> **[ Confirmar ahora ]**
>
> Si no podés, avisalo desde la aplicación así el equipo tiene tiempo de buscar reemplazo.

Regla: solo si sigue sin confirmar. Hoy los recordatorios in-app no salen si la reunión empieza en menos de 24 h ([PENDIENTES](../PENDIENTES.md), «Confirmar el corte de 24 h»).

### 3.3 Cambió o se canceló una reunión donde participás

**Cambio — asunto:** `Cambió la reunión del {día}`
**Vista previa:** `Revisá el nuevo horario.`

> **Hola, {nombre}.**
>
> La reunión del **{día y fecha}** tuvo un cambio: {qué cambió: «ahora empieza a las {hora}»}.
>
> Tu lugar: **{rol}**.
>
> **[ Ver la reunión ]**

**Cancelación — asunto:** `Se canceló la reunión del {día}`
**Vista previa:** `No hace falta que hagas nada.`

> **Hola, {nombre}.**
>
> Se canceló la reunión del **{día y fecha}**. No hace falta que hagas nada.
>
> **[ Ver la aplicación ]**

## 4. Cuándo se manda (propuesta)

Regla estilo Linear: **el correo sale solo si el aviso sigue sin leerse en la aplicación** pasado un rato. Evita duplicar la campana y baja el volumen.

| Correo | Espera antes de mandar | Se cancela si |
|---|---|---|
| Te asignaron | 30 min | ya lo viste o ya confirmaste |
| Recordatorio | al disparar el recordatorio existente | ya confirmaste |
| Cambio / cancelación | 10 min (es urgente) | ya lo viste |

Los tiempos son una propuesta; no hay datos de uso real que los respalden.

## 5. Qué hay que decidir y construir

**Decisiones del propietario:**
1. **Contradicción en [DECISIONS](../DECISIONS.md):** las líneas 129 y 371 dicen «correo apagado, solo en la app»; las fichas de Sonido, Stream, Multimedia y Escenario (154–166) dicen «publicar dispara Crono/email». ¿Se prende el correo para asignaciones, recordatorios y cambios (esta propuesta) y qué pasa con las fichas?
2. Los tiempos de espera de la sección 4.
3. Vencimiento del enlace de confirmar y de recuperar (hoy el de Supabase es 1 h por defecto, máximo 24 h) **[S]** el valor real del panel de producción.

**A construir, en este orden:**
1. Renombrar «Crono Unidos» → «Crono US» en `config.toml` y las 3 plantillas, con la sección 2.
2. Aplicar las plantillas en el panel de Supabase (acción del propietario) y verificar que la de invitación usa `token_hash`.
3. Preferencia por persona para apagar los correos operativos y su pie. **Antes de prender cualquiera.**
4. Plantilla única y generalización del outbox de feedback (`private.feedback_email_outbox`) a un outbox de avisos, con prueba de envío real a Gmail, Outlook y un iPhone.
5. Los tres correos de la sección 3, uno por PR.

## Qué no está verificado

- No se vieron correos reales de otras aplicaciones.
- No se leyeron las plantillas ni el vencimiento reales del panel de producción.
- No se comprobó que el aviso in-app lleve todas las variables de la sección 3.
- Tampoco se comprobó si la aplicación permite cambiar el correo; si lo permite, falta la plantilla «Cambio de correo».
