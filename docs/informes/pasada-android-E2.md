# Pasada en Android · E2 — Roles, permisos y alta de personas (14/11/2026)

Estado: **parcial**. Se probó desde Admin en el teléfono (alta, aprobación, vínculo, niveles por equipo, suspensión, facultades dar/quitar con negativos). Quedó sin hacer la aceptación real de la invitación (ver «No se pudo / no se probó»).

## Qué se hizo
- Alta de persona con «Guardar e invitar…» (Invitada Uno Pasada, Colabora en Transmisión).
- Aprobar ficha: vínculo, rol por área, niveles `responsable` / `colaborador`.
- Facultades individuales (asignar, confirmar, editar roles, operar en vivo): dar y quitar, con prueba negativa (UI, URL directa, RPC con JWT del rol).
- Suspender cuenta; visibilidad de personas/contactos por rol.

## Resultados clave
| Tema | Estado |
| --- | --- |
| Dar/quitar facultades y negativos de seguridad | Funciona |
| Aprobar ficha y niveles por equipo | Funciona, con fricciones |
| Alta + invitación: correo y enlace | **Duda / entorno** (ver abajo) |
| Aceptar invitación en el teléfono | No se pudo (bloqueada por lo anterior) |

## Hallazgo de la invitación
- El correo local salió en inglés («You've been invited»), aunque el contenedor Auth tiene el asunto «Te invitaron a Crono US» y sirve la plantilla en español. En local la invitación por API de administración no usa la plantilla.
- El enlace del correo (`/auth/v1/verify?...&redirect_to=.../auth/confirm`) aterriza en `/ingresar?error=enlace#access_token=…` y muestra «El enlace no es válido o venció»: la app solo acepta `token_hash`+`type` en `/auth/confirm`, no el flujo implícito. Con la plantilla del repo (`token_hash`) funcionaría; hay que **confirmar en producción que la plantilla de invitación del panel de Supabase es la del repo**. No se pudo generar un enlace `token_hash` nuevo (la API rechaza `invite` para un correo existente).

## Fricciones de UI/UX
1. Vocabulario inconsistente: rol especial «Consulta» vs «Pastor»; «Colabora» vs «Integrante»; «Rol por área» vs «Nivel de acceso por equipo».
2. «Aprobar ficha» sigue con 6 selects; «Vincular con» lista las 31 personas sin equipo ni estado de cuenta (tres «Juan Pérez» idénticos). (Ítems 20–21 de la lista del 12/11: **sigue igual**.)
3. El «Resumen» no es en vivo; tras guardar se queda en la misma página sin aviso ni redirección (ítems 22–23: **sigue igual**).
4. Suspender no pide confirmación; el texto promete avisar a Responsables, pero solo avisa si hay asignaciones confirmadas futuras.
5. «Correo para invitar» duplica el correo de contacto; el orden de las ayudas confunde (ítem 18: **sigue igual**, solo se ve que ahora sí hay perfil y equipo en el alta de persona).
6. Aprobar una cuenta con rol de área Integrante no agrega a la persona a la nómina del equipo (Nora no aparece entre los 10 de Música): acceso ≠ nómina, no se explica.
7. `team_manager_changed` avisa a todo el equipo, incluso cuentas pendientes, en cada cambio de nivel.

## Arreglos sugeridos (numerados, sin aplicar)
1. Unificar vocabulario (Responsable/Integrante; Pastor).
2. «Vincular con»: buscador + equipo + estado de cuenta.
3. Aviso (toast) y vuelta a Personas tras guardar; resumen en vivo.
4. Confirmación al suspender; texto fiel a lo que se envía.
5. Verificar plantilla de invitación en producción y que `/auth/confirm` tolere el enlace `verify` (o mostrar mensaje útil).
6. Explicar o unificar acceso vs nómina.
7. Limitar `team_manager_changed` a responsables y Programa.

## Dudas de seguridad para `rls-reviewer` (al cierre)
- Alcance de `/personas` y contactos para Responsable/Integrante (ya anotado en E1).
- `create_member_link` devuelve «Invalid team» antes de «Forbidden».

## No se pudo / no se probó
Aceptar invitación (contraseña, perfil, entrada directa), invitación rechazada, invitador que perdió el permiso, Pastor combinable, sucesión de Responsable, retirar integrante, eliminar cuenta, historial de facultades, matriz completa rol × acción. Se reagendan dentro de E3/E5 o una pasada corta posterior.

## Datos a limpiar
Persona y cuenta `invitada1@pasada.invalid`; `--limpiar` de la organización `pasada-android` al final.
