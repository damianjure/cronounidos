# Armar la reunión — tanda 6 (cierre), 13/12/2026

Probado contra la base local con datos ficticios, a 360 px, sobre `main` con las tandas 1-5 y el PR #424. La medición se hizo sin cambiar nada; el propietario aprobó después cinco propuestas (ver «Aplicado»).

## Resultado

- **Los recorridos funcionan:** reunión habitual, «Copiar la anterior», «Duplicar», carga de quienes dijeron «puedo», publicar y mover la fecha; en una iglesia vacía: roles, personas, plantilla de ejemplo y primera reunión publicada. Sin errores de página ni desborde horizontal.
- **Permisos por rol:** Admin y Coordinación crean y editan; Pastor e integrantes no; responsables de equipo crean reuniones de equipo y ven «Personas» de la general, no el editor.
- **Toques** (desde Inicio, reunión habitual): 5 hasta el borrador, 3 desde «¿Desde dónde?» (meta: 3 o menos). Primera reunión con plantilla: 8 hasta publicada, desde la tarjeta de Inicio.

## Aplicado (13/12/2026, aprobado por el propietario)

1. Roles guardados → «Cargar personas».
2. Primera reunión sin plantillas → «Ejemplo «Culto dominical»», y al guardar vuelve a «Nueva reunión».
3. 12 px bajo el título en Cargar personas, Roles, Nueva plantilla y Nueva reunión.
4. «¿Cuándo?»: «Al crear se suman quienes ya dijeron «puedo» ese día.».
5. Reunión publicada: 12 px bajo el título y 16 antes de las pestañas.

Las tablas de abajo describen lo que se midió antes de esos cambios.

## Aire fuera de regla (antes de aplicar)

| Pantalla | Hueco | Hoy | Debe |
|---|---|---|---|
| Nueva reunión | título → pregunta | 24 | 12 |
| Nueva reunión, con «General / De mi equipo» | pastillas → pregunta | 24 | 16 |
| Cargar personas, Roles, Nueva plantilla | título → formulario | 16 | 12 |
| Reunión publicada, «Personas» | título → tarjeta azul | 24 | 12 |
| Reunión publicada, «Programa» | título → tarjeta azul | 16 | 12 |
| Reunión publicada | alrededor de las pestañas | 12 | 16 |

El «0» que la medición marcó en el editor no se ve en pantalla (los bloques quedan separados): no es un defecto.

## Defectos visibles (sin arreglar)

1. «¿Cuándo?» dice «No hay respuestas para esa fecha.» y después carga a 2 personas que habían dicho «puedo».
2. «Faltan Guitarra», «Faltan Operador FOH»: el verbo no concuerda cuando falta uno solo.
3. El aviso «Borrador creado» tapa el título.
4. Tras «Guardar 6 roles» la pantalla queda con «Guardar 0 roles» apagado y sin salida clara al paso siguiente.
5. Iglesia vacía: la tarjeta no ofrece la plantilla de ejemplo; «Armar la reunión» solo da «En blanco» y «Reunión habitual» si no se pasó antes por Ajustes.
6. «Copiar la anterior» ordena por fecha e incluye reuniones futuras, que aparecen primero.

A confirmar: «Equipos listos 0 de 3» en Inicio cuando al crear se eligió un solo equipo (la plantilla traía puestos de otro).

## Observaciones de la revisión de la tanda 4

De esas líneas solo quedaron ID y lugar; el veredicto sale de leer el código.

| ID | Veredicto |
|---|---|
| R2-001, R3-003 | No son problema: Enter avanza de paso, como se diseñó |
| R2-002, R4-001 | No afectan la carga (busca por fecha y equipo); riesgo de bloqueo despreciable |
| R2-003 | Menor: «Copiar la anterior» mira solo 200 reuniones |
| R2-004 | Real: el README decía «Sin construir»; corregido |
| R3-001, R3-002 | Reales, menores: al copiar o repetir no se avisa que la habitual ya está creada ese día |
| R3-004 | Real, menor: la hora de una habitual elegida queda al cambiar a «En blanco» o «Plantilla» |

## Pruebas automáticas

- **E2E con sesión sobre `main` con la tanda 5:** 185 pasaron, 0 fallaron, 21 salteadas. La limpieza final falló por 2 filas huérfanas que dejaron los datos de este recorrido (el script de datos de prueba no borraba `private.auto_loaded`, corregido); borradas, la limpieza terminó bien.
- **Corrida previa (tandas 1-4 y #424):** 182 pasaron y 3 fallaron por pruebas viejas tras cambios aprobados (menú de duplicar y detalle de actividad); actualizadas.

## Sin cubrir

Prueba en un celular real. Escritorio. El tema oscuro se revisó a ojo sobre capturas de cada flujo, sin medir contraste.
