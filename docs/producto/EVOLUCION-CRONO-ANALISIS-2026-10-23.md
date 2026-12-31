# Evolución de Crono US — análisis y resumen

**Fecha:** 23/10/2026. **Tipo:** registro de las dos respuestas de la conversación, no especificación implementada.

El propietario aprobó la dirección de «Cambiaría primero» de la respuesta corta y pidió conservar ambas respuestas y preparar un roadmap. La ejecución propuesta está en [Roadmap v2](../ROADMAP-V2.md). Las estimaciones y recomendaciones de abajo son las del análisis original, no compromisos de entrega. Se omite únicamente el bloque técnico de citas de memoria de la respuesta original.

## Respuesta larga

### Mi veredicto

**Sí: tiene mucho potencial como evolución de Crono US. No lo construiría como una aplicación nueva ni ejecutaría ese prompt de scaffolding tal cual.**

La propuesta mezcla tres productos:

1. **Planificación y voluntarios:** gran parte ya existe.
2. **Vistas operativas especializadas:** es lo que más sumaría ahora.
3. **Control de producción, herramientas musicales y automatizaciones:** es bastante más complejo y conviene separarlo.

**La mejor idea del planteo no es “Antigravity LIVE”: es que cada persona pueda trabajar sobre la misma reunión viendo únicamente lo necesario para su tarea.** Eso encaja directamente con tus anotaciones.

*Esta comparación se basa en el código y la documentación locales; no es una nueva verificación de Production ni una medición de latencia.*

### 1. Qué tenemos frente a lo que proponés

| Propuesta | Qué existe hoy | Qué faltaría / cuánto aporta |
|---|---|---|
| App única multirrol | Una aplicación con permisos por organización, equipo y acción | Vistas especializadas. **Aporte alto.** |
| Escaleta drag-and-drop | Editor por bloques, duraciones, reordenamiento y alternativas accesibles | No reconstruirlo; mejorar presentación según tarea. |
| Reloj maestro y estado compartido | Reloj de servidor, transiciones versionadas, idempotencia, Realtime y reconexión | Medir y mejorar rapidez de propagación. No partir de cero. |
| Vista técnica limpia | Consola Ahora/Sigue, tiempos, indicaciones y archivos autorizados | Cues por equipo/cámara y preparación previa. **Aporte alto.** |
| Teleprompter pastoral | Contenidos/notas y vista escenario, pero no teleprompter especializado | Módulo nuevo. **Valor si el pastor realmente lo usa.** |
| Temporizador que preserve el final | ETA y desvíos calculados | Política explícita para recortar o extender tiempos. |
| Módulo musical | Repertorio ordenado, tonalidad por interpretación, BPM y enlaces a letras | Transposición, anotación PDF y audio son herramientas nuevas. |
| Logística de ujieres | Equipos, responsables y asignaciones | Vista operativa derivada. **Muy buen encaje.** |
| Congregación vía QR | Agenda pública mínima existente | El QR facilita acceso; no requiere otro sistema. |
| Alertas desde cabina | Mensajes al escenario y a equipos, con la app abierta | Destinatario pastoral privado, vencimiento y acuse más claros. |
| Chat por equipos | Mensajes unidireccionales, no conversación | Módulo nuevo; no lo priorizaría sobre cues. |
| Director cambia el setlist en vivo | Operación autorizada, pero publicación congelada al iniciar | Estado musical operativo separado y auditable. |
| Capacitación obligatoria | No existe ese requisito | Viable, con excepciones y validación mejor que “vio el video”. |
| Marca blanca | Modelo organizacional y temas claro/oscuro/sistema | Identidad configurable por organización y operación multiiglesia completa. |

La base está documentada en [Modo en vivo v2](../MODO-EN-VIVO-V2.md). **No estamos frente a un proyecto que necesite empezar por Usuarios, Roles, Eventos y Bloques: esas entidades y relaciones ya están construidas.**

### 2. Las críticas importantes

#### A. “Sincronización estricta” promete demasiado

Hoy el [cliente en vivo](../../src/components/live/live-console.tsx):

- Calcula el reloj desde una referencia del servidor.
- Actualiza la pantalla cada segundo.
- Introduce una espera aleatoria de **hasta 2,5 segundos** antes de consultar después de un cambio Realtime.
- Conserva consultas periódicas como respaldo.

