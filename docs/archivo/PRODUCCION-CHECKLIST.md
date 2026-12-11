# Crono US — cierre hacia Production

> **Lectura vigente:** este documento conserva evidencia, planes y límites de distintas fechas. Para conocer el estado actual de implementación, pruebas y publicación consultá [STATUS.md](../STATUS.md); no interpretes un resultado o pendiente histórico como confirmación actual. Ver [registro de consolidación](CONSOLIDACION-DOCUMENTAL.md).


Checkpoint actualizado 19/10/2026; estado detallado del corte en `PRODUCTION-RELEASE.md`. Fuente funcional: `STATUS.md`, roadmap y documentos de cierre. **No declarar Production lista ni habilitarla solo por tener pruebas locales verdes.**

## Sprints

| Sprint | Estado | Falta para su alcance |
|---|---|---|
| 0 — Base | Cerrado | Validación física de PWA sigue como gate transversal |
| 1 — Datos/Auth | Cerrado funcionalmente | Multirol remoto aprobado; aceptación humana de invitación pendiente |
| 2 — Editor | Cerrado funcionalmente | Subida UI y limpieza canónicas aprobadas |
| 3 — Equipos/cobertura | Cerrado funcionalmente | La matriz YA existe en `/cobertura`, no falta construirla |
| 4 — En vivo | Cerrado funcionalmente | Operación física y muchos dispositivos en Wi-Fi compartido |
| 5 — Feedback y salida | Funcional y Production operativa | Aceptación física/piloto y límites de esta lista |

La matriz cruza reuniones con equipos/roles: confirmados/requeridos, críticos pendientes impiden verde, sin posiciones gris, sin nombres/notas privadas. Las pruebas de Sprint 3 y la UI existente la cubren; ahora se agrega su wireframe desktop/mobile.

Google y enlaces multimedia son una **ampliación autorizada posterior**, no un incumplimiento retroactivo de los sprints originales. Las 13 pantallas nuevas del estudio visual son propuestas. La matriz fue aprobada e implementada localmente después; el resto no cambia automáticamente la interfaz desplegada.

## Orden recomendado y evidencia para cerrar

### 1. Terminar la ampliación en Preview

- [x] Migración de canciones (34.ª) aplicada al Supabase exclusivo y columnas/constraints verificadas (19/10).
- [x] Fuente `99edc18` pusheada, CI propia `39201847455` aprobada y Production Ready promovida con sesión real; dominio final aún propagando.
- [ ] Google Cloud: proyecto/marca **Crono US** y cliente **Crono US · Preview** creados; falta proveedor Supabase, Vercel y prueba de ingreso/cancelación/cuenta pendiente real. El propietario decidió continuar ese setup después. [Pasos](../GOOGLE-AUTH.md).
- [ ] Probar Drive/Canva con personas del equipo, corregir enlace de edición si no se desea. [Límites](../RECURSOS-Y-CANCIONES.md).
- [ ] Revisar los nuevos wireframes y acordar su implementación gradual. No es necesario migrar todas las bibliotecas para lanzar un MVP estable.

### 2. Seguridad y uso real

- [x] Revisada protección filtradas: API 402 por plan; no habilitada ni contratado upgrade. Mínimo 10, aprobación/RLS conservados; limitación explícita en release.
- [x] QA remota admin/planificador/responsable/integrante/pendiente, denegaciones entre equipos, público mínimo, OTP/cookies y retiro de sesiones QA comprobados.
- [ ] Aceptación de invitación y cambio de contraseña por una persona real.
- [x] Subida por UI IAB bajo CSP del dominio final, apertura firmada/bytes idénticos, denegación anónima y limpieza física real comprobadas (19/10).
- [ ] PWA física Android + iPhone: instalación, arrastre desde handle, navegación Atrás por niveles, reconexión y separación publicado/borrador. Ambos teléfonos disponibles; aún sin registro de prueba física.
- [ ] En vivo con varios dispositivos en la misma red/IP: latencia, reloj, reconexión, cambios autorizados y cierre. Pruebas SQL de 1000 usuarios no equivalen a 1000 navegadores.
- [ ] Resolver o aceptar con justificación la cadena high de herramientas de desarrollo (braces). Auditoría runtime de esta entrega: 0. No instalar actualizaciones incompatibles automáticamente.

