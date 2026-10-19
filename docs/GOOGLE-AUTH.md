# Acceso con Google — ampliación autorizada

18/10/2026. **Código implementado y probado localmente; proveedor remoto no configurado ni ingreso real comprobado.** `GOOGLE_AUTH_ENABLED` permanece desactivado por defecto. Email/contraseña continúa funcionando.

## Qué hace

Supabase Auth con PKCE identifica a la persona. La sesión sigue pasando por `getUser`, perfil aprobado, membresía y permisos/RLS existentes. Google no aprueba cuentas ni otorga acceso a equipos. No se solicitan permisos de Drive, contactos, calendario ni tokens offline. Client Secret no pertenece a Next.js, al cliente ni a `NEXT_PUBLIC_*`.

## Configuración pendiente, en orden

1. ✅ Brave conectado, sesión del propietario verificada. Proyecto exclusivo **Crono US / `crono-unidos`**, en la organización del propietario. No se activó facturación ni se modificaron proyectos ajenos. Google Auth Platform ya configurado en Prueba.
2. ✅ Asistente completado por el propietario, marca **Crono US** guardada y audiencia externa en Testing. No se aceptaron condiciones en su nombre. Si está en Testing, agregar solo usuarios de prueba autorizados. Revisar requisitos de publicación de Google antes de un lanzamiento abierto.
3. ✅ Cliente OAuth web **Crono US · Preview** creado con autorización. Orígenes JavaScript: origen HTTPS estable de la app, sin rutas. No habilitar comodines ni dominios ajenos.
4. URI de redirección **de Google a Supabase**: `https://ivmhgizuofxdvvvzdxnl.supabase.co/auth/v1/callback`.
5. Guardar Client ID y Client Secret únicamente en el proveedor Google del Supabase exclusivo de Crono US. Si se custodian en Infisical, confirmar proyecto/entorno y acceso adecuados; no imprimirlos ni pegarlos en chat, archivos del repositorio o capturas.
6. En Supabase URL Configuration, permitir el retorno **de Supabase a la app**: `<APP_URL>/auth/callback`. Es otra URL distinta del paso 4. Usar el origen estable de Preview y luego, por separado, Production.
7. En Vercel Preview verificar `APP_URL` correcto y activar `GOOGLE_AUTH_ENABLED=true` solo cuando esté listo el proveedor. Volver a desplegar. No habilitar Production automáticamente.
8. Prueba humana: ingreso de cuenta existente, selección/cancelación de Google, nueva cuenta pendiente sin permisos, aprobación por administrador, salida e ingreso posterior, sesión renovada y restricciones de integrante/responsable. Revisar vinculación de cuenta con email existente sin crear duplicados ni asumir que el usuario es administrador por su dominio.

## Pruebas y límites

Pruebas locales cubren flag apagado, APP_URL inválido, respuesta del proveedor fallida, destino ajeno rechazado, parámetros del flujo y cancelación en callback sin revelar mensajes internos. El callback exitoso intercambia el código con el cliente SSR y conserva las cookies PKCE.

**No sustituyen una prueba con Google real.** Las E2E locales usan email/contraseña y no automatizan contraseñas, OTP o consentimiento de Google. El diseño del botón es textual; falta revisar la presentación final contra las reglas de marca si se incorpora un logotipo.

Referencias oficiales consultadas: [Google en Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google), [Auth SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client).

## Actualización de marca / cliente — 18/10/2026

Nombre vigente **Crono US**. Proyecto Google y marca OAuth renombrados; ID técnico `crono-unidos` conservado. El asistente de marca aparece completo (estado Prueba). Creado cliente web **Crono US · Preview** con origen estable de la rama y redirect `https://ivmhgizuofxdvvvzdxnl.supabase.co/auth/v1/callback`, sin opción de agente IA ni scopes Drive. **Proveedor Supabase todavía pendiente**: se abrió el dashboard correcto y pidió iniciar sesión. No se activó GOOGLE_AUTH_ENABLED ni Production. No crear otro cliente por error al retomar; el existente quedó abierto para completar transferencia segura.

El propietario eligió **continuar Supabase después**. No activar Google ni recrear credenciales mientras esté pendiente la transferencia/custodia segura y la prueba real.

Al finalizar, Brave pidió actualizar la extensión para continuar. No se pudo verificar la conservación de las pestañas pendientes; **la custodia segura del secreto no está completada**. Si ya no está disponible en el diálogo original, revisar las opciones del cliente existente con el propietario, sin crear clientes duplicados ni afirmar que quedó configurado. No se guardaron valores en código/Git ni archivos del proyecto.
