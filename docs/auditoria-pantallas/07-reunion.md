# La reunión (`/cronograma/[id]/ver`) — revisión (04/12/2026)

**Probada en la app el 04/12/2026** (datos locales ficticios). Sigue siendo parcial: ver «Sin probar». Propuesta; no se cambió código.

## 0. Resultado en la app

### Estándar y medidas
- Contraste claro y oscuro: sin fallas. Sin desborde a 360, 768 y 1280.
- Aire: cabecera → pestañas 24 (va 16); tarjeta → tarjeta 24 (va 8).
- Etiqueta «Mi equipo» de 30 px (va 24).
- «Compartir» queda solo en una línea; los filtros se parten en dos renglones a 360.
- A 1280 la fecha sale dos veces.
- En la pestaña Personas el pliegue dice «Cómo se actualizan los puestos y su cobertura» (va «Cómo funciona»).

### Flujo
- «‹» respeta Inicio, Calendario y Cronograma.
- Las pestañas Personas, editor («Programa» de quien edita) y En vivo no tienen «‹».
- Confirmado: las tareas solo aparecen con el filtro «Mi equipo» o «Mi programa».
- Confirmado: «⋮» tiene PDF y WhatsApp, aparte del botón «Compartir».
- Los tres filtros funcionan; no cambian la dirección.

### Por rol
| Rol | Publicada | Cancelada | Finalizada | Borrador de equipo |
|---|---|---|---|---|
| Admin | Editar, Compartir, En vivo, Cierre | En vivo y Cierre | igual, sin Editar | ve Música y Sonido |
| Coordinación | igual que Admin | igual | igual | no ve ninguno |
| Responsable de Música | Te toca, Compartir, En vivo | sin En vivo | con Cierre | edita el suyo; no ve Sonido |
| Integrante | Te toca, En vivo; sin Personas ni Compartir | solo Preparar | con Cierre | ve el de Música; no el de Sonido |
| Pastor | como Integrante | solo Preparar | con Cierre | no ve ninguno |

Integrante que entra por enlace al editor o a Compartir: «No encontramos esta reunión». Ningún enlace visible desde la reunión terminó en eso.

Dudas para el propietario: ¿tiene sentido «En vivo» y «Cierre» en una cancelada? ¿Coordinación no debe ver borradores de equipo? El botón del Responsable todavía dice «Editar el ensayo».

### Sin probar
«Me encargo» y «Terminar»; PDF, WhatsApp e impresión; contenido de En vivo y Cierre; responder el turno desde acá; aire y contraste con roles distintos de Admin.

## 1. Fallas que se ven en el código

1. **«‹ Cronograma» aunque vengas de otro lado.** Solo Inicio y Calendario avisan el origen (`?volver=`). Desde Notificaciones, Puestos, Canciones, Mi servicio y Cierre vuelve a Cronograma.
2. **El origen se pierde al moverse dentro.** La pestaña «Programa» y las acciones de tareas redirigen sin `?volver=`.
3. **La fecha sale dos veces:** bajo el título y otra vez encima de las pestañas.
4. **«Editar cronograma» está dos veces** para quien edita: el botón y la pestaña «Programa», que figura como actual pero lleva al editor.
5. **Compartir en dos lugares:** «Compartir» (PDF) arriba de las pestañas y «Compartir por WhatsApp» dentro de «⋯».
6. **Las tareas están escondidas:** «Me encargo» y «Terminar» solo aparecen al filtrar por «Mi equipo» o «Mi programa».
7. **Aviso sin salida (caso borde):** una reunión finalizada o cancelada con borrador pendiente dice «Podés revisarlos desde Editar cronograma», y ese botón no está.

## 2. Flujo

| Entra desde | Vuelve a | ¿Bien? |
|---|---|---|
| Inicio (tarjeta, próximas, fechas) | Inicio | sí |
| Calendario | Calendario, en su mes | sí |
| Cronograma (lista) | Cronograma | sí |
| Notificaciones | Cronograma | no |
| Puestos (matriz) | Cronograma | no |
| Canciones, Mi servicio, Cierre | Cronograma | no |
| Enlace del calendario del teléfono | Cronograma | aceptable |

**Nombres:** la misma cosa se llama «Cronograma» (título de la tarjeta, botón), «Programa» (pestaña, «Compartir programa») y «Vista del cronograma» (pestaña del navegador). En Compartir, la vuelta dice «Volver al cronograma» en vez de «‹ …».

## 3. Permisos (según el código; sin probar)

- Editar: quien edita reuniones, salvo finalizada o cancelada. El Responsable edita su reunión de equipo si no está cerrada.
- «En vivo»: publicada y no cancelada, o quien planifica. «Cierre»: quien planifica, o finalizada.
- «Personas»: quien arma equipos o planifica.
- Compartir: permiso propio y reunión publicada; la página vuelve a comprobarlo y devuelve «no encontrado».

## 4. Boceto propuesto

```
‹ (de donde vine)
Culto del domingo                [Editar]  [⋯]
13/12 · Publicada

(Te toca: solo si tenés un turno sin responder)

Preparar | En vivo | Cierre
Programa | Personas | Música

Ver: [General] [Mi equipo] [Mi programa]
… actividades …

Tareas de la reunión (N)          ← siempre, no solo al filtrar
Contenido por equipo
Notas entre equipos
```

«⋯» reúne PDF, WhatsApp e imprimir.

## 5. Textos

| Antes | Después |
|---|---|
| «13/12/2026 · Publicado · Modo consulta» + fecha repetida | «13/12 · Publicada» |
| «Borrador · No publicado» | «Borrador» |
| «Hay cambios sin publicar. Podés revisarlos desde Editar cronograma.» | «Hay cambios sin publicar.» |
| «Filtro activo: Mi equipo. 3 actividades quedan plegadas en una línea para conservar el orden.» + «Volver a General» | Se borra: el filtro marcado ya lo dice |
| «Ver actividades» | «Ver» |
| «Editar cronograma» | «Editar» |
| Título «Cronograma» sobre la lista | Se borra (lo dice la pestaña «Programa») |
