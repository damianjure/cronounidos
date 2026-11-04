# Crono US — unidades para construir el piloto (27/10/2026)

Convierte en unidades de trabajo lo diseñado y decidido el 27/10. Las reglas están en [DECISIONS](../DECISIONS.md) (sección «Modelo simplificado de acceso y repertorio compartido»). Las pantallas están en dos canvas: [«Domingo por área»](https://claude.ai/artifact/47WnUbQXBuASyGitupSzch) (vivo, ingreso, modo escenario) y [«Menú por rol»](https://claude.ai/artifact/CFtzYLUrH79bhioYN3nnij) (pestañas por rol en alta fidelidad). Encaja entre el paso 2b y el paso 3 (piloto físico) del [plan del 26/10](PLAN-PROXIMOS-PASOS-2026-10-26.md); los pasos 0–2 de ese plan siguen primero.

Nada de esto tiene código todavía. Cada unidad se construye con su migración, pruebas RLS cuando toca datos expuestos, tests y docs juntos, en commits de unas 400 líneas.

## Orden y dependencias

| # | Unidad | Tamaño | Depende de | Riesgo |
|---|---|---|---|---|
| U1 | Áreas como rol por persona y ficha de Admin | L | — | Alto: permisos y RLS |
| U2 | Menú por rol | M | U1 | Medio |
| U3 | Pestaña Equipo del área | M | U1 | Alto: permisos |
| U4 | Indicaciones por área y por bloque | M | U1 | Alto: cambia un formato guardado |
| U5 | Participantes del programa y grupos | L | U1 | Medio: cobertura |
| U6 | Bloques predefinidos y bloques con partes | L | U4, U5 | Medio: vivo |
| U7 | Pedidos mínimos (paso 2b del plan) | M | U1 | Alto: lectura entre áreas |
| U8 | Repertorio compartido y nota para Multimedia | M | U1, U5 | Medio |
| U9 | Material de Multimedia por bloque | M | U6, U7, U8 | Bajo |
| U10 | Avisos en la campana | S–M | U7, U8, U9 | Bajo |
| U11 | Vistas del vivo por área | L | U4, U6 | Medio: tiempo real |
| U12 | «Ahora» en la vista pública | S | U6 | Alto: superficie anónima |
| U13 | Matriz por personas y calendario por rol | M | U1, U5 | Medio |
| U14 | Ingreso: pendiente y primera entrada | S | U1 | Bajo |
| U15 | Biblioteca de canciones, playlist y enlaces en notas | M | U1, U8 | Medio: cambia la biblioteca existente |

Las unidades sin dependencia entre sí (por ejemplo U2, U3, U7 y U14 después de U1) pueden ir en paralelo si tocan archivos distintos.

## Unidades

### U1 · Áreas como rol por persona y ficha de Admin
- Cada persona tiene, por área (Música, Sonido, Stream, Multimedia), Responsable, Colabora o Solo ve, y un rol especial opcional: Producción, Consulta o Admin.
- La ficha de Admin aprueba cuentas pendientes, las vincula con el directorio y termina en el resumen Puede ver / publicar / conducir / hasta cuándo.
- Se apoya en los permisos por equipo actuales. Requiere migración, pruebas RLS y no romper el acceso existente.
- Pantallas: Admin · Personas con pendientes, Admin · aprobar ficha.

### U2 · Menú por rol
- La barra de abajo y «Más» cambian según el rol (hoy son iguales para todos, `src/components/shell.tsx`). Si alguien tiene varios roles, suma pestañas.
- Producción ve Personas en solo lectura.
- Pantallas: el mapa de los cinco perfiles, Común · Más.

### U3 · Pestaña Equipo del área
- El responsable suma, cambia (Colabora o Solo ve) y quita personas con cuenta de su área. No nombra responsables ni da cuentas.
- Pantalla: Responsable · Equipo del área.

### U4 · Indicaciones por área y por bloque
- Reemplaza el campo único «Indicación para en vivo» del vivo v2 por una indicación por área y una general de Producción, de hasta 140 caracteres, con quién la editó.
- Cada área ve la general y la suya; Admin y Producción ven todas.
- Al crear desde plantilla: «Copiarlas» o «Empezar vacías».
- Requiere migrar los datos del campo actual sin perderlos.
- Pantallas: Responsable · Mi área, Responsable · Reunión.

### U5 · Participantes del programa y grupos
- Participante: persona más función en un bloque (bienvenida, oración, cierre). Cuenta en la cobertura. Con cuenta confirma él o Producción; sin cuenta, Producción, con registro de quién confirmó.
- Grupo (coro, quinteto): lo crea Producción una vez, con referente opcional. Ocupa un puesto y confirma el referente o Producción, con nota opcional.
- Pantallas: Producción · bloque con participantes, agregar participante o grupo, Participante · Inicio, Referente del coro · Inicio.

### U6 · Bloques predefinidos y bloques con partes
- Al armar el programa: Bautismo y Santa Cena (públicos); Presentación de bebés, Oración por matrimonios, Ofrenda y Especial musical (internos). Sin duración fija.
- Bloque con partes: encargado del momento y partes en orden, cada una con persona, duración, nota e indicación por área. Bautismo trae Presentación de bautizados y Bautismo. Santa Cena es simple.
- En el vivo, «Siguiente parte» avanza dentro del bloque.
- Pantallas: agregar bloque predefinido, Bautismo con partes, vivo del Bautismo (Producción y Multimedia), programa de ejemplo del 8/11.

### U7 · Pedidos mínimos
- Texto, reunión, emisor, destinatario y estado pendiente/respondido. Los envían responsables, Producción y el pastor. Responde el área destinataria; la primera respuesta lo cierra. Producción ve todos los de sus reuniones.
- El pastor responde con los versículos sin compartir su bosquejo.
- Pantallas: Responsable · Pedidos, Producción · Pedidos, Pastor · Inicio y Mi material.

### U8 · Repertorio compartido y nota para Multimedia
- «Compartir repertorio» de Música, independiente de publicar el programa; se bloquea al empezar el vivo. Cifrados y notas quedan en Música.
- Grupos y especiales musicales dejan canción y letra para Multimedia; si no hay cuenta o referente, la carga Producción.
- Pantallas: Responsable de Música · repertorio, Colaboradora · Mi área, Referente del coro · Inicio.

### U9 · Material de Multimedia por bloque
- Pestaña Material con lo recibido por bloque y «Marcar como preparado». Si cambia, vuelve a «Nuevo» con aviso. Producción ve el estado.
- Pantalla: Multimedia · recibe canción y letra del coro.

### U10 · Avisos en la campana
- Repertorio compartido, pedido recibido y respondido, y material nuevo. Solo en la app, sin correo.
- Pantalla: Común · Avisos.

### U11 · Vistas del vivo por área
- Producción en compu (columnas) y en celular (secciones plegables); Sonido, Stream, Multimedia y colaboradores en el celular, con modo escenario vertical y horizontal. El pastor ve su tiempo solo en la pantalla de escenario.
- El control del vivo se cede solo a otra persona con rol Producción.
- Pantallas: fila «En vivo» y «Modo escenario en el celular» del canvas «Domingo por área».

### U12 · «Ahora» en la vista pública
- El público ve solo títulos de bloques públicos con hora y duración; en el vivo, «Ahora» sobre el bloque público en curso, y si el actual es interno, sigue marcado el último público.
- Amplía la superficie anónima: necesita prueba RLS de que no salen nombres, canciones ni bloques internos.
- Pantallas: Público sin cuenta y su versión en vivo, vista pública del 8/11.

### U13 · Matriz por personas y calendario por rol
- La Matriz suma la vista «Personas» junto a «Puestos»: Confirmó, Asignado sin responder, No disponible, Libre, No asignado. Tocar «Libre» asigna. La ven Producción y Admin.
- Calendario: Producción y Admin ven todas las reuniones con su cobertura; el resto, solo las suyas.
- Pantallas: Producción · Matriz, Producción · Calendario.

### U14 · Ingreso: pendiente y primera entrada
- Cuenta pendiente con acceso solo a la agenda pública; primera entrada con el resumen de cómo quedó cargada la persona y su próxima asignación.
- Pantallas: fila «Ingreso a la app» del canvas «Domingo por área».

### U15 · Biblioteca de canciones, playlist y enlaces en notas
- Una sola biblioteca para Coro y Música, con etiqueta Coro, Música o ambos. Una canción nueva cargada en un repertorio se guarda sola, con quién la cargó.
- Al escribir el título aparecen las canciones de la biblioteca que coinciden, para agregarlas sin duplicar.
- Cargan canciones el responsable y quienes tienen «Colabora» en Música; «Compartir repertorio» sigue siendo del responsable.
- El repertorio acepta un enlace de playlist de Spotify o YouTube además de las canciones.
- Música, Multimedia y Producción pueden agregar enlaces (Canva, Drive, archivos) en sus notas por bloque. Se abren en el proveedor; Crono no descarga ni cambia permisos.
- Pantallas: fila «Canciones, playlist y enlaces» del canvas «Menú por rol».

## Fuera del piloto

Pases temporales (productor temporal, conducción por tramos), Escenario como área, correo por área, chat o derivación de pedidos, adjuntos en pedidos y cues.
