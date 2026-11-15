# Pasada en Android — E10 «Transversal» (14/11/2026)

Teléfono Samsung SM-S911B, Chrome 157, como administración. Sin cambios en el código.

## Qué se hizo
- axe-core (WCAG 2.0/2.1/2.2 A y AA) sobre 16 pantallas, en tema claro y oscuro (32 corridas): inicio, cronograma, personas, mi área, confirmaciones, más, configuración, reportes, historial, diagnóstico, repertorio, avisos, pedidos, notas, en vivo y agenda pública.
- Letra al 150 %, apaisado, teclado (Tab) y red lenta (400 ms, 50 KB/s).
- Tema: se volvió a «Seguir sistema» al terminar.

## Resultados
- **axe: 0 violaciones** en las 32 corridas (comprobación: 39 reglas pasadas en `/inicio`, sin «incomplete»). Ojo: axe no cubre contraste real de capturas ni el orden de lectura.
- **Claro/oscuro:** ambos temas se aplican en todas las pantallas; sin violaciones de contraste según axe.
- **Letra al 150 %** (simulada con `html{font-size:150%}`): sin desborde horizontal en 8 pantallas, ningún botón fuera de la pantalla, ningún objetivo táctil de menos de 24 px.
- **Apaisado** (854×411, emulado por depurador): sin desborde; en Cronograma 10 objetivos táctiles de menos de 24 px de alto.
- **Teclado:** el orden de Tab recorre cabecera → filtros → cada reunión (Abrir editor, Más opciones) → barra inferior → «Saltar al contenido». Los menús cerrados no reciben foco.
- **Red lenta:** Inicio 3,4 s, Cronograma 4,1 s, Personas 3,4 s, En vivo 3,2 s; el contenido ya se ve a los 2 s (sin pantalla en blanco prolongada).

## Fricciones
1. Cronograma apaisado: los objetivos táctiles quedan menores a 24 px (WCAG 2.5.8).
2. En la cabecera, un elemento solo con el número «3» (campana de avisos): conviene confirmar su nombre accesible completo con TalkBack.
3. La rotación y la escala de letra del sistema no se pudieron probar de verdad: Chrome siguió en 411×854 y 16 px tras `adb` (se pidió `font_scale 1.5` y `user_rotation 1`); se simularon por depurador. Falta una prueba real con los dedos.
4. En vivo de una reunión futura muestra «Fin estimado 10:20» con la hora 13:18; sin advertencia clara (ya anotado en E7).

## Arreglos numerados
1. Agrandar los objetivos táctiles del cronograma en apaisado (mín. 24 px; ideal 44).
2. Dar nombre accesible explícito a la campana de avisos («3 avisos sin leer»).
3. Probar con TalkBack y con letra grande real del sistema antes de dar la accesibilidad por cerrada.

## No probado
- TalkBack (necesita activarlo con los dedos), letra grande real del sistema, rotación física, teclado externo en formularios largos, red lenta en el editor (ruta equivocada).

## Datos a limpiar
- Ajustes del teléfono restaurados (`font_scale` 1.08, rotación automática). Capturas E10-* en `docs/informes/pasada-android/`.
