# Prueba de usabilidad con personas: 5 tareas

- **Objetivo:** saber, con evidencia, si una persona real resuelve sola las tareas más frecuentes de cada rol. Hoy no hay ningún registro de uso real (la hoja de [pasada-android-E11-tareas.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android-E11-tareas.md) está en blanco).
- **Qué reemplaza y qué conserva:** completa el ítem 13 de [PENDIENTES.md](../PENDIENTES.md). Las tareas T2 a T5 de esa hoja siguen valiendo como extras; esta prueba suma las tareas donde el informe de producto del 24/11/2026 sospecha más fricción.
- **Estado:** preparada, sin ejecutar.
- **Duración:** unos 20 minutos por persona. Tres a cinco personas, una sesión cada una.

## 1. A quién invitar

| Perfil | Cantidad | Tareas |
| --- | --- | --- |
| Integrante que sirve (música, sonido, multimedia, etc.), que no conozca la app | 2 | A, B, C |
| Responsable de un equipo | 1 | A, B, E |
| Persona que arma las reuniones (Programa) | 1 | D, E |
| Opcional: otro integrante | 1 | A, B, C |

Buscar personas que **no** hayan visto la app. Con una persona que ya la conoce, el resultado no sirve.

## 2. Reglas de la sesión

- Usan **su propio teléfono** o el Samsung de prueba, a elección. Se anota cuál.
- Se entra con una **cuenta de la organización ficticia** («Iglesia Demo Pasada»), nunca con datos reales. Las cuentas están en `pasada-creds.json` (no se imprimen ni se comparten).
- Quien conduce **no explica, no señala, no ayuda**. Solo lee la consigna y pide «pensá en voz alta».
- Si la persona se traba más de **2 minutos**, se anota fracaso y se pasa a la siguiente tarea.
- No se graba rostro ni voz salvo que la persona lo acepte antes. Se anotan citas literales a mano.
- Una sola vez por persona y tarea. Al final de cada tarea: «del 1 al 5, ¿qué tan fácil fue?».

## 3. Las cinco tareas

Cada tarea declara una hipótesis. Si la hipótesis se cumple, la tarea confirma la sospecha; si no, la sospecha era falsa y se anota igual.

### A. Responder una asignación (integrante)
- **Consigna:** «Te asignaron para el domingo y no podés ir. Avisalo.»
- **Termina cuando:** el puesto queda en «No puedo», con motivo, y se avisa a quien asignó.
- **Hipótesis:** se resuelve en 1 a 3 toques y sin ayuda. Riesgo: el motivo opcional, o no ver dónde.
- **Se observa:** si encuentra el botón desde Inicio, si entiende «No puedo», si pone motivo.

### B. Contestar «¿podés servir?» (integrante)
- **Consigna:** «El responsable te preguntó si podés servir el domingo 20 de diciembre. Contestale que sí, y además avisá que el 27 no podés.»
- **Termina cuando:** hay respuesta a la consulta y el 27 queda como ausencia.
- **Hipótesis:** la persona busca la pregunta en un lugar y no en otro, porque «Avisos» nombra dos pantallas, y duda entre «Disponible» y «No disponible».
- **Se observa:** por dónde entra (campana, pestaña, Inicio), cuánto tarda, y qué dice antes de tocar.

### C. Encontrar la letra de una canción (músico)
- **Consigna:** «Mañana ensayan «Tu fidelidad». Abrí la letra.»
- **Termina cuando:** ve la letra de esa canción.
- **Hipótesis:** necesita unos 4 toques y duda dónde buscar. Es lo que más usa un músico antes del ensayo.
- **Se observa:** el camino que elige, si pasa por «Más», si encuentra «Letra».

### D. Armar la reunión copiando la anterior (Programa)
- **Consigna:** «Armá la reunión del domingo 20 de diciembre a las 10:00 igual a la del domingo pasado, y publicala.»
- **Termina cuando:** reunión publicada, con fecha y hora correctas.
- **Hipótesis:** busca «Duplicar» y no lo encuentra (está al pie del editor), o crea una desde cero.
- **Se observa:** si duplica o repite a mano, si revisa fechas y personas copiadas, si entiende el aviso antes de publicar.

### E. Asignar a alguien a un puesto vacío (responsable o Programa)
- **Consigna:** «Para el domingo falta alguien en sonido. Asigná a Tomás Benítez.»
- **Termina cuando:** Tomás queda asignado al puesto.
- **Hipótesis:** el camino Crono → reunión → Personas/Puestos → puesto → persona (unos 4 a 5 toques) no es obvio.
- **Se observa:** dónde entra primero, si se pierde en la lista, si entiende el estado del puesto.

> Antes de la primera sesión, quien conduce comprueba que la organización de demostración tenga esas reuniones, personas y consultas cargadas. No se asume: se verifica y se anota qué faltaba.

## 4. Hoja de registro (una por persona)

Persona: ____ · Perfil: ____ · Teléfono: ____ · Fecha: ____

| Tarea | ¿Terminó solo? (sí / con ayuda / no) | Tiempo | Toques de más | Dudas y vueltas atrás | Cita literal | Facilidad (1-5) |
| --- | --- | --- | --- | --- | --- | --- |
| A | | | | | | |
| B | | | | | | |
| C | | | | | | |
| D | | | | | | |
| E | | | | | | |

Al final, tres preguntas abiertas: «¿Qué fue lo más confuso?», «¿Qué esperabas encontrar y no estaba?», «¿Lo usarías cada semana? ¿Para qué?».

## 5. Cómo se lee el resultado

- **Gravedad de cada problema:** 1 = molestia, 2 = demora, 3 = no pudo terminar, 4 = lo habría llevado a dejar la app.
- **Regla de decisión:** una tarea que fracasa (gravedad 3 o 4) en 2 de 3 personas se arregla **antes** de construir algo nuevo.
- **Qué no se concluye:** con 3 a 5 personas no se mide un porcentaje. Se buscan problemas repetidos, no estadísticas.
- **Informe:** al terminar, un resumen en [Crono-Docu: informes](https://github.com/damianjure/Crono-Docu/blob/main/informes) con la tabla de tareas, los problemas ordenados por gravedad y repetición, y las decisiones. Los hallazgos nuevos se agregan a [PENDIENTES.md](../PENDIENTES.md) con su origen.

## 6. Preparación

- [ ] Verificar la organización de demostración: reuniones, consulta de disponibilidad abierta, canción con letra, puesto vacío.
- [ ] Probar las cinco tareas una vez quien conduce, para saber el camino y el tiempo esperados.
- [ ] Probar el teléfono: red, instalación o navegador, sesión.
- [ ] Imprimir esta hoja y la de registro; tener lapicera.
- [ ] Elegir el lugar: tranquilo, sin ensayo ni culto cerca.
