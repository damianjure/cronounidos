# Recorrido por equipo: Media, Música y Sonido (19/12/2026)

App real con base local y datos ficticios, pantalla de celular (360 px). Nueve testers a ciegas, tres por equipo, cada uno juzgando la vista de integrante y la de responsable. Los testers miraron capturas; no tocaron la app. Los hallazgos marcados «comprobado» se verificaron aparte en la app, la base o el código. No se cambió código.

## Notas

| Equipo | Integrante | Responsable |
| --- | --- | --- |
| Media | 6 · 6 · 6 | 6 · 6 · 6 |
| Música | 6 · 6 · 6 | 7 · 7 · 7 |
| Sonido | 6 · 6 · 6 | 6 · 5 · 5 |

## Hallazgos por gravedad

### Graves

1. **Las indicaciones del equipo casi no llegan (comprobado).** El servidor entrega a Sonido «Headset del predicador; atril como respaldo», pero la pestaña En vivo no la muestra. Aparece solo en «Pantalla completa», mientras la actividad es la que sigue; cuando la actividad empieza, desaparece. Causa: `live-console.tsx:1176` solo pinta las indicaciones de la actividad siguiente. Contradice DECISIONS (línea 134): «En el vivo cada persona ve la general y la de su área».
2. **La indicación general tampoco llega al integrante (comprobado).** «Cerrar la prueba a las 09:30 en punto» la recibe Programa; Sonido, streaming y voz reciben vacío. Misma contradicción con la línea 134.
3. **«Te toca» no aparece cuando te está tocando (comprobado).** Solo mira actividades pendientes (`now-next.ts`). Durante la Alabanza, al operador de sonido le anuncia la Predicación y a la voz no le muestra nada. Lo señalaron testers de Música y Sonido.
4. **Notas que mandan a un lugar sin acceso (comprobado).** «Ver la lista de canales en el material»: Sonido y streaming no tienen Material, y la dirección directa responde «El material de Multimedia lo ven Multimedia, Coordinación y Admin». Lo señalaron los tres testers de Sonido. El texto de la nota es de prueba; la falta de un lugar para material de Sonido es real.

### Medios

5. **«0 asignados visibles a esta actividad» (comprobado).** Al abrir una actividad propia parece que no hay nadie. Lo señalaron testers de los tres equipos.
6. **Hora equivocada en «Te toca» (comprobado).** Dice 08:45, el inicio de la reunión, aunque streaming empieza 09:30 y la voz 10:05.
7. **Avisos iguales (comprobado).** Sale uno por actividad, sin nombrarla: el operador de sonido tiene 4 iguales para la misma reunión. Las dos reuniones de prueba aumentan la cantidad, pero no son la causa.
8. **La nota personal queda lejos (comprobado).** «Iniciar la transmisión a las 09:50…» está en Responder, no en la reunión ni en el vivo.
9. **La nota al equipo no llega a quien no confirmó.** «Ensayamos el jueves 20 h» aparece en las capturas de la voz y no en las del teclado, que está pendiente. Es una regla registrada (DECISIONS, línea 729): decidir si conviene.

### Menores

10. Estados que se contradicen: «Armando · 3 de 3» junto a «Cobertura completa». «Armando» espera que el responsable marque «Listo», y no se entiende.
11. Lenguaje de sistema: «Solapamientos», «Cobertura parcial», «Registrar excepción con motivo».
12. «General / Mi equipo / Mi programa» se ven casi iguales.
13. «Quiénes intervienen» dice «Persona asignada» sin nombre al integrante.

## Por equipo

### Media
- **Integrante:** Proyección tiene su material. Streaming no: sus datos quedan en la nota personal de Responder.
- **Responsable:** ve rápido quién confirmó. No abre las indicaciones de actividades de otros equipos. Personas es larga.

### Música
- **Integrante:** es el equipo mejor servido en la previa, con setlist, letra, acordes y enlaces. El día del vivo no llega a los acordes desde En vivo. La ficha de canción muestra botones de editar a quien solo quiere leer.
- **Responsable:** la mejor nota. «4 de 5 confirmados · Falta Teclado» responde lo que necesita. Falta recordarle a esa persona desde ahí.

### Sonido
- **Integrante:** sabe cuándo, pero no qué preparar: no hay canales ni micrófonos, y sus indicaciones no se ven.
- **Responsable:** ve quién viene. Avisar al equipo existe («Notas y pedidos»), pero está dentro de «Más» y dos de los tres testers no lo reconocieron como la forma de hacerlo.

## Lo que funciona
- En vivo se entiende de un vistazo y se actualiza solo: lo mejor para los tres equipos.
- Confirmar asistencia es fácil.
- El resumen de Personas responde «quién falta».

## Lo que dijo un solo tester
- Un contacto del responsable a mano (Sonido).
- Agrandar la letra de los acordes (Música).
- El botón «Ya no puedo» es fácil de tocar sin querer (Sonido).

## Medición contra DESIGN.md
Seis pantallas distintas, en claro y oscuro (Inicio con dos cuentas):
- Inicio, Avisos, Programa y Personas: sin fallas.
- En vivo: dos títulos en 20 px que no cumplen la regla de títulos.
- Setlist del responsable: seis canciones con su formulario abierto a la vez.

## No cuenta como falla de la app
Viene de los datos de prueba: «Voz por elegir», dos reuniones llamadas Domingo, horas corridas en la reunión en vivo, notas repetidas en ambas reuniones y gente confirmada sin haber tocado nada.

## Sin comprobar
- La llegada real de correos: existen los de asignación, pero el envío está apagado en local.
- Un celular físico.
- Si un integrante puede guardar cambios de tono en el setlist; los selectores se le muestran.
