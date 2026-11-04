# Crono US — roles y vistas para el piloto

**27/10/2026 · Resumen para el equipo.** Ordena en una lectura corta lo decidido hoy. El detalle está en [DECISIONS](../DECISIONS.md); las pantallas, en el [wireframe «Domingo por área»](https://claude.ai/artifact/47WnUbQXBuASyGitupSzch); versión para compartir: [Roles y vistas del piloto](https://claude.ai/artifact/Nxy2pz2ffeoBGpMHaVnu6x). Es dirección de producto: nada de esto está construido todavía, salvo donde se indica.

## En una frase

Cada persona se carga con sus áreas, cada área es dueña de lo suyo, y cada uno ve el domingo desde su lugar: la información que necesita, sin la de los demás.

## 1. Cómo se carga una persona

| Pregunta | Opciones |
|---|---|
| ¿En qué áreas trabaja? | Música, Sonido, Stream, Multimedia. En cada una: Responsable, Colabora o Solo ve |
| ¿Tiene un rol especial? (opcional) | Producción, Consulta (el pastor, con «puede hacer pedidos») o Admin |
| ¿Necesita un pase temporal? | Productor temporal o Conducción, con vencimiento. **Después del piloto** |

- La función («camarógrafo», «pastor») describe la tarea y no da permisos.
- La ficha termina en un resumen: Puede ver / Puede publicar / Puede conducir / Hasta cuándo.
- El responsable suma, cambia y quita colaboradores de su área desde su pestaña Equipo, sin la ficha completa. Los colaboradores quedan hasta que alguien los quite.
- Personas sin cuenta siguen en el directorio: se las asigna, pero no entran a la app.

## 2. Quién ve qué

| Capa | Quién | Qué |
|---|---|---|
| Pública | Cualquiera | Títulos de bloques públicos, hora y duración. En vivo, «Ahora» sobre el bloque en curso |
| Reunión | Asignados a la reunión | Programa publicado, repertorio con letras, responsables, estado de preparación |
| Mi área | Responsables, colaboradores y revisores del área | Borradores, archivos, notas, cifrados, indicaciones del área, material del mensaje |
| Privada | Admin | Contactos y feedback posterior |

## 3. Lo que hace cada área

- **Música** carga el repertorio y lo comparte con un botón, antes de que se publique el programa (por ejemplo, el miércoles). Lo ven todas las áreas, con letra; cifrados y notas quedan en Música. Se bloquea al empezar el vivo.
- **Cada área** escribe su indicación por bloque (máx. 140 caracteres) desde su pestaña. Responsable y colaboradores; se ve quién la editó. Producción escribe una general por bloque, que incluye lo de escenario.
- **Pedidos:** los envían responsables, Producción y el pastor. Los responde el responsable o un colaborador del área destinataria; la primera respuesta lo cierra. Caso típico: Multimedia pide los versículos al pastor.
- **Avisos** (repertorio compartido, pedidos) llegan a la campana de la app. Sin correo en el piloto.

## 4. El domingo

**Antes:** Producción ve cobertura de personas, estado de cada área, pendientes y pedidos. Puede iniciar con pendientes: antes de confirmar ve la lista y si los roles críticos están cubiertos. Al crear una reunión desde plantilla elige si copiar las indicaciones o empezar vacías.

**En vivo:**

| Quién | Dispositivo | Qué ve |
|---|---|---|
| Producción | Compu (columnas) o celular (secciones plegables) | Ahora, Sigue, Finalizar, plan y real, mensajes, áreas, pedidos, indicaciones del siguiente bloque |
| Sonido, Stream | Celular | Ahora y Sigue con su indicación; mensajes de Producción |
| Multimedia | Celular | Ahora y Sigue con lo precargado (placas, videos, música, canciones); solo consulta |
| Colaboradores | Celular | «Lo tuyo» primero: cuándo sube y qué canta |
| Pastor | Pantalla de escenario | El tiempo de la prédica; en el celular solo consulta y pedidos |
| Público | Celular | Títulos y «Ahora». Si el bloque en curso es interno, sigue marcado el último público |

Un solo controlador del vivo; solo se cede a otra persona con rol Producción.

## 5. Queda para después del piloto

Pases temporales (productor temporal, conducción por tramos), Escenario como área, correo por área, chat o derivación de pedidos, adjuntos en pedidos, cues.

## 6. Qué implica construir

| Pieza | Estado |
|---|---|
| Bloques públicos o internos | **Ya existe** |
| Áreas como rol por persona (Responsable / Colabora / Solo ve) y pestaña Equipo | Por construir; se apoya en los permisos por equipo actuales |
| «Compartir repertorio» con letras | Por construir (paso 6 del plan, Música mínima) |
| Indicación por área y por bloque | Por construir; reemplaza el campo único del vivo v2 |
| Pedidos mínimos | Por construir (paso 2b del plan) |
| Vistas del vivo por área y Producción en compu | Por construir sobre el vivo v2 |
| «Ahora» en la vista pública | Por construir; amplía la superficie anónima, requiere prueba RLS |
