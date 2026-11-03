# Crono US — matriz aprobada e identidad

18/10/2026. Cambio de presentación, sin nueva matriz SQL ni permisos.

## Interfaz

- Desktop: tabla con reunión/fecha en columnas y equipo/rol en filas; cabecera y primera columna fijas dentro de un contenedor desplazable con acceso por teclado. Los títulos abren consulta, no edición.
- Mobile y modo de previsualización Mobile: selector nativo de reunión; una tarjeta con sus roles, prioridad y confirmados/requeridos; enlace explícito a Ver cronograma. Mes anterior/siguiente y calendario se conservan.
- Leyenda con palabras, iconos y colores legibles en claro/oscuro. Se conserva `matrixSummary`: opcionales no cuentan; crítico pendiente impide verde; sin requeridos gris. No se calculan porcentajes nuevos ni se cambian redondeos.
- Sin personas, contactos, notas privadas o borradores serializados al componente nuevo; solo datos ya permitidos por las RPC existentes. Errores de permisos se siguen verificando en servidor.
- Vacíos explícitos para mes sin reuniones y reunión sin puestos. Priorización de rol en mobile corresponde a la reunión seleccionada, no a un valor global inferido del mes.

## Marca

Nombre visible **Crono US**: cabeceras, metadata/Apple, manifiesto PWA, offline, textos de cuenta y futuros correos de feedback. El manifiesto conserva `id=/`, scope/start_url y rutas de iconos; no se crea una segunda identidad instalada. Cache público de fallback pasa a v2 para actualizar el nombre; siguen sin cachearse datos privados. El sistema operativo puede demorar la actualización de la etiqueta de una PWA instalada.

Google Cloud: nombre de proyecto y marca OAuth actualizados a Crono US; ID inmutable `crono-unidos` conservado. Cliente exclusivo **Crono US · Preview** creado con autorización, origen de rama Preview y callback exacto del Supabase independiente. La pantalla Auth ya fue completada por el propietario; sin facturación o permisos de Drive. Pendiente guardar Client ID/Secret en el proveedor de Supabase: su dashboard pide iniciar sesión en Brave. Los valores no se guardan en este repositorio. Google continúa desactivado en la app hasta cerrar setup, redirects y prueba real.

No se renombraron slugs/URLs de Vercel, ref de Supabase, repositorio, slug de organización, remitentes ni secretos existentes. Una futura uniformización de nombres de infraestructura necesita revisar cada dependencia antes de cambiar URLs. Las capturas históricas del estudio conservan la marca anterior; el estudio vivo ya muestra Crono US.

## Verificación de entrega

**Lint, tipos, build y 284 tests/27 suites verdes. Chrome: 48 base + 27 autenticadas = 75 aprobadas**, con 10 base + 1 auth no aplicables al formato de esas specs. Auditoría runtime 0. Hubo una primera auth con 26 aprobadas/1 fallo del selector móvil: se corrigió la asociación explícita label/id y la suite completa posterior quedó verde. Se revisaron capturas locales claras/oscuras de ambos formatos; axe no detectó violaciones y la comprobación de overflow pasó. Revisión manual de código: consultas/permisos intactos, datos mínimos y sin cambios de persistencia; no review independiente. Logs finales `/tmp/crono-us-final-verified-check.log`, `/tmp/crono-us-base.log` y `/tmp/crono-us-auth-final.log`. Nuevas regresiones de identidad PWA/metadata, vacíos y representación de matriz; E2E autenticada verifica selección móvil entre reunión con puestos y reunión vacía, lectura desktop y axe/overflow. El recorrido físico Android/iPhone, multirol remoto y despliegue siguen separados de esta entrega local.

Entrega en commits locales, sin push/despliegue ni activación de Production. Para retomar Google, la extensión de Brave pidió actualizarse al intentar conservar el setup pendiente. No se completó la custodia del secreto en Supabase/Infisical ni se habilitó el proveedor. No crear otro cliente por error: revisar el cliente existente y completar su secreto de forma segura antes de activarlo.

## Contrato transversal — 20/10/2026

La matriz conserva su alcance y modelo de cobertura. Los formularios compartidos y el directorio aplican el [cierre UX](archivo/UX-HARDENING-2026-10-20.md): errores accesibles, conservación ante fallo y filtros recuperables sin nombres en URL. No se modifica la fórmula de cobertura, roles críticos, permisos ni publicado/borrador. No se agregan controles o métricas nuevas a la matriz.
