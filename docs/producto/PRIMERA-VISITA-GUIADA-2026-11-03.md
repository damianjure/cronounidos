# Primera visita guiada — propuesta de diseño

**03/11/2026 · solo diseño, sin implementar.** Decisión del propietario: construir primero el formulario de datos ([alta de perfil](#lo-que-ya-existe)) y dejar la visita guiada para revisión. Nada de esto está en el código todavía.

## Qué problema resuelve

Hoy la primera entrada es: ingresar → (si no está aprobada) «Estamos revisando tu cuenta» → (si está aprobada) Inicio, con una tarjeta «Tu cuenta está lista» que resume rol, áreas y próxima asignación y se descarta con «Listo». No explica **cómo se usa** la app, qué puede hacer cada persona según su rol, ni que existe la instalación como app. Quien entra desde el teléfono el domingo, con poco tiempo y poca paciencia, tiene que descubrirlo solo.

## Lo que ya existe

| Pieza | Dónde | Papel en la visita |
|---|---|---|
| Alta de perfil | `/completar-perfil`, `complete_my_profile` | Paso 0: los datos, antes de todo |
| Tarjeta «Tu cuenta está lista» | `inicio/page.tsx`, `my_welcome`, `profiles.welcomed_at` | Se conserva: es el resumen **personal** (rol, áreas, próxima asignación) |
| Lista de primeros pasos del admin | `lib/onboarding.ts` | Se conserva: es de **configuración**, no de aprendizaje |
| Instalación PWA | `components/install-app.tsx` | Un paso de la visita, solo si el navegador puede instalar |
| Menús por rol | `lib/nav.ts`, `nav-context.ts` | La visita lee el mismo contexto: no se inventa otra fuente de roles |

## Principios (buenas prácticas)

1. **Mostrar solo lo que esa persona puede usar.** La visita se arma con el mismo `NavContext` que el menú. Nunca promociona una pantalla a la que no tiene acceso (sería una puerta cerrada) ni sugiere permisos.
2. **Corta y salteable.** Máximo 4–5 pasos; «Saltar» visible en cada uno; sin bloquear la app ni obligar a completarla.
3. **Una acción por paso, en contexto.** Cada paso señala un elemento real de la pantalla (barra inferior en móvil, menú lateral en escritorio) y dice para qué sirve, en una frase.
4. **Recuperable.** Se puede volver a abrir desde «Más» → «Cómo se usa». Quien la salteó por apuro no la pierde.
5. **Sin mensajes que dependan de datos que cambian.** Los datos personales (próxima asignación) siguen en la tarjeta de bienvenida; la visita explica la app, no el calendario.
6. **Accesible.** Navegable por teclado y lector de pantalla (diálogo con foco atrapado y devuelto, `Esc` cierra), respeta `prefers-reduced-motion`, sin depender del color, objetivos táctiles de 44 px.
7. **Sin tracking de terceros.** El «ya la vio» se guarda en la base (como `welcomed_at`), no en `localStorage` solo: tiene que sobrevivir a cambiar de teléfono.

## Recorrido propuesto

Estados previos a la visita (no son parte de ella): ingresar → `/completar-perfil` → `/pendiente` hasta la aprobación.

**Cuenta pendiente** (todavía no puede usar la app): no hay visita. La pantalla ya explica qué pasa y que un líder aprueba; agregar una visita ahí promete cosas que todavía no puede hacer. Sí corresponde mostrarle la agenda pública y, si el navegador lo permite, «Instalar la app».

**Primera entrada, ya aprobada**, en este orden:

1. **Bienvenida + tu lugar** — reutiliza la tarjeta actual (rol, áreas, próxima asignación). Un solo botón: «Ver cómo se usa» / «Saltar».
2. **Tu semana** — dónde ver y confirmar lo que te toca (`Inicio` y `Confirmaciones`). Para quien tiene asignaciones.
3. **Lo que podés hacer según tu rol** — una sola pantalla con 2–3 líneas, variante por rol:
   - *Admin / Producción:* Cronograma (armar y publicar), Personas y equipos, modo En vivo.
   - *Responsable / Colabora:* Mi área (tareas de preparación), Repertorio si es de Música o Multimedia.
   - *Solo ve / Consulta:* Calendario y la agenda; qué significa «Solo ve».
4. **Funciona sin señal** — qué se ve sin conexión y qué no (el aviso de modo sin conexión ya existe), con el botón de instalar si corresponde.
5. **Dónde pedir ayuda** — a quién avisar (líder del área / admin). Sin chat ni soporte nuevo.

Cada paso con indicador «2 de 5», «Anterior», «Siguiente», «Saltar».

## Cómo se construiría (cuando se apruebe)

- **Datos:** columna `profiles.tour_seen_at` + RPC `acknowledge_tour` (gemela de `acknowledge_welcome`: solo el propio perfil, `security definer`, sin acceso `anon`). Reabrirla desde «Más» no la borra.
- **Contenido:** definido en `src/lib/tour.ts` como función pura `tourSteps(navContext)`, testeable sin DOM; sin librería externa de tours (agregan peso, trampas de foco y estilos con colores literales que `tokens.css` prohíbe).
- **UI:** un diálogo modal accesible o una hoja inferior en móvil, con los tokens de `tokens.css`; sin spotlight sobre elementos de la página en la primera versión (frágil con layouts móvil/escritorio distintos).
- **Pruebas:** `tourSteps` por rol (admin, producción, responsable, colabora, solo ve, consulta, sin rol); no incluye pantallas sin acceso; E2E móvil y escritorio con Axe; foco y `Esc`.
- **Qué no incluye:** emails de bienvenida, videos, tooltips permanentes, ni analítica de uso.

## Decisiones que necesita el propietario

1. ¿Los pasos 2–4 alcanzan, o hay algo específico de la iglesia que una persona nueva debería saber (por ejemplo, cómo avisar que no puede servir un domingo)?
2. ¿Visita para **todas** las cuentas aprobadas nuevas, o solo para quienes tienen algún rol/área asignado? (Propuesta: todas; si no tiene área, el paso 3 explica cómo pedir una.)
3. ¿Texto en voseo, igual que el resto de la app? (Propuesta: sí.)
4. ¿Se quiere medir si se completa o se saltea? (Propuesta: no; sin analítica nueva.)
