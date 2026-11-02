Objetivo: implementar los wireframes de alta fidelidad en la app para todos los roles y auditar al final.
Rama: feat/wireframes-alta. Entrega: commits por unidad, sin push ni PR. Runner: vitest, eslint, tsc, next build.

## Specs
- S1 Componentes transversales: pestañas únicas, enlace de acción, plegable con chevrón, vacío único, deshabilitado con motivo; barra superior 61 px (B12).
- S2 Hoja «Editar actividad»: cabecera fusionada, pestañas unificadas, «Cancelar / Guardar» fijos al pie.
- S3 En vivo móvil: cabecera compacta, «En hora» junto a «AHORA», «Vista escenario» como icono de 44 px, barra «Iniciar reunión». «Sigue» con nota visible. «Pantalla siempre encendida» queda visible (sin confirmar traslado).
- S4 Vista escenario: reloj ≈ 94 px, título ≈ 35 px, «En hora» en pastilla; «Controles» cerrado y abierto.
- S5 Inicio: «Tu próximo paso» primero, «Primeros pasos» plegable, vacíos fusionados; todos los roles sin cambiar permisos.
- S6 Cronograma: búsqueda + «Filtros» en una fila y hoja de filtros, sin botón «Buscar».
- S7 Más: filas agrupadas en una tarjeta por grupo.
- S8 Escritorio: barra lateral agrupada, barra superior con migas y acción primaria, calendario a ancho completo, ancho máximo de lectura en formularios.
- S9 Auditoría final en teléfono y escritorio, todos los roles. Avisar al usuario antes de pedir el teléfono. Fuera: legibilidad a 3 m y TalkBack; B11 descartada.

## Tasks
- T0 S-base: Fase 1 + íconos integrados · inline · hecho (dd506d3)
- TS1 · inline · HECHO
- TS2 · inline · HECHO
- TS3,S4 · inline · HECHO
- TS5,S6,S7 · inline · HECHO
- TS8 · inline · HECHO
- T6 S9 · inline · hecho salvo vista escenario en curso y escritorio táctil

## Log
- L1 (02/11/2026) Usuario: «Ok, implementa todos los wireframes y se audita al final. Antes de que, cuando necesites que conecte el teléfono, avísame.»
- L2 Wireframes: /tmp/phone-shots-review/wireframes-alta/ y https://claude.ai/artifact/N4DPrc5acUZYx5xH9YGVSQ
- L3 (02/11/2026) Auditoría: 196 capturas en emulación y 30 mediciones en Samsung real; sin desbordes. Falta ver el reloj de escenario con reunión en curso en el teléfono.
