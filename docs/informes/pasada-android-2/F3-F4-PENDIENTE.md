# F3 + F4 + resto de F1 — no ejecutadas (19/11/2026)

Sesión cerrada por pedido del propietario antes de salir al teléfono. **No hay filas de F3/F4 ni capturas nuevas**; todas las superficies M1–M4, C1–C9, R1–R2, N1–N3, T1/T6, S2–S5 y el resto de F1 siguen «No se probó» en [CHECKLIST.md](CHECKLIST.md).

## Lo hecho
- Montaje verificado: Colima + Supabase local arriba, relojes Mac/Colima en 04:24 ART (hora segura para sembrar), build de producción de `main` (7a9e24e) bajo `/crono` compilado sin errores y respondiendo 200 en `http://127.0.0.1:3000/crono/ingresar`.
- Base local resembrada con `pasada-android.mjs --limpiar --cargar` (cuentas nuevas, claves nuevas en `~/.cache/cronounidos/pasada-android-creds.json`).
- Todo apagado y `supabase/config.toml` revertido al terminar.

## Lo que necesita del propietario
1. **Teléfono Samsung conectado**: `adb devices` salió vacío. Hace falta cable, depuración USB activada y aceptar la huella RSA en el teléfono.
2. **Cuentas de F1 a recrear**: `--limpiar` borró `f1-acepta`, `f1-rechaza` y `f1-permiso`; `pasada-f1-creds.json` quedó desactualizado. Se recrean al empezar la próxima corrida.
3. **Dedo en el teléfono** (no automatizable): gesto atrás con diálogo abierto (S2) y con hoja de 2 niveles (S3), arrastre de bloque con y sin teclado (S4/S5), `window.confirm` nativo al salir con cambios (N1), teclado real, sesión vencida, hoja «¿Usar contraseña guardada?» de Chrome.

## Lo que se puede automatizar en la próxima corrida (sin el propietario)
Con Playwright en emulación de celular contra el mismo montaje: respaldo local del editor (editar, cerrar, volver, restaurar/descartar, conflicto desde otra sesión, cambio de cuenta sin claves `crono:editor-backup:*`), M1/M4/C7/R1/T1/T6, cancelar reunión, doble toque en team-responsibles, F4 completo con Admin (M2, M3, N3, C3, C9 con red lenta, R2, por-aprobar, `/personas` con Integrante = 404, botones `ghost` de mi-area) y las partes de F1 que no necesitan dedo (oferta de equipo, permiso del que invita, `/unirse`, `/confirmar-enlace`). Las filas de specs (C1 `confirm-delete`, C8 `flows`, M6 `live-stage`) solo se marcan «Cubierto por emulación» tras correrlos en verde.
