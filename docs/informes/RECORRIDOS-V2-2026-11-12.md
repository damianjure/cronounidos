# Recorridos V2 con datos de prueba — 12/11/2026

Rama `integ/v2-e12-e13` (E12 + E13 integradas). Stack Supabase local, datos ficticios. Nada se tocó en producción. No se arregló código: lo que falla o falta queda en `docs/PENDIENTES.md`.

## Línea base (E14 T1, hito 0)

| Capa | Resultado |
| --- | --- |
| `npm run check` (lint, tipos, formato, unitarias, build) | verde: 2866 pruebas pasadas, 3 omitidas, 0 errores de lint |
| `npm run test:rls` | 990/990, 90 archivos |
| `npm run test:concurrency` | 3/3 |
| E2E autenticados (`test:e2e:auth:local`) | 134 pasadas, 20 omitidas, 0 fallas. El script corrió la suite completa aunque se le pasaron 7 specs (ignora los argumentos); incluye `editor-queue`, `logout-cache`, `mio-mi-equipo`, `live-control`, `availability`, `hidden-preacher`, `v2-axe` |
| `tests/e2e/offline-identity.spec.ts` | 2/2 (escritorio y móvil), tras instalar el navegador de Playwright con permiso del propietario |

## Recorridos en navegador (móvil 390 px, tema claro, cuenta de administración)

| Recorrido | Resultado |
| --- | --- |
| Armar: Nueva reunión → «Borrador creado» → editor | hecho |
| Publicar con confirmación | hecho |
| Cancelar borrador | hecho; se encontró y corrigió que cancelar una reunión con el vivo iniciado daba un mensaje engañoso (ahora se oculta el botón y la acción explica el motivo) |
| Vivo: iniciar, avanzar, partes | hecho con la cuenta de administración |
| Asignar y confirmar | hecho con dos cuentas (administración en `127.0.0.1`, miembro en `localhost`): reunión nueva con una actividad y «Miembro demo ficticio» como responsable → aviso «Se avisará a 1 persona» → «Cambios publicados.» → el miembro ve «Tu próxima participación» y la campana con 1 → Confirmaciones → «Confirmar» → «Respuesta guardada en esta tarjeta.» y «1 de 1 confirmados» → Puestos de administración muestra «Confirmado» |
| Vivo con segunda cuenta | hecho: suplente elegido antes de iniciar, «Confirmar inicio», aviso «Programada para otro día»; el miembro ve «Admin demo ficticio tiene el control: podés mirar, no avanzar»; «Tomar el control» pide «¿Tomar el control? La otra persona dejará de poder avanzar la reunión.» y el control pasa (administración lo ve en ~10 s); el miembro, que no puede cerrar, ve «Actividades finalizadas. Falta que Programa o Administración cierre la reunión» y «Solo el Responsable de Programa o un administrador puede cerrar la reunión»; administración retoma el control y cierra con la casilla de cierre definitivo; «Reunión cerrada» y «Las solicitudes de feedback se programan a partir de las 23:39 (10 minutos después del cierre)» |

## No verificado (y por qué)

- **T6, lector de pantalla** («Cargando la agenda» tras cargar): requiere VoiceOver con una persona.
- **T7, Google real**: requiere que el propietario configure el proveedor en un Supabase de prueba exclusivo.
- Avisos «Canción agregada» y «Disponibilidad actualizada», avatar, escritorio y tema oscuro manual: sin recorrer.

## Vivo sin red y sin controlador (navegador, móvil)

- **Sin red** (simulada en la página: `navigator.onLine` en falso, evento `offline` y `fetch` rechazado; no se cortó la red real): el estado pasa a «Sin conexión: lectura estimada. Operaciones deshabilitadas.»; quedan deshabilitados «Finalizar y avanzar», «Soltar el control», «Finalizar actividad sin avanzar», «Sincronizar ahora», «Mostrar en escenario» y «Cerrar reunión definitivamente». Los mensajes rápidos solo llenan el borrador y no envían. Al volver la red, el estado regresa a «Actualización cada 10 s» y los botones se habilitan solos.
- **Sin controlador** (quien controlaba suelta el control): ambas cuentas ven «El vivo está sin controlador» y «Tomar el control»; la cuenta de producción lo toma sin pedir confirmación (nadie lo tenía) y pasa a ver «Tenés el control del vivo.» con «Soltar el control» y «Ceder a…». Mientras no hay controlador, «Finalizar y avanzar» sigue habilitado para quien puede operar (es la regla `canActAsController`); no se probó avanzar en ese estado.
- Nota de método: en el panel oculto, el texto leído por script puede quedar desactualizado respecto de lo que muestra la pantalla; las conclusiones se confirmaron con capturas.

