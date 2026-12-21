# Plan: repaso con celular, todos los roles (14/12/2026)

**Estado al 21/12/2026: corrido el 14/12/2026** (registro en `STATUS-HISTORIAL.md`, entrada «UX por rol, etapas 1 a 6, y repaso en celular con todos los roles»). Es un guion de corrida, no una lista pendiente: no repetirlo; la corrida completa que se dispara con «hacer prueba con celular» es [PLAN-REVISION-FINAL.md](PLAN-REVISION-FINAL.md). Lo que sigue abierto es «Después, para mandársela a las personas», punto 4: empezar con tres personas, que se lleva en la etapa 7 de [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md).

Última prueba en un Android real antes de mandar la app a las personas que la van a testear. Es la versión corta de [PLAN-REVISION-FINAL.md](PLAN-REVISION-FINAL.md): se concentra en lo que cambió con [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md) y en que cada rol pueda hacer lo suyo de punta a punta.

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
