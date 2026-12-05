# Puestos (`/cobertura` y `/cobertura/personas`) — revisión (04/12/2026)

**Probada en la app el 04/12/2026** (datos locales ficticios). Sigue siendo parcial: ver «Sin probar». Propuesta; no se cambió código.

## 0. Resultado en la app

### Estándar y medidas
- Contraste claro y oscuro: sin fallas. Sin desborde a 360, 768 y 1280.
- Aire: tarjeta del resumen → lista 24 en un tramo; en Personas hay bloques pegados (0 px).
- Personas: «No hay puestos vacíos.» está suelto, fuera del estado vacío estándar.

### Flujo
- **Falla confirmada:** al Responsable, «Para atender» le muestra «No encontramos esta reunión».
- A Admin, «Para atender» lo lleva al editor, sin «‹».
- «Ver cronograma» abre la reunión sin «‹».
- Admin entra con un ensayo «Sin puestos requeridos» elegido, no con la reunión que pide atención.
- La reunión elegida se pierde al recargar.
- El nombre de la reunión sale dos veces y el selector lo corta.

### Por rol
| Rol | Puestos | Personas |
|---|---|---|
| Admin | 2 reuniones, 4 puestos | sí |
| Coordinación | 1 reunión | sí |
| Responsable de Música | «de tu equipo» | «No encontramos esta página» (sin pestaña) |
| Integrante y Pastor | «No encontramos esta página» (sin pestaña) | igual |

Mes sin reuniones: dice «No hay reuniones en este mes.» sin ninguna acción.

### Sin probar
Asignar desde Personas (no había puestos vacíos); más de 5 reuniones en «Para atender»; más de 30 puestos vacíos; aire y contraste con roles distintos de Admin.

## 1. Fallas que se ven en el código

1. **«Para atender» puede terminar en «No encontramos esta reunión».** Cada fila abre el editor (`/cronograma/[id]`), que solo admite a quien edita reuniones. El Responsable de equipo ve Puestos (con lo suyo) y no edita. **Confirmado en pantalla** (04/12/2026, Responsable de Música, datos locales).
2. **Asignar desde «Personas» te saca de Cobertura:** después de asignar vas a `/cronograma/[id]/puestos`, sin vuelta al mes.
3. **«Para atender» muestra como máximo 5** y no avisa que hay más.
4. **Mensajes que pueden contradecirse:** sin puestos requeridos dice «Sin puestos requeridos», «0 de 0 puestos» y «Todo confirmado.»
5. **«Usá la cobertura por equipo»** (más de 30 puestos vacíos) nombra una vista que no existe con ese nombre.

## 2. Flujo

- **Se entra** solo por las pestañas de Calendario (Calendario | Puestos | Personas). No hay otros enlaces.
- **De dónde sale cada dato:** `calendar_overview` (reuniones), `coverage_matrix` (puestos), `participant_coverage` (participantes), `coverage_scope` (toda la reunión o solo tu equipo).
- **Se sale a:** el editor («Para atender»), la vista de la reunión (columnas y «Ver cronograma», que vuelve a «‹ Cronograma» y no acá).
- **Nombres:** el menú dice «Calendario», el título de estas dos pestañas dice «Cobertura» y la pestaña, «Puestos». El título cambia al pasar de pestaña.

**Repetido**

- El porcentaje y lo que falta salen en el resumen, en «Para atender», en la tarjeta de la reunión y en el calendario del mes.
- Los puestos se asignan en tres lugares: Cobertura › Personas, la reunión › Puestos y la reunión › Personas.
- El nombre de la reunión aparece en el selector y otra vez debajo (Personas) o como título de la tarjeta (Puestos).

## 3. Permisos (según el código; sin probar)

| Quién | Puestos | Personas |
|---|---|---|
| Admin, Coordinación, Producción | toda la reunión | sí |
| Responsable de equipo | solo su equipo | no se muestra la pestaña |
| Resto | «no encontrado» (la pestaña no se muestra) | igual |

## 4. Boceto propuesto

```
Calendario
[Calendario] [Puestos] [Personas]
‹  diciembre 2026  ›

60 % confirmado        Falta 1 crítico
6 de 10 puestos · 2 sin responder · 1 no puede

Para atender (7)
 DOM 13  Culto            Faltan 3  ›
 … 5 filas
 Ver las 7                            ›

Reunión [▾]
 Sonido · Consola     0/1  Crítico
▸ Cómo funciona
```

La fila de «Para atender» abre la reunión en **Puestos** para quien asigna, y la vista de la reunión para quien no.

## 5. Textos

| Antes | Después |
|---|---|
| Título «Cobertura» | «Calendario» (igual que el menú) |
| «Sin puestos requeridos» + «0 de 0 puestos» + «Todo confirmado.» | «Sin puestos requeridos» |
| «Se actualiza al elegir otra reunión.» | Se borra |
| Nombre de la reunión debajo del selector | Se borra |
| «Cómo se calcula» | «Cómo funciona» |
| «Los opcionales no cuentan en el denominador. Un crítico pendiente impide el verde, aunque el porcentaje sea alto. No se muestran nombres ni notas privadas.» | «Los opcionales no cuentan. Con un crítico pendiente no hay verde.» |
| «Usá la cobertura por equipo para ver el resto.» | «Abrí la reunión para ver el resto.» |
| «Ver cronograma» | «Abrir reunión» |