## T8 — Producción, solo lectura (con «sí» del propietario, 12/11/2026)

Proyecto «Crono Unidos» (`ivmhgizuofxdvvvzdxnl`); solo `select`, el listado de migraciones y el asesor de seguridad. No se tocó el proyecto «cajachica» ni se escribió nada.

- **Brecha de despliegue:** cerrada. Producción tiene 186 migraciones, la última `20261119120000`; el repositorio tiene las mismas 186 hasta esa versión. Las 3 migraciones de E12 (`20261119130000`, `20261120090000`, `20261120100000`) **no están aplicadas**: es el único desfase y requiere decisión del propietario.
- **Facultades de Integrante (etapa 2):** hay 3 cuentas aprobadas. Una es de Programa (Responsable y Colaborador, con todas las facultades), una es administradora y una tiene solo `read_agenda`, sin facultades individuales. El respaldo `private.legacy_access_backup_*` guarda 1 permiso, 0 roles especiales, 0 roles de área y `legacy_access_unmapped` está vacío: no hay accesos viejos sin mapear. No se puede demostrar que las facultades del Integrante «se dieron a mano», porque no hay registro; lo comprobable es que hoy no hay facultades individuales y que nada quedó sin mapear.
- **Avisos del asesor de seguridad** (3 de nivel WARN, más 1 informativo):
  1. `anon_security_definer_function_executable`: 2 funciones públicas, `public_agenda` y `public_now`; es la agenda pública, intencional.
  2. `authenticated_security_definer_function_executable`: 189 funciones que cualquier cuenta ingresada puede invocar por la API; el control de permisos está dentro de cada función. Requiere el repaso de `rls-reviewer` para confirmar que ninguna omite la verificación; no se hizo aquí.
  3. `auth_leaked_password_protection`: la protección contra contraseñas filtradas está desactivada; se activa en el panel de Supabase (Authentication), lo decide el propietario.
  - Informativo: 28 tablas del esquema `private` con RLS y sin políticas (acceso solo por funciones; esperado).
- Datos reales vistos: 3 cuentas, 13 personas, reuniones: 1 cancelada, 3 borrador, 1 finalizada, 2 publicadas.

## Revisión de `rls-reviewer` (funciones `SECURITY DEFINER`, base local)

Sin hallazgos de gravedad alta o media. De las 189 funciones ejecutables por cuentas ingresadas: ~158 verifican permiso o pertenencia antes de leer o escribir, ~26 usan solo datos propios, 4 son booleanos sobre uno mismo y 2 son públicas (`public_agenda`, `public_now`: solo muestran bloques públicos de la revisión publicada). Ninguna sin verificación visible. Limitación: leyó a mano unas 70 y clasificó el resto por patrón (±3). Dudosas: `rehearsal_ok` es verdadero para reuniones sin dueño de equipo sin mirar la organización (seguro solo porque cada función que lo usa añade su guarda); `claim_live_control` depende de esa función anidada; `get_meeting_confirmations` exige solo ser miembro y no se confirmó que sea intencional que devuelva el estado de otras personas. Observaciones bajas: `justify_unavailable_assignment` no valida `p_person` contra la organización; `create/duplicate_editor_meeting` confían en las claves foráneas compuestas para ids de tipo y serie.

## Datos de prueba locales usados

Cuenta `demo-miembro@cronounidos.invalid` (ficticia) con permisos `read_agenda` y `operate_live`, rol especial `production` y área «Programa demo» como colaboradora, solo en la base local. Para ser suplente del control hace falta ser administrador o del área Programa con permiso de operar; un miembro con `operate_live` solo no aparece en la lista.

## Hallazgos nuevos

1. El runner `scripts/run-auth-e2e-local.mjs` ignora los specs que se le pasan: siempre corre todo (~12 min).
3. En Inicio, «Confirmo» y «No puedo» son enlaces a Confirmaciones: no confirman. Un botón con ese texto sugiere que responde. (Sev. 3, copia o comportamiento; a E15/E17 según el propietario.)
4. Tras publicar sin cambios, el editor muestra «Borrador · hay versión publicada»; el listado dice «Publicada». Confunde (Sev. 3).
5. El selector «Suplente del control» repite a la persona elegida (opción actual y lista). (Sev. 3.)
6. «Cierre respecto al plan: 394 h 36 min adelantado» sale al cerrar una reunión planificada para otro día; es un artefacto de la prueba pero conviene un texto distinto si la fecha no es la de hoy. (Sev. 3.)
