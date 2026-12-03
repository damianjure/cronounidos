# Ficha de persona: un solo bloque «Equipos»

Rama `feat/jerarquia-piloto` · sin migraciones · tests: `npx vitest run` · riesgo: ítem 2 (permisos).

## Specs

- **S1** Un solo bloque «Equipos»: una fila por equipo (unión de participación y rol), con el rol en pastilla gris («Responsable», «Integrante»; «Solo participa» si hay cuenta sin rol) y las funciones debajo. El rol solo lo ve y cambia Admin.
- **S2** Al tocar la fila: «Rol», funciones, «Quitar del equipo». «Quitar» hecho por Admin retira también el rol de ese equipo.
- **S3** «+ Agregar equipo»: equipo (solo los que no tiene) y rol; suma la participación y el rol.
- **S4** «Acceso»: casillas «Admin» y «Pastor», «Guardar», «Suspender acceso». Sin correo ni estado repetidos. Guardar conserva los roles por equipo.
- **S5** «Avanzado»: «Permisos extra» (sin el resumen «Puede ver / publicar / conducir»), cuenta vinculada, «Eliminar cuenta» y «Eliminar persona», cada uno diciendo qué quita.
- **S6** Cuenta pendiente, suspendida o sin persona: conserva el formulario de aprobación actual (guardar un rol aprobaría la cuenta; suspendida no admite cambios). Supuesto, a confirmar con el propietario.

Criterios: textos según `DESIGN.md › Cómo compactar`; medido a 360 px claro y oscuro; revisión `rls-reviewer`.

## Tasks

- [x] T1 · S2, S3 · acciones de servidor (inline)
- [x] T2 · S1–S3 · bloque «Equipos» (inline)
- [x] T3 · S4–S6 · «Acceso» y «Avanzado» (inline)
- [x] T4 · medir, revisión de permisos, DESIGN y DECISIONS

## Log

- L1 (03/12/2026): «No veo con mucho sentido que estén listadas todos los roles o todos los equipos y al lado que me diga sin rol. […] poner el equipo al que pertenece y al lado el rol. […] Y si alguien le quiere dar otro rol desde esta página, que aparezca abajo algo que diga tipo nuevo rol, un desplegable […]». Aprobó el boceto: «Sí, así».
- Verificado: `save_member_access` es solo Admin, reemplaza todos los roles, aprueba cuentas pendientes y no suma al equipo; `remove_team_member` solo retira el rol Integrante.
- L2: 3444 tests sin base pasan; en la app local: agregar equipo, cambiar rol, guardar «Acceso» (conserva roles) y quitar un Responsable, verificado en la base. Integración y e2e no corridos. Sin commit.
- L3: encontrado y corregido: la confirmación abierta desde una hoja quedaba detrás de ella (`confirm-dialog.tsx`).
- L4: próximo pedido del propietario: seguir con las pantallas largas y con mucho texto (`docs/PENDIENTES.md › Textos largos`).
- L5: revisión `rls-reviewer`: sin escalada ni fugas. Corregido: se puede quitar el rol sin salir del equipo; «Quitar» lee el rol actual y no hace nada si no puede retirarlo. Queda anotada la ventana de concurrencia del rol especial.
