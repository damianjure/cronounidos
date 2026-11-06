# Auditoría UX/UI de capturas — Crono US

**Fecha:** 05/11/2026
**Alcance:** análisis visual de 12 capturas aportadas por el propietario; no se recorrió la aplicación ni se probaron interacciones durante esta auditoría.
**Skill aplicada:** `dashboard-ux-ui-reviewer` (skill local). Se evaluaron claridad, jerarquía, layout, navegación, formularios, estados, consistencia, responsive y accesibilidad visible. `gentle-design` se leyó como referencia del flujo de diseño, pero no se crearon artboards; `impeccable` no se ejecutó.

## Diagnóstico general

Crono US tiene una base visual sobria y una arquitectura de navegación fácil de entender: Reuniones, Gente, Música y Cuenta. El tono rioplatense también resulta cercano al uso esperado. En las capturas, el principal margen de mejora es operacional: varias pantallas vacías informan que no hay datos, pero no siempre priorizan el siguiente paso; el onboarding está repartido entre Inicio, Personas, Disponibilidad y Administración; y ciertos controles compiten por atención.

La captura de Diagnóstico aparece en tema claro mientras la mayoría muestra tema oscuro. El proyecto contempla temas claro, oscuro y sistema, así que esto **no se considera un defecto confirmado**; conviene verificar que sea un cambio de tema intencional y que ambas variantes compartan los mismos tokens y componentes.

La revisión es solo de lo visible en capturas. No permite confirmar comportamiento responsive fuera de los tamaños mostrados, foco/teclado, lector de pantalla, validaciones dinámicas, ni el comportamiento real de datos y permisos.

## Problemas críticos

1. **Los estados vacíos no siempre conducen a una acción clara**
   - **Impacto:** Canciones, Cronograma, Calendario, Disponibilidad y Avisos muestran poco contenido y mucho espacio libre. En algunos casos hay acciones duplicadas o falta explicar qué destraba el flujo.
   - **Solución:** aplicar un patrón consistente con qué falta, por qué importa y una acción primaria. Ofrecer una secundaria solo cuando exista una alternativa real.
   - **Prioridad:** Alta.

2. **El onboarding está fragmentado**
   - **Impacto:** Inicio muestra un próximo paso y una lista de primeros pasos; vincular la cuenta, cargar personas, definir equipos y crear la primera reunión aparecen en distintas áreas.
   - **Solución:** definir una secuencia de activación única y enlazar cada paso directamente con su tarea: cargar personas, definir equipos/funciones, vincular la cuenta y crear la primera reunión. No repetir pasos entre el panel de inicio y otras pantallas.
   - **Prioridad:** Alta.

3. **La jerarquía de acciones varía entre pantallas**
   - **Impacto:** varios botones celestes parecen primarios aunque sus consecuencias e importancia difieren. En Cronograma y Canciones hay más de una entrada a la misma acción.
   - **Solución:** normalizar acciones primarias, secundarias y enlaces; mantener una acción primaria por contexto y eliminar duplicados.
   - **Prioridad:** Alta.

## Problemas medios

1. **Borde punteado demasiado frecuente**
   - En las capturas aparece en sesión cerrada y varios estados vacíos. Si el borde representa una zona de carga/inserción, reservarlo para ese significado; para mensajes informativos usar superficies ordinarias.

2. **Baja densidad de información en pantallas de escritorio**
   - Cronograma, Calendario y Canciones dejan grandes zonas sin uso. Usar mejor el ancho disponible con resúmenes relevantes o una columna de acciones, sin llenar espacio con datos decorativos.

3. **Administración agrupa tareas distintas en una página extensa**
   - Solicitudes, invitaciones, cuentas vinculadas y permisos son tareas relacionadas pero diferentes. Conviene darles secciones o navegación secundaria explícita y orientar primero a las solicitudes pendientes.

4. **Calendario muestra cobertura, pero no una decisión siguiente**
   - La leyenda es pequeña y la captura no muestra cómo pasar de un déficit a una acción. Hacer visible reunión, puesto faltante y paso siguiente cuando haya déficit; no depender solo de color.

5. **Disponibilidad puede quedar bloqueada si falta vínculo**
   - La pantalla informa que la cuenta no está vinculada y ofrece elegir persona. Aclarar qué hacer si no existe una persona elegible —crear/pedir el vínculo o contactar administración— sin sugerir que el usuario se conceda permisos a sí mismo.