Eso tiene sentido para distribuir carga y seguir una reunión. **No alcanza para prometer que toda la banda cambia de sección instantáneamente.**

Hay tres necesidades distintas:

- **Mismo estado correcto:** ya hay una base sólida.
- **Cambios visibles rápidamente:** requiere un canal de cues y mediciones.
- **Audio/metrónomos perfectamente sincronizados:** es otro problema; no lo prometería mediante WebSockets.

Antes de cambiar infraestructura mediría, con varios dispositivos en el Wi-Fi real, cuánto tarda un cambio y cómo se comporta con desconexiones.

#### B. Un único rol por persona sería un retroceso

Alguien puede ser músico, responsable de equipo y operador en reuniones diferentes.

No haría:

> “Si es músico, mostrar módulo musical; si es técnico, ocultar lo demás”.

Haría:

> **Permisos + equipos + asignación en esta reunión → vistas disponibles.**

Una persona podría elegir “Mi tarea”, “Técnica” o “Música” según su acceso. El diseño cambia, pero la autorización continúa en servidor y base: **ocultar un componente no protege sus datos**.

Tampoco interpretaría “solo músicos” como impedir que un director autorizado consulte el repertorio.

#### C. Cambiar el setlist durante el vivo contradice una protección actual

Hoy iniciar congela la revisión publicada. Eso evita que una edición cambie silenciosamente el programa que se está ejecutando.

La solución no sería quitar esa protección:

- **Plan publicado:** conserva lo acordado.
- **Estado operativo:** canción actual, sección, repetición, siguiente cue.
- **Historial:** quién cambió qué y cuándo.

Repetir un coro sería una instrucción operativa, no una republicación del cronograma. Si modifica la duración estimada, debe reflejarse en la ETA.

#### D. El reloj no puede garantizar por sí solo la hora final

Ejemplo: hay 20 minutos de predicación, pero lo anterior se atrasó 12. ¿El pastor recibe automáticamente ocho minutos?

Eso necesita una decisión de producción, no solamente una fórmula:

- Bloques de duración fija o flexible.
- Duración mínima.
- Qué se puede recortar.
- Quién autoriza el ajuste.
- Qué ocurre cuando ya no es posible cumplir el final.

**Mostraría una propuesta de ajuste y su impacto antes de aplicarla.** Nunca cambiaría silenciosamente el tiempo del pastor.

#### E. Hay funciones que parecen pequeñas y son productos enteros

Transpositor, PDF táctil y pistas/metrónomo no son “tres componentes más”. Implican formatos musicales, persistencia de anotaciones, archivos, dispositivos y comportamiento durante una actuación.

Empezaría por **setlist muy legible, tonalidad, BPM y acceso rápido al recurso**. Primero comprobaría qué problema sigue sin resolver eso.

Lo mismo con el chat: agrega conversaciones y distracción. Para producción suele ser más accionable:

> **Preparar → Listo → Ejecutar → Recibido.**

El chat no reemplaza el intercom.

#### F. Capacitación sí; bloqueo ciego, no

Ver un video no demuestra capacidad operativa.

Propondría capacitación por función, versión del material, una comprobación breve y validación del responsable. Si bloquea una asignación crítica, debe existir una excepción autorizada con motivo.

Las alertas hápticas serían complementarias: la API de vibración no funciona en todos los navegadores. Nunca deben ser el único aviso. [Compatibilidad documentada por MDN](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API).

### 3. Cómo lo uniría con tus anotaciones

En [NOTAS-PROYECTO.md](../archivo/NOTAS-PROYECTO.md) ya está la dirección que considero más valiosa:

- **Mío / Mi equipo / Necesita a mi equipo.**
- Cronogramas secundarios de Técnica, Músicos y Ujieres.
- Dependencias de equipos diferenciadas de las asignaciones.

**Eso sería mi primera etapa, antes del teleprompter, el chat o Redis.**

Ejemplo:

**Cronograma principal:** Predicación · 30 minutos.

**Técnica:**
- Preparar micrófono.
- Cámara 2: plano medio.
- Multimedia: presentación preparada.

**Pastor:**
- Tiempo disponible.
- Siguiente punto.
- Mensaje privado de cabina.

**Ujieres:**
- Indicación logística correspondiente.

Todos consultan **el mismo bloque y el mismo horario**. No hay cuatro cronogramas que puedan contradecirse.

