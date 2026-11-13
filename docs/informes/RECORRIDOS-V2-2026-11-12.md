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
- **T8, producción (solo lectura)**: requiere «sí» explícito del propietario.
- **Vivo sin red** (controles deshabilitados sin conexión): no se cortó la red en el navegador; lo cubre `live-control.spec.ts`. Sin controlador (nadie con el control) tampoco se recorrió. Avisos «Canción agregada» y «Disponibilidad actualizada», avatar, escritorio y tema oscuro manual: sin recorrer.

## Datos de prueba locales usados

Cuenta `demo-miembro@cronounidos.invalid` (ficticia) con permisos `read_agenda` y `operate_live`, rol especial `production` y área «Programa demo» como colaboradora, solo en la base local. Para ser suplente del control hace falta ser administrador o del área Programa con permiso de operar; un miembro con `operate_live` solo no aparece en la lista.

## Hallazgos nuevos

1. El runner `scripts/run-auth-e2e-local.mjs` ignora los specs que se le pasan: siempre corre todo (~12 min).
3. En Inicio, «Confirmo» y «No puedo» son enlaces a Confirmaciones: no confirman. Un botón con ese texto sugiere que responde. (Sev. 3, copia o comportamiento; a E15/E17 según el propietario.)
4. Tras publicar sin cambios, el editor muestra «Borrador · hay versión publicada»; el listado dice «Publicada». Confunde (Sev. 3).
5. El selector «Suplente del control» repite a la persona elegida (opción actual y lista). (Sev. 3.)
6. «Cierre respecto al plan: 394 h 36 min adelantado» sale al cerrar una reunión planificada para otro día; es un artefacto de la prueba pero conviene un texto distinto si la fecha no es la de hoy. (Sev. 3.)