6. **Login y sesión cerrada tienen variantes de composición**
   - Las dos capturas de salida muestran composiciones distintas. Verificar cuál es la versión vigente y mantener un patrón consistente para título, explicación, ingreso y retorno a agenda.

## Mejoras visuales menores

- Aumentar contraste o tamaño de algunas leyendas y ayudas secundarias en las capturas oscuras.
- Reducir la escala de títulos en pantallas utilitarias cuando compita con la acción principal.
- Normalizar alturas, radios y jerarquía visual de botones y controles.
- Usar íconos para aclarar estados, no como decoración; acompañar siempre con texto cuando el significado sea importante.
- Compactar navegación secundaria de Diagnóstico si las opciones siguen siendo comprensibles y accesibles.

## Recomendaciones de layout

- **Inicio:** convertir el área de “Primeros pasos” en un progreso de configuración breve, ordenado y accionable; hacer que “Preparar una reunión” no compita con un segundo recorrido de onboarding.
- **Cronograma:** unificar búsqueda, filtros y creación en una barra de herramientas; el estado vacío debería tener una sola CTA dominante.
- **Calendario:** en desktop, evaluar una columna auxiliar para cobertura, reuniones próximas y acciones necesarias.
- **Administración:** priorizar solicitudes pendientes y separar invitaciones, cuentas y permisos en secciones reconocibles.
- **Canciones:** mientras no haya datos, hacer que el alta sea el foco; búsqueda y filtros pueden ocultarse o presentarse como secundarios hasta que tengan utilidad.

## Revisión de formularios

- Las capturas muestran labels visibles y marcas de obligatoriedad en el formulario de invitación.
- No se puede determinar por capturas si existen errores en línea, carga, éxito o persistencia. Verificar estados por campo, resumen del envío y confirmación posterior.
- “Revisar invitación…” puede ser ambiguo; probar copy que explique el próximo resultado, por ejemplo “Revisar y enviar invitación”, si coincide con el flujo real.

## Revisión de tablas

No hay tablas pobladas visibles; no se evalúan columnas, ordenamiento ni acciones por fila. Cuando se auditen con datos, revisar que Cronograma, Personas, Canciones y Administración muestren primero los campos necesarios para decidir, con filtros y acciones contextuales.

## Estados a verificar en la app

- **Loading:** skeleton o indicador estable para calendario y listas.
- **Empty:** explicación y acción primaria contextual.
- **Error:** mensaje específico para fallo de guardado, invitación, publicación o permisos.
- **Success:** confirmación breve de cambios importantes.
- **Disabled:** razón visible y condición para volver a habilitar.
- **Cobertura:** texto/ícono además del color.

## Tareas concretas para desarrollo

### Alta prioridad

- [ ] Unificar el patrón de estados vacíos y asegurar una CTA primaria por pantalla.
- [ ] Consolidar el onboarding de Inicio en una secuencia única sin duplicaciones.
- [ ] Definir y aplicar jerarquía consistente de acciones primarias/secundarias/enlaces.
- [ ] Verificar en la aplicación las dos variantes de tema de las capturas y su consistencia de tokens.

### Media prioridad

- [ ] Hacer que el Calendario convierta problemas de cobertura en acciones explícitas.
- [ ] Simplificar el estado vacío de Cronograma y resolver duplicación de entradas de creación.
- [ ] Separar las tareas de Administración en secciones claras y priorizar pendientes.
- [ ] Explicar cómo resolver el vínculo de Disponibilidad si no hay una persona elegible.
- [ ] Confirmar una composición única y actual para sesión cerrada.
- [ ] Revisar layout y densidad desktop en Canciones, Cronograma y Calendario.

### Baja prioridad

- [ ] Afinar contraste de texto auxiliar en tema oscuro.
- [ ] Revisar escala tipográfica en pantallas utilitarias.
- [ ] Reservar bordes punteados para un significado de interacción consistente.
- [ ] Verificar foco, teclado y lectores de pantalla en los flujos mostrados.

## Veredicto

No hay evidencia en estas capturas que justifique rediseñar toda la aplicación. La dirección visual es sobria y la navegación tiene una estructura entendible. Recomiendo mejoras parciales enfocadas en estados vacíos, activación, jerarquía de acciones y administración. Antes de convertir los puntos en defectos confirmados, validar los flujos en la versión actual y en ambos temas: las capturas por sí solas no demuestran el comportamiento.
