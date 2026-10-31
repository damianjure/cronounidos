# Crono US — estudio visual v1

Propuesta local para revisar. No es una nueva versión de la aplicación ni se conecta con datos reales.

## Abrir

Desde el repositorio:

```sh
python3 -m http.server 3133 --bind 127.0.0.1 --directory docs/design/visual-guide-v1
```

Abrir `http://127.0.0.1:3133/`. El estudio incluye Guía visual / Cronograma / Equipos / Calendario / Flujo de uso, botones de formato y temas claro/oscuro/sistema.

Rutas reproducibles: `?section=cronograma&device=desktop&theme=light`, con `section=equipos|calendario|guia|flujo`, `device=mobile` o `theme=dark`. `capture=1` oculta únicamente la barra del estudio para exportar láminas; las imágenes siguen siendo propuestas, no capturas de la app desplegada.

## Qué se puede probar

- Consultar una actividad; abrir equipo designado, ficha de persona y volver por niveles con botón o Escape.
- Buscar equipos/personas, abrir Integrantes/Roles y simular selección múltiple.
- Cambiar mes/agenda, seleccionar evento y entrar al cronograma desarrollado del domingo 25.
- Editar un borrador de ejemplo, variar minutos, ordenar con handle de mouse o flechas de teclado, guardar en memoria y volver a publicada sin modificarla.
- Tema y formato en la barra del estudio.

## Qué NO hace

No persiste entre recargas, publica, envía correos, inicia sesiones, consulta Supabase ni controla reuniones. El diálogo de edición de actividad y los controles genéricos de altas son ilustrativos y lo informan. La publicación explica el paso sin escribir cambios. La simulación de drag usa HTML nativo con mouse; no demuestra drag táctil dnd-kit ni gestos Atrás de iOS/Android. Escape/Atrás del diálogo no sustituyen la verificación física del gesto del sistema.

El único cronograma desarrollado es el del día 25; otros eventos lo avisan antes de navegar a ese ejemplo. El rol mostrado es un coordinador ficticio; la privacidad y restricciones de otros roles se documentan en el flujo, no se prueban mediante Auth.

Los componentes reales shadcn, React y Schedule-X instalados en la app no se integran aquí: este estudio independiente muestra la intención visual sin migrar nada. Mantenerlo separado hasta aprobación.

## Fuentes y activos

- Tipografía: `@fontsource/source-sans-3` **5.3.1**, tres WOFF2 latin normales 400/600/700, descargados del registro npm; licencia OFL en `assets/FONT-LICENSE`. Propuesta a aprobar, no cambio de la fuente de la app.
- Iconos: formas originales de `lucide-react` **1.56.0** instalado en el proyecto; sprite local generado desde sus componentes, licencia en `assets/ICONS-LICENSE`.
- Tokens vigentes: `src/app/tokens.css`. Sistema de diseño único: `DESIGN.md` (este estudio es histórico).
- Consultas a UI/UX Pro Max locales; búsqueda de fuentes y foco. Se descartaron sugerencias automáticas de landing/marketing no aplicables.
- Revisión de criterios de https://github.com/vercel-labs/web-interface-guidelines y https://github.com/raunofreiberg/interfaces.

## Evidencia

`contrast.json`: 14 pares medidos. `qa-viewports.json`: desbordamiento horizontal y controles principales visibles en 1280 y 375 px. `screenshots/`: seis vistas × claro/oscuro, guía completa, flujo y detalles. `boards/`: láminas para revisión.

Documentación completa y límites: `docs/GUIA-VISUAL.md` en el repositorio. Las imágenes no sustituyen las pruebas de accesibilidad, rendimiento o PWA de una implementación real.

## Continuidad — 18/10/2026

**Más pantallas del estudio** agrega Inicio / Confirmaciones / Matriz / En vivo / Feedback / Administración / Configuración / Acceso Google / Canciones / Recursos / Crear reunión / Plantillas / Puestos. Sus claves son `inicio|confirmaciones|cobertura|vivo|feedback|administracion|ajustes|acceso|bibliotecas|recursos|nueva|plantillas|puestos`, combinables con formato y tema en la URL. Las acciones de esas 13 vistas son ilustrativas, no persisten ni autentican. Formularios y búsquedas nuevas no tienen integración; la navegación sí.

`extra.js` conserva estas propuestas separadas del prototipo original. `screenshots/continuidad/qa.json`: 52 combinaciones sin overflow en los anchos registrados; capturas y láminas `boards/continuidad-*`. Las imágenes no muestran la app desplegada.

## Contrato vigente de la aplicación — 20/10/2026

Este estudio continúa siendo una propuesta, no una réplica automática de la app. Al implementar pantallas, aplicar los estados de error recuperable, foco por paso sin teclado móvil incidental y tema efectivo documentados en [el cierre UX](../../UX-HARDENING-2026-10-20.md). La búsqueda nominal del directorio permanece privada a la pestaña; los filtros no nominales son compartibles. No se editó este prototipo para simular conexiones reales ni se migraron sus fuentes a la aplicación.
