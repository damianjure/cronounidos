# Antes de los testers, tanda 2

Objetivo: cerrar doce cambios de pantalla y tres arreglos que un tester se cruzaría. Aprobados por el propietario el 26/12/2026 sobre láminas de antes y después.
Dos entregas: `fix/antes-de-testers-2` (app, sin migraciones) y `fix/antes-de-testers-2-base` (migraciones). Entrega: un PR por rama. Pruebas: `npx vitest run <archivo>`; `npm run verify` una sola vez, en el commit final.

## Specs

App (sin migraciones):

- S1. Campo obligatorio vacío: «Completá este campo.» en rojo debajo del campo y foco en el primero, en todos los formularios con `required`, en lugar del globo del navegador. Se va al escribir.
- S2. Actividad › Más › «+ Nuevo mensaje» sin título: «Escribí un título de hasta 200 caracteres.» en rojo debajo de «Título», con el foco ahí. Los demás mensajes siguen donde están.
- S3. En vivo: «Suplente del control (opcional)» solo se muestra a quien puede elegirlo (`snapshot.canLead`).
- S4. En vivo, a quien es suplente y todavía no puede tomar el control: «{nombre} tiene el control: podés mirar, no avanzar. Sos suplente: si pierde la señal y confirmaste que venís, vas a poder tomarlo.» Para los demás, el texto no cambia.
- S5. Aprobar una cuenta: «Teléfono: {número}» debajo del correo, solo para Admin y solo si la persona lo cargó.
- S6. Bandeja › Leer: «{nombre} pidió que revisen su cuenta» se puede tocar y abre esa cuenta.
- S7. Eliminar un rol en uso: queda en Equipos › Roles, con un solo cartel: «Este rol está en uso y no se puede eliminar. Podés desactivarlo desde Editar.»
- S8. Rol repetido sin distinguir mayúsculas ni tildes: «Ya existe un rol con ese nombre en este equipo.»
- S9. Eliminar una canción en uso: aviso flotante «No se eliminó: está en uso» y dónde se usa; no se abre «+ Agregar».
- S10. Agregar una canción que ya estaba: «Esa canción ya estaba» / «No se agregó otra vez.»
- S11. Setlist, hoja de una canción: enlaces «Spotify» y «YouTube», cada uno solo si está cargado, para todo Música.
- S12. Setlist vacío para Sonido y Sonido Stream: «Todavía no hay canciones» / «Cuando Música las cargue, las ves acá.»

Base (con migraciones):

- S13. Quien mandó un borrador a revisión recibe «Se publicó tu borrador» (título, fecha y hora) cuando otra persona lo publica; la fila abre la reunión. Si lo publica quien lo mandó, no hay aviso. Sin correo.
- S14. Un pedido de cambio pendiente deja de estarlo cuando la persona sale del equipo; también los que ya quedaron así.
- S15. Una canción con letra guardada que ninguna reunión usa se puede eliminar. Una canción en uso sigue sin poder eliminarse.

Fuera de alcance: «Compartir setlist» como botón principal para un Integrante de Música (decisión del propietario, 10/12/2026).

## Tasks

- [x] T1 · 3918d90 · S1, S2 · en línea
- [x] T2 · 254abc4 · S3, S4 · en línea
- [x] T3 · 176fa53 · S5, S6, S7, S8 · en línea
- [x] T4 · be68899 · S9, S10, S11, S12 · en línea
- [x] T5 · S13, S14, S15 · delegada, en paralelo (superficies separadas), con revisión de `rls-reviewer` · ed97dad y el commit siguiente
- [x] T6 · recorrido en la app a 360 px, medición, documentos y verificación

## Log

- L1 (26/12/2026): «Seguí con los pendientes que quedan»
- L2 (26/12/2026): «Sí, aprobados» (los doce cambios de las láminas y los tres arreglos).
- L3 (26/12/2026): pruebas en rojo antes del código (29 y 5 fallas, por lo esperado) y en verde después. Recorrido en la app local a 360 px con diez cuentas; 17 pantallas con formularios sin completar, todas con el mensaje debajo del campo. Aire medido en claro y oscuro: dentro de regla (el único «✗», en Canciones, es un texto oculto para lectores de pantalla que ya estaba).
- L4 (26/12/2026): «Cuando estén los dos PR, fusionalos y publicá».
- L5 (26/12/2026): base de datos. `rls-reviewer` encontró un aviso falso con cambios en vivo, un pedido que quedaba trabado y una canción de un setlist compartido que se podía borrar; los tres se corrigieron con su prueba en rojo primero, y una segunda vuelta encontró una revisión colgada que también se corrigió. Las tres fallas originales se reprodujeron en la app local antes de aplicar las migraciones y se repitieron después: el pedido imposible pasó a cancelado y el otro pendiente quedó igual; la canción sin uso se eliminó; quien mandó el borrador recibió «Se publicó tu borrador».
- L6 (26/12/2026): «Sí, vamos con las tres como recomendás» (Volver en vivo, Quitar del puesto y plantillas solo de Admin y Coordinador). Va en otra tanda, con boceto antes.
