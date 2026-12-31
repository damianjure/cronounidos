# Plan: repaso con celular, todos los roles (14/12/2026)

**Estado al 21/12/2026: corrido el 14/12/2026** (registro en `STATUS-HISTORIAL.md`, entrada «UX por rol, etapas 1 a 6, y repaso en celular con todos los roles»). Es un guion de corrida, no una lista pendiente: no repetirlo entero salvo por la segunda vuelta del 24/12/2026 (abajo); la corrida completa que se dispara con «hacer prueba con celular» es [PLAN-REVISION-FINAL.md](../PLAN-REVISION-FINAL.md). Lo que sigue abierto es «Después, para mandársela a las personas», punto 4: empezar con tres personas, que se lleva en la etapa 7 de [PLAN-UX-POR-ROL.md](../PLAN-UX-POR-ROL.md).

Última prueba en un Android real antes de mandar la app a las personas que la van a testear. Es la versión corta de [PLAN-REVISION-FINAL.md](../PLAN-REVISION-FINAL.md): se concentra en lo que cambió con [PLAN-UX-POR-ROL.md](../PLAN-UX-POR-ROL.md) y en que cada rol pueda hacer lo suyo de punta a punta.

## Segunda vuelta: menos toques (24/12/2026)

Pedido del propietario al terminar las cinco tandas de «menos toques» (`PLAN-BAJAR-TOQUES.md`, que llega con esa rama). Se repiten los recorridos R0 a R10 de abajo sobre el commit final de las cinco tandas y, además, se mide.

**Condiciones para arrancar:** las cinco tandas juntas en un solo commit con `npm run verify` en verde; ninguna otra sesión usando la base local; teléfono conectado y autorizado; copia de la base local guardada.

**Cómo se mide:** el mismo caso y los mismos datos, dos veces. «Antes» es `fc6dcf5` (el `main` anterior a las tandas), en emulación a 360 px; «después» es el commit final, en el teléfono. Un toque es cada vez que el dedo toca para avanzar; escribir o elegir en un selector es un campo y va aparte. También se anotan los píxeles de desplazamiento, las vueltas atrás y cuánto tapa el teclado.

| Tarea | Rol en el teléfono | Antes (contado en el código) | Meta |
|---|---|---|---|
| Setlist completo: 4 personas, 3 canciones de la biblioteca, 1 nueva con letra, tono y voces | Responsable de Música | 40 | 22 |
| Persona nueva con función e invitación | Responsable de equipo | 16 | 7 |
| Reunión en blanco | Responsable de Coordinación | 10 | 4 a 6 |
| Equipo nuevo con dos roles y dos personas | Admin | 14 | 8 |
| Control: confirmar | Integrante | 2 | 2 |
| Control: cubrir un puesto | Responsable de equipo | 4 a 5 | igual |
| Control: copiar una reunión | Responsable de Coordinación | 6 | 6 |

**En cada tarea nueva, además del camino bueno:** el botón fijo de abajo se ve con el teclado abierto; el gesto de volver cierra una vista por vez y no pierde lo escrito; cortar la red a mitad de guardar y reintentar no duplica; un nombre repetido se avisa; y quien no tiene permiso no ve el botón.

**La vuelta sale bien si** cada tarea llega a su meta, ningún control empeora, todo lo que se podía hacer antes se puede seguir haciendo y no aparece ninguna falla grave. Lo que no llegue a la meta se informa con el toque que sobra.

## Antes de arrancar

- [ ] Correo al cancelar, línea «Confirmaste…» fuera de Inicio y reuniones duplicadas resueltas; verificación completa en verde sobre ese commit.
- [ ] Recorridos automáticos (E2E) sobre el conjunto.
- [ ] Teléfono por USB, con depuración autorizada, desbloqueado y con la pantalla sin apagarse. La Mac enchufada y con la tapa abierta.

## Cómo se prueba

- El teléfono es una persona; la Mac hace de las otras, para ver que lo que hace uno le llega al otro.
- Datos ficticios en la base local. Producción no se toca. Los correos salen a la bandeja local de prueba.
- App armada como en producción, en `http://127.0.0.1:3000/crono`. En el Chrome del teléfono solo se tocan datos de esa dirección.
- **La prueba va bien si:** entra la cuenta correcta, la acción se guarda y se ve, a la otra persona le llega, se puede volver, nada se corta de costado, y cada rol ve solo lo suyo.
- Primero se mira entero un rol. Si sale bien, siguen los demás.

## Recorridos

| # | Rol en el teléfono | Qué hace | Tiempo |
|---|---|---|---|
| R0 | Montaje | Base y cuentas, app armada, teléfono conectado, una cuenta de cada rol entra | 40 min |
| R1 | Integrante | Desde Inicio: confirmar, no puedo, aún no lo sé; contestar «¿Podés el…?»; ver el cambio de fecha y volver a responder; ver programa y material | 25 min |
| R2 | Responsable de equipo | Equipo: lo que falta, asignar y reemplazar, preguntar quién puede, marcar equipo listo; alguien se baja y busca reemplazo | 25 min |
| R3 | Integrante de Coordinación | Entrar por «Reuniones», ver lo que falta y armar el programa; comprobar lo que no le corresponde | 20 min |
| R4 | Responsable de Coordinación | Crear de las cuatro formas, «Se va a crear», día ocupado, asignar, publicar, cambiar la fecha y cancelar | 35 min |
| R5 | Admin | Cargar varias personas, invitar, aprobar, roles y equipos, ajustes | 25 min |
| R6 | Pastor | Lo que ve y lo que no puede tocar | 10 min |
| R7 | Quien opera el vivo | Iniciar, avanzar, mensajes, pasar el control, cortar la red y volver, cerrar | 30 min |
| R8 | Persona nueva | Invitación, completar perfil, esperar aprobación, primer Inicio | 15 min |
| R9 | Cuentas sin acceso | Pendiente, suspendida y eliminada: mensaje claro y nada de datos | 10 min |
| R10 | Propio del teléfono | Modo oscuro, letra grande, teclado, gesto de volver, sin señal, instalar como app | 20 min |
| R11 | Correos | Los cinco avisos: llega uno solo, a la persona correcta y con el enlace bien | 15 min |
| R12 | Cierre | Informe por gravedad, con capturas; pendientes anotados; teléfono y base como estaban | 30 min |

**Total: unas 5 horas.** Corre solo, sin preguntas en el medio; las dudas van todas juntas al final.

## Si algo falla

- Durante el recorrido se anota, no se arregla, salvo que impida seguir.
- Si la falla es del entorno (cable, compu dormida), se corta, se busca la causa y hay un solo reintento.
- Después: se corrigen primero las fallas que traban a una persona, y se repiten en el teléfono solo esos pasos.

## Después, para mandársela a las personas

1. Publicar, con el OK del propietario: subir los cambios, aplicar las migraciones a la base real y encender el correo.
2. Comprobar en producción, con la cuenta del propietario, entrar y ver Inicio, sin tocar datos de nadie.
3. Mandar una guía de una página: cómo entrar, tres cosas para hacer según el rol y qué contar (dónde dudaron, qué no encontraron).
4. Empezar con tres: un Integrante, un Responsable y alguien de Coordinación.

## No incluye

iPhone, lector de pantalla y producción. Se anotan como no probados.
