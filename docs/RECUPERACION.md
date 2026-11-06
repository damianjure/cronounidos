# Recuperación y operación — Crono US

## Evidencia del 19/10/2026

Snapshot posterior al lanzamiento, proyecto exclusivo `ivmhgizuofxdvvvzdxnl`. Backup custom PostgreSQL 17 de `public`, `private`, `auth`, `storage` y `supabase_migrations`, con propietarios y privilegios, más configuración Auth y tres valores Vault del worker sellados en el mismo archivo cifrado. **35 migraciones; Storage tenía 0 objetos**. Nunca publicar este respaldo o sus claves en Git.

Restauración real en contenedor PostgreSQL 17 **sin red, puertos ni servicios Auth**: **79 tablas /1420 filas**, conteos idénticos al dump, **130 claves foráneas sin violaciones**. Comparación con origen: propietarios/RLS/ACL normalizadas de 79 tablas, 117 funciones y 110 políticas iguales. Se normalizaron orden de ACL y defaults implícitos; no se ignoraron diferencias de permisos. No se enviaron correos. Contenedor eliminado después de verificar.

Custodia local privada: `/Users/damian/.local/share/crono-us/releases/2026-10-19/crono-us-production-20261019-verified.tar.gz.enc`. Manifiesto `production-backup-manifest.json`, resultado `production-restore-validation.json`, limpieza `production-backup-cleanup.json` en la misma carpeta. AES-256-CBC con salt, PBKDF2-SHA256 y 200000 iteraciones; descifrado de comprobación y hash del payload coincidentes. Clave versionada `RELEASE_BACKUP_KEY_20261019`, Infisical **Desarrollo IA / Production (`prod`) / `/crono-unidos/production`**, recuperada por CLI sin mostrarla. Se conserva también el respaldo previo al corte. SQL/dump/configuración/Vault planos y temporales de credenciales eliminados después del roundtrip; fixture QA sin contraseñas/tokens/bypass.

**Límite:** demuestra recuperación lógica de PostgreSQL, no PITR, recuperación completa de una plataforma Supabase administrada ni desastre de este ordenador. No hay copia externa independiente del archivo cifrado comprobada. El backup de base **no incluye bytes de archivos Storage**; futuros objetos requieren respaldo adicional.

## Procedimiento ante incidente

1. Distinguir fallo de app, configuración, proveedor o datos. No restaurar una base para resolver un deployment defectuoso. Conservar logs privados y redactar datos/secretos antes de compartirlos.
2. Para rollback de app, inspeccionar primero el deployment anterior y sus variables compiladas; promover solo una versión compatible con `/crono` y con el ledger de migraciones y esquema realmente aplicados al entorno confirmado (35 migraciones correspondían al snapshot histórico del 19/10). No volver a un artefacto con clave servidor inválida ni al sender temporal. Mantener DNS y base intactos. Versiones anteriores descritas en `PRODUCTION-RELEASE.md`; no asumir que todas son aptas para rollback.
3. Si hay envíos duplicados o credenciales comprometidas, desactivar el canal de email y coordinar worker/Vault/Vercel antes de reanudar. No ejecutar outbox manualmente para corregir una espera. Las solicitudes/feedback existentes no deben borrarse.
4. Para recuperación de datos, crear un destino **nuevo y aislado**, sin tráfico, email ni scheduler. Verificar hash cifrado contra el manifiesto; recuperar clave mediante CLI de Infisical, nunca chat/argumentos de proceso visibles. Descifrar con permisos 0600 en carpeta 0700; verificar hash del payload. Limpiar planos después de la recuperación.
5. Restaurar mediante PostgreSQL 17 compatible y documentación oficial vigente. El archivo incluye objetos de Auth/Storage y ledger: resolver compatibilidad de plataforma, extensiones, roles/propietarios y dependencias antes de aplicar. **No ejecutar el bootstrap de Docker sobre el Supabase activo**: elimina el schema público de un contenedor desechable. No copiar el rol temporal `cli_login_postgres`. Usar plataforma/soporte para objetos administrados si falta permiso; no ampliar permisos públicos para conseguir un restore.
6. Verificar conteos, FK, RLS/policies, propietarios/ACL y separación publicada/borrador. Recrear secretos Vault desde el JSON privado con APIs del nuevo Vault, no copiar ciphertext dependiente de otra clave raíz. Reconfigurar Auth/SMTP/callbacks, publicación Realtime, pg_cron/pg_net y jobs, variables del servidor y URLs canónicas. Mantener email y jobs apagados hasta QA, retirar sesiones heredadas y revisar claves por cambio de destino.
7. Probar login, consulta pública mínima, permisos multirol, publicación, confirmación, en vivo, archivos y outbox sin duplicación. Solo con aceptación cambiar tráfico; conservar origen para rollback. Registrar incidente, versión recuperada y datos posteriores al snapshot que requieren reconciliación.

## Operación habitual

- Revisar deployments/logs de Vercel y ejecuciones `crono-unidos-feedback-dispatch` / `crono-unidos-feedback-email`, fallos/reintentos/outbox y errores Auth/Storage. No copiar cuerpos privados de feedback en logs.
- Según la evidencia histórica del 19/10, canal activo en Production (estado actual no revalidado): cierre efectivo → solicitud/aviso después de 10 minutos y resolución del cron → email. El piloto con líderes debe avisarles que recibiran correo; no cerrar reuniones reales como prueba inadvertida.
- Responsable del proyecto: propietario Damian Jure. No hay cobertura de soporte/SLA externo acordado.
- Pendiente operativo explícito: acordar copia externa cifrada y periodicidad/retención; repetir recuperación cuando cambien schema, Auth o Storage. PWA física y piloto real siguen abiertos, guiados por el propietario.

Referencias: [backup/restore administrado](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore), [límites de backups/Storage](https://supabase.com/docs/guides/platform/backups). La configuración real debe comprobarse antes de seguir una receta genérica.


## Cambio de esquema posterior al respaldo — 20/10/2026

La migración aditiva `20261020195416_directory_contacts` es posterior al respaldo de release del 19/10. Ese respaldo no debe presentarse como una copia actual de contactos. La tabla estaba vacía al activar y no se guardaron datos remotos en esta pasada. Una restauración del respaldo antiguo requiere aplicar las migraciones posteriores antes de servir la versión actual; nuevos contactos reales exigirán un respaldo actualizado según el procedimiento. Rollback de UI Preview puede conservar tabla/RLS sin eliminar datos. [Detalle](CONTACTOS-DIRECTORIO.md).