### 3. Preparar y aceptar Production

- [x] Dominio `unidos.digital/crono`: inventario GoDaddy, Cloudflare activo, HTTPS apex/www, redirects, APP_URL/Auth y scheduler canónicos verificados; Preview conservada aparte.
- [x] Variables Production separadas y secretos servidor/worker custodiados en Infisical. Worker distinto de Preview, sin secretos NEXT_PUBLIC; email Production activo y Preview apagado.
- [x] SMTP Auth exclusivo `crono@damianjure.com`, verificado en Brevo y configurado en Supabase, marca Crono US. No se usa hola en Production.
- [ ] Feedback: verificar alias/bandeja de respuestas y configuración propia de Production.
- [x] Jobs/secretos/URL Production coordinados; solicitud/aviso +10 min real, un intento aceptado y recibido Gmail al activar canal, segunda ejecución sin reenvío. El canal estuvo apagado durante la pausa; no se afirma correo recibido a +10.
- [x] Recuperación lógica aislada, backup cifrado/roundtrip, custodia y limpieza; rollback/logs/responsable documentados en `RECUPERACION.md`. No equivale a PITR ni desastre del equipo.
- [ ] Acordar copia externa cifrada y periodicidad/retención; aceptación final del piloto.
- [ ] Usar una reunión real con 2–3 líderes y registrar aceptación antes de habilitar al resto.

## Comprobación local de esta ampliación

Lint, tipos, **280 tests / 25 suites** y build aprobados. Chrome: **46 base + 27 autenticadas = 73 aprobadas**, con 10 base + 1 auth no aplicables al formato de esas specs. Auth E2E conserva permisos, publicaciones, confirmaciones, matriz, feedback con scheduler real y dos dispositivos en vivo. Runtime audit 0. Últimos ajustes de callback cancelado y clasificación canva.link incluidos en el check final y la repetición completa de 73 E2E. El primer intento base falló antes de lanzar navegador por faltar Chromium descargado; repetido con Google Chrome instalado, 46 aprobadas. Integración SQL final: 46 tests aprobados.

Sin despliegue, cambios de permisos de la app, escritura de datos reales o activación de Production. Con autorización se creó y renombró el proyecto Google Cloud **Crono US / crono-unidos**, sin activar facturación; marca y cliente OAuth Preview creados. Pendiente transferencia segura a Supabase y prueba real. La verificación más reciente de marca/matriz se registra en STATUS y MATRIZ-UI. ProPresenter/APIs/MCP de operación y WhatsApp continúan fuera de esta etapa.

## Pasada UX posterior — 20/10/2026

Los seis hallazgos complementarios están implementados y verificados localmente (335 tests; 103 casos E2E cubiertos con un timeout aprobado en repetición, documentado) según [el cierre UX](UX-HARDENING-2026-10-20.md). No marcar como incluidos en Production ni en la Preview anterior antes de push/despliegue. Mantener aceptación visual, teléfonos físicos y piloto como gates separados; no sustituirlos por tests de viewport.


## Checkpoint contactos — 20/10/2026

- [x] Migración aditiva en Supabase compartido: RLS y grants verificados.
- [x] Preview de fuente `0bcb024` Ready y formulario comprobado con sesión autorizada.
- [x] Base local: 364 tests, 125 E2E aplicables, lint/tipos/build y review.
- [ ] Promover esta versión de la aplicación a Production: no ejecutado ni incluido en esta autorización.
- [ ] Completar mejora de invitaciones/accesos y aceptación física PWA/piloto.

[Detalle y evidencia](../CONTACTOS-DIRECTORIO.md). No confundir esquema compartido aplicado con aplicación Production actualizada.
