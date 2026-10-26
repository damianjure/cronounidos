# Crono US — mapa visual de lo que tenemos hoy

**26/10/2026 · Esquema funcional, no captura de la aplicación ni nueva interfaz implementada.**

![Crono US: mapa de funciones actuales](mapa-crono-us-actual.png)

- [Abrir lámina PNG](mapa-crono-us-actual.png).
- [Prompt completo de generación](prompt.txt), herramienta integrada; referencia de composición y estilo, sin importar funciones futuras.

Pedido: adaptar el formato de ocho paneles de la imagen de referencia musical futura al estado actual de Crono US. La referencia aporta composición y estilo; no autoriza implementar funciones ni convierte sus capacidades en existentes.

## Los ocho paneles

1. **Mapa de la app:** Inicio/asignaciones, gestión según permisos, cronograma, publicación y vivo; calendario, confirmaciones y configuración como accesos complementarios. Es mapa funcional, no reproducción exacta de la navegación.
2. **Qué consulta el equipo:** agenda, responsables/notas autorizadas, repertorio con tonalidad/BPM, enlaces/archivos y Ahora/Sigue. Letra/acordes se abren por enlace, no hay visor musical sincronizado.
3. **Qué hace el operador:** iniciar, finalizar/avanzar, sincronizar, cerrar y enviar mensajes a escenario/equipos. Requiere permiso; no hay acuse de lectura ni push con la app cerrada.
4. **Roles y permisos:** administración, planificación, editor, responsable, integrante y público; función musical/técnica no equivale a permiso. El público solo consulta actividades públicas, horario y duración.
5. **Gestión:** reuniones/plantillas, tiempo libre/paralelas, personas/equipos, funciones/disponibilidad, contenidos, cobertura/confirmaciones y reemplazos. Borrador separado del publicado.
6. **Arquitectura:** navegador/PWA, Next.js/Vercel, Supabase Auth/PostgreSQL/RLS/Storage/Realtime y proveedores externos por enlace. Sin puente ni control de consolas; no representa operación offline completa.
7. **Flujo:** crear → asignar → publicar → confirmar → operar → cerrar → solicitar feedback a partir de +10 minutos. Es un recorrido típico, no el único orden permitido; administración consulta respuestas privadas.
8. **Hoy/futuro:** separar capacidades actuales de prioridad contextual, vistas por tarea, dependencias y cues con acuses pendientes. Metrónomo, transposición, cifrado sincronizado y control de monitores de la referencia no están implementados.

## Fuentes

- [Presentación funcional](../../PRESENTACION-TECNICA-Y-PRODUCCION-2026-10-26.md).
- [Análisis de próxima fase](../../PROXIMA-FASE-ANALISIS-2026-10-26.md).
- [Modo en vivo y reglas de lectura](../../MODO-EN-VIVO-V2.md).
- [Roadmap v2](../../ROADMAP-V2.md), solo como futuro.
- `src/components/shell.tsx`: navegación actual; los paneles de la lámina no son nuevas rutas.

## Producción y límites

Lámina creada con la herramienta integrada de generación de imágenes, usando el adjunto como referencia visual. El contenido editable y las precisiones funcionales están en este documento; los textos raster deben revisarse junto con él. Ejemplo de programa ficticio: Bienvenida 10:00/5 min; Música 10:05/20 min; Mensaje 10:25/30 min. No contiene personas ni información real de reuniones.

No se modifican aplicación, base, permisos, configuración ni despliegues. La publicación/commit de esta nueva lámina no se presume incluida en el PR anterior.

**Revisión visual:** ocho paneles presentes, contenido actual separado del futuro; sin puente de audio, control de monitores ni metrónomo entre funciones existentes. La tipografía es raster generada y los teléfonos son esquemas ilustrativos, no pantallas nuevas entregadas; para precisión funcional prevalecen el texto editable y las fuentes enlazadas.
