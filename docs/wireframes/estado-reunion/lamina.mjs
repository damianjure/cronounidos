// Arma index.html. Uso: node docs/wireframes/estado-reunion/lamina.mjs docs/wireframes/estado-reunion
import { readFileSync, writeFileSync } from "node:fs";
const dir = process.argv[2];
const { marca } = JSON.parse(readFileSync(`${dir}/datos.json`, "utf8"));
const img = (n, y, h, alt) =>
  `<div class="vista" style="height:${h}px"><img data-img="${n}" alt="${alt}" style="margin-top:-${y}px"></div>`;
const fig = (cap, inner) => `<figure class="crop"><figcaption>${cap}</figcaption>${inner}</figure>`;
const Y = marca["personas-ahora"].Reemplazos - 70;
const Y2 = marca["personas-pliegues"].Reemplazos - 70;
const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Estado de la reunión · línea y hoja de pendientes</title>
<style>
:root{--bg:#f3f4f6;--tx:#10151c;--mu:#4a5565;--line:#dee0e4;--card:#fff;--ok:#0b7a3b}
body.oscuro{--bg:#10151c;--tx:#e8edf3;--mu:#a3adbb;--line:#2b3644;--card:#18202b;--ok:#7ddc9a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.5 "Nunito Sans","Avenir Next","Segoe UI",sans-serif}
.w{max-width:860px;margin:0 auto;padding:24px 16px 80px}h1{font-size:28px;line-height:1.2;margin:0 0 8px}h2{font-size:22px;margin:48px 0 8px}
.mu{color:var(--mu)}.top{position:sticky;top:0;background:var(--bg);padding:8px 0;z-index:5}
button{font:inherit;border:1px solid var(--line);background:var(--card);color:var(--tx);border-radius:8px;min-height:44px;padding:0 16px}
.par{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;margin:16px 0}
.crop{margin:0;width:362px}.crop figcaption{font-size:14px;font-weight:700;margin-bottom:6px}
.vista{overflow:hidden;width:362px;border:1px solid var(--line);border-radius:12px;background:var(--bg)}.vista img{display:block;width:360px;max-width:none}
.nota{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 12px}
table{border-collapse:collapse;width:100%;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
th,td{padding:8px 12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
</style></head><body><div class="w">
<div class="top"><button id="t">Ver en oscuro</button></div>
<h1>Estado de la reunión: una línea y una hoja</h1>
<p class="mu">06/12/2026 · propuesta, <b>sin aplicar</b>. «Ahora» es la app real a 360 px (org ficticia «Iglesia Demo Pasada», «Domingo completo», Admin). «Después» es <b>la misma página real con la línea y la hoja inyectadas</b>, con clases y tokens que ya existen. Las cifras y los nombres salen de los datos reales de esa reunión.</p>

<h2>El problema, medido</h2>
<table><thead><tr><th>Dónde</th><th>Qué dice hoy de la misma reunión</th></tr></thead><tbody>
<tr><td>Personas</td><td>«5 de 12 confirmados · Faltan Letras, Proyección y 5 más · 1 crítico» (cuenta todos los puestos, también los opcionales).</td></tr>
<tr><td>Cierre</td><td>«Necesitan atención»: 3 requeridos (Proyección crítico, Cámara, Letras) y 6 «Falta elegir responsable».</td></tr>
<tr><td>Programa (la pestaña donde se arma)</td><td>Nada: solo «Publicada · todo guardado», que habla de guardado, no de si faltan puestos.</td></tr>
<tr><td>Inicio</td><td>«Equipos listos N de M» (otra cuenta, por equipo; documentado en DESIGN.md 04/12).</td></tr>
</tbody></table>
<p>La lista de lo que falta ya existe, pero vive en <b>Cierre</b>, que es lo último que se mira. Y dos pantallas cuentan distinto.</p>

<h2>1 · La línea, bajo el título, en las pestañas de Preparar</h2>
<p>Es la tarjeta de resumen de Personas (<code>.people-summary</code>) subida al encabezado, con la cuenta de «Necesitan atención». No es un componente nuevo. Toca y abre la hoja.</p>
<div class="par">
${fig("Ahora · Programa: no dice nada de la cobertura", img("programa-ahora", 0, 800, "Programa ahora"))}
${fig("Después · «Faltan 3 requeridos · 1 crítico»", img("programa-linea", 0, 800, "Programa con la línea"))}
</div>

<h2>2 · La hoja: qué falta, con la acción al lado</h2>
<p>Cada pendiente lleva a la fila exacta (Resolver, Asignar). Lo resuelto queda a la vista, tachado en verde. Regla ya decidida el 04/12: «Los opcionales no cuentan. Con un crítico pendiente no hay verde.» Los 6 «Falta elegir responsable» quedan plegados y dicen que no impiden publicar.</p>
<div class="par">
${fig("Después · hoja abierta sobre Programa", img("programa-hoja", 0, 800, "Hoja de pendientes"))}
${fig("Después · cuando no falta nada", img("programa-lista", 0, 800, "Línea en estado Lista"))}
</div>

<h2>3 · Los pliegues dicen su estado sin abrirse</h2>
<p>Regla: <b>un pliegue cerrado nunca esconde un problema</b>. Verde si está resuelto, ámbar si hay algo, gris si no aplica. Es lo que permite acortar Personas sin perder visibilidad (ver <code>wireframes/acortar-pantallas</code>).</p>
<div class="par">
${fig("Ahora · Personas: Reemplazos, Solapamientos y Responsables abiertos", img("personas-ahora", Y, 1500, "Personas ahora"))}
${fig("Después · tres filas con su estado", img("personas-pliegues", Y2, 330, "Personas con pliegues con estado"))}
</div>

<h2>Cómo se decide</h2>
<ul>
<li><b>Dónde aparece:</b> Programa y Personas (Preparar). En vivo y Cierre tienen su propio estado y no la llevan. En Personas la línea no se repite: la tarjeta de resumen <i>es</i> la línea.</li>
<li><b>Una sola cuenta:</b> la línea y la hoja usan la de «Necesitan atención» (requeridos y críticos). «5 de 12 confirmados» sigue en Personas como detalle; hay que decidir si Personas y la línea dicen lo mismo.</li>
<li><b>Qué no cambia:</b> «Publicada» sigue hablando de publicación; la línea habla de cobertura. Una reunión puede estar publicada y con huecos.</li>
</ul>
<p class="nota">Es una maqueta sobre el DOM real, no código construido. Las acciones «Resolver» y «Asignar» llevan hoy a Personas; no se probó el comportamiento.</p>
</div>
<script>
const body=document.body,btn=document.getElementById('t');
function pintar(){document.querySelectorAll('img[data-img]').forEach(i=>{i.src='img/'+i.dataset.img+'-'+(body.classList.contains('oscuro')?'dark':'light')+'.png'});btn.textContent=body.classList.contains('oscuro')?'Ver en claro':'Ver en oscuro'}
btn.onclick=()=>{body.classList.toggle('oscuro');pintar()};pintar();
</script></body></html>`;
writeFileSync(`${dir}/index.html`, html);
console.log("ok");