También mantendría la otra nota: tipos y series buscables/creables, zona horaria organizacional y una definición clara del horario final. **Facilitar cargar el programa sigue siendo más urgente que agregar herramientas avanzadas para ejecutarlo.**

### 4. Arquitectura que recomendaría

**Conservar Next.js + Supabase + Vercel. No introducir Redis por anticipación.**

```text
Plan publicado ───────→ vistas autorizadas por tarea
       │
Estado operativo ────→ reloj, bloque, canción y cue actuales
       │
Eventos autorizados ─→ distribución rápida a destinatarios
       │
Snapshot persistido ─→ recuperación y reconciliación
```

Supabase ya ofrece Broadcast para mensajes de baja latencia y autorización de canales privados. Lo evaluaría para cues, manteniendo persistencia, versiones y recuperación; **Broadcast no sustituye esas garantías**. [Broadcast](https://supabase.com/docs/guides/realtime/broadcast), [autorización](https://supabase.com/docs/guides/realtime/authorization).

Extendería el esquema existente con dependencias de equipos, cues operativos y, posteriormente, estado musical y capacitación. **No crearía otro catálogo de usuarios, roles o eventos.**

ProPresenter lo dejaría para una fase aprobada aparte. Su API controla una aplicación en la red local: propondría un puente local seguro, con confirmaciones y control manual, no una llamada ingenua desde la nube. [API oficial](https://openapi.propresenter.com/).

### 5. Qué haría primero y cuánto esfuerzo veo

Estimaciones orientativas para **una persona dedicada**, incluyendo pruebas y regresiones; no son un presupuesto cerrado:

| Etapa | Alcance | Orden de magnitud |
|---|---|---|
| **1. Vistas por tarea** | Prioridad contextual, dependencias y vistas Técnica/Música/Ujieres | **2–4 semanas** |
| **2. Operación coordinada** | Cues, acuses, desconexión visible y piloto de latencia | **3–6 semanas adicionales** |
| **3. Pastor** | Teleprompter y ajustes de tiempo con reglas explícitas | **2–4 semanas adicionales** |
| **4. Especializaciones** | Capacitación, música avanzada, ProPresenter, marca blanca | Proyectos separados; **varios meses** si se aborda todo |

La viabilidad de las primeras etapas es **alta** porque reutilizan el modelo existente. No asignaría un porcentaje serio de éxito al paquete completo sin un piloto y sin precisar dispositivos, red y tolerancias.

**Mi recomendación concreta:** convertir Crono US en **“una reunión, distintas mesas de trabajo”**, no en un reemplazo simultáneo de herramientas musicales, intercom y control multimedia. Esa evolución sí puede sumar muchísimo sin perder la simplicidad que necesitan los voluntarios.

No modifiqué la aplicación ni las notas.

#### Key Learnings:
1. El mayor valor inmediato está en vistas operativas derivadas del cronograma único.
2. Estado consistente, cues rápidos y audio sincronizado son tres problemas distintos.

## Respuesta corta

**No haría una app nueva: evolucionaría Crono US.**

### Cambiaría primero
- **Vistas por tarea:** Técnica, Música, Pastor y Ujieres sobre el mismo cronograma, sin duplicarlo.
- **Prioridad contextual:** destacar “Mío”, “Mi equipo” y “Necesita a mi equipo”, como ya anotamos.
- **Carga más sencilla:** tipos y series buscables/creables; horario final claro.
- **Coordinación en vivo:** instrucciones concretas con “Preparar / Listo / Ejecutar / Recibido”, midiendo antes la latencia real.
- Mantener permisos múltiples: una persona puede cumplir distintas funciones, no quedar encerrada en un único rol.

### Dejaría para otra etapa
- Teleprompter y ajuste de tiempos, **con aprobación del operador**, nunca recortes silenciosos.
- Cambios musicales en vivo, separados del programa publicado.
- Capacitación por función y validación del responsable.

### Postergaría más
- Chat completo.
- Transpositor, PDF con anotaciones y pistas/metrónomo.
- Integración con ProPresenter.
- Marca blanca para múltiples iglesias.
- Redis u otra infraestructura nueva sin una necesidad medida.

**La prioridad: que cada voluntario sepa qué tiene que hacer y cuándo, antes de convertir la app en una central multimedia.**
