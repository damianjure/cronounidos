# Sugerencias de arquitectura L1/L2/L3 — respuesta conservada

Fecha de la respuesta: 23/10/2026. Se conserva a pedido del propietario. Es una propuesta documental, no navegación implementada ni autorización de despliegue. El user flow posterior usa esta agrupación propuesta sobre las operaciones existentes.

---

**Yo tomaría la claridad de navegación de los competidores, no sus catálogos de funciones.** Tu fortaleza es conectar **planificación → personas → confirmación → ejecución → evaluación**, sobre una misma reunión.

Haría estos **6 cambios**, en este orden.

## 1. Convertir Inicio en «Mi espacio»

**Qué tomaría:** la entrada personal de Planning Center: My Schedule reúne compromisos, respuestas y disponibilidad. [Referencia](https://help.planningcenter.com/en/142874-manage-your-schedule.html).

### Cambio propuesto
```text
L1 Mi espacio
├── L2 Mis asignaciones
│   └── L3 Reunión → responder / consultar
├── L2 Mi disponibilidad
├── L2 Mis avisos
└── L2 Mi feedback
```

**Por qué en Crono:** hoy esas tareas están repartidas entre Inicio, Confirmaciones, Disponibilidad, Avisos y Feedback. Para un integrante, la primera pregunta no suele ser “¿en qué módulo entro?”, sino **“¿qué tengo que hacer?”**.

**Qué conservaría:** Confirmaciones seguiría teniendo un acceso propio para quienes coordinan equipos. Responder mis asignaciones y gestionar las de otros son tareas distintas.

**Alcance:** principalmente reorganización de accesos existentes, no una nueva funcionalidad.

## 2. Llamar «Reuniones» al L1 y reservar «Cronograma» para el programa

**Qué tomaría:** la distinción de los competidores entre el contenedor —servicio o plan— y su orden interno.

### Hoy
**Cronograma → reunión → Ver cronograma**

### Propuesto
```text
L1 Reuniones
├── L2 Próximas
├── L2 Historial
└── L2 Reunión seleccionada
    └── L3 Programa
```

Próximas e Historial serían vistas del listado, no módulos independientes.

**Por qué en Crono:** tu reunión contiene bastante más que un cronograma: puestos, responsables, recursos, publicación, ejecución y resultados. El nombre actual usa la misma idea para **la colección de reuniones y el programa de una reunión**.

**Justificación concreta:** “Abrir una reunión y consultar su programa” describe mejor el modelo que “abrir un cronograma y ver su cronograma”.

**Qué no cambiaría:** las entidades, las URLs necesariamente ni la separación entre borrador y publicado.

## 3. Darle a cada reunión una navegación estable por tareas

**Qué tomaría:** las secciones internas de servicio de WorshipTools y la referencia histórica de Tecnoiglesia. WorshipTools documenta Order, People, Rehearse y Charts dentro del servicio. [Referencia](https://www.worshiptools.com/en-us/docs/89-pl-services).

**No copiaría esas etiquetas literalmente.** Las adaptaría a tu operación:

```text
L1 Reuniones
└── L2 Reunión seleccionada
    ├── L3 Programa
    ├── L3 Equipo y cobertura
    ├── L3 Recursos
    └── L3 En vivo
```

### Qué resolvería cada sección

| Sección | Pregunta que responde |
|---|---|
| **Programa** | ¿Qué sucede y cuándo? |
| **Equipo y cobertura** | ¿Quién participa y qué puestos faltan cubrir? |
| **Recursos** | ¿Qué materiales están asociados a esta reunión? |
| **En vivo** | ¿Qué está pasando y qué sigue? |

**Por qué en Crono:** actualmente esas tareas se alcanzan mediante distintos enlaces y pantallas. Una navegación estable permitiría cambiar de tarea **sin perder la reunión seleccionada**.

**Dos límites importantes:**

- **Editar** seguiría siendo una acción explícita; entrar en Programa no debería abrir directamente el editor.
- Recursos mostraría asociaciones existentes, **no otra biblioteca ni copias de archivos**.

Y no pondría “Notas” como pestaña general por imitación: tus notas tienen distintos contextos y permisos. Sacarlas de ahí podría volverlas ambiguas o exponerlas indebidamente.

## 4. Hacer visible «Bibliotecas», no solamente «Canciones»

**Qué tomaría:** la separación que hacen Planning Center y WorshipTools entre contenido reutilizable y contenido de un servicio.

### Cambio propuesto
```text
L1 Bibliotecas
├── L2 Canciones
├── L2 Anuncios
├── L2 Mensajes y series
└── L2 Recursos
    └── L3 Registro y gestión autorizada
```

**Por qué en Crono:** ya tenés esos contenidos normalizados, pero su administración está escondida bajo **Cronograma → Contenidos**. Eso hace parecer que pertenecen al cronograma que uno está preparando, cuando sirven para muchas reuniones.

**Por qué no pondría “Música” como gran módulo:** reduciría la identidad de Crono hacia una aplicación de alabanza. Tu fortaleza incluye predicación, multimedia, anuncios y coordinación de distintos equipos.

**Qué dejaría fuera de Bibliotecas:** Tipos y plantillas seguiría vinculado a Reuniones, porque configura cómo se prepara una reunión.

**Permisos:** hacer visible una biblioteca no otorgaría acceso global a sus contenidos.

## 5. Mantener Confirmaciones, pero separar claramente «lo mío» de «lo que coordino»

**Qué tomaría:** Planning Center distingue los equipos propios dentro del plan y prioriza su consulta. [Referencia](https://help.planningcenter.com/en/139396-individual-plan-page-overview.html).

### Cambio propuesto
- **Mi espacio → Mis asignaciones:** responder lo propio.
- **Confirmaciones → reunión → equipo → puestos y respuestas:** coordinar lo autorizado.

**Por qué en Crono:** tu cálculo de cobertura es una fortaleza real. No lo diluiría dentro de una pantalla personal ni lo reemplazaría por una lista de personas con tildes.

En la coordinación mantendría visibles estas diferencias:

- **Vacante:** falta asignar.
- **Pendiente:** alguien fue asignado, pero no respondió.
- **Confirmado:** aceptó.
- **No disponible:** requiere revisión o reemplazo.

**Qué no haría:** llamar “Listos” a quienes confirmaron. **Aceptar una asignación no demuestra preparación técnica ni presencia efectiva.**

Esto también preserva la diferencia con los futuros estados operativos del roadmap v2.

## 6. Sacar Configuración del centro del trabajo y mantener Administración localizable

**Cambio propuesto:**

- **Configuración:** acceso fijo secundario, por ejemplo al pie del lateral.
- **Administración:** acceso secundario identificado, solo para autorizados.
- Dentro de Administración: **Accesos, Reportes y Feedback del equipo**, enlazando a sus destinos existentes.

**Por qué en Crono:** cambiar el tema o instalar la PWA no tiene la misma frecuencia ni urgencia que preparar una reunión o resolver una vacante.

Esto permite incorporar Bibliotecas sin seguir agrandando el menú principal.

**Condición:** secundario no significa escondido en un menú difícil de encontrar. Tampoco mezclaría preferencias personales con gestión de cuentas y permisos.

## Así quedaría el L1 que recomiendo

### Escritorio
```text
Mi espacio
Reuniones
Calendario
Personas y equipos
Confirmaciones [coordinación autorizada]
Bibliotecas

— Accesos secundarios —
Administración [autorizados]
Configuración
```

### Móvil
Mantendría cuatro entradas:

**Mi espacio · Reuniones · Calendario · Más**

No agregaría seis botones inferiores.

## Qué no tomaría de los competidores

- **De Tecnoiglesia:** no incorporaría Cursos, Stage Plot o asesorías para justificar nuevas secciones. Son coherentes con su oferta, no necesariamente con la tuya. [Oferta actual](https://tecnoiglesia.com/).
- **De WorshipTools:** no convertiría Crono en reproductor, transpositor o sistema de proyección.
- **De Planning Center:** no copiaría toda la profundidad de su suite administrativa.
- **De ninguno:** no crearía Técnica, Música o Pastor como planes separados. Las futuras vistas deben seguir derivándose de **una sola reunión**.

## Mi prioridad real

**Primero haría 1, 2 y 3:** entrada personal clara, nombre correcto del contenedor y navegación estable dentro de la reunión. Después ordenaría Bibliotecas y accesos secundarios.

**Mantendría Calendario y Personas y equipos:** no veo fundamento suficiente para cambiarlos solo por parecerse a otro producto.

Estas son propuestas justificadas, **no cambios aprobados ni implementados**.

## Key Learnings:

1. La mejora principal sería reducir la búsqueda entre pantallas, no sumar funciones.
2. La arquitectura debe preservar tres diferencias propias de Crono: publicado/borrador, asignado/confirmado y confirmado/listo para operar.
