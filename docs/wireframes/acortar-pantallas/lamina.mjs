// Arma index.html a partir de alturas.json y las capturas de img/.
// Uso: node docs/wireframes/acortar-pantallas/lamina.mjs docs/wireframes/acortar-pantallas
import { readFileSync, writeFileSync } from "node:fs";

const dir = process.argv[2];
const { alturas: A, marcas: M } = JSON.parse(readFileSync(`${dir}/alturas.json`, "utf8"));
const alto = (n, m) => A[`${n}-${m}-light`];
const pant = (px) => (px / 800).toFixed(1).replace(".", ",");
const nombres = {
  personas: "Personas de la reunión",
  puestos: "Puestos de la reunión",
  confirmaciones: "Confirmaciones",
  recursos: "Recursos › Canciones",
};

const crop = (n, modo, y, h, etiqueta) => {
  const total = alto(n, modo);
  const hh = Math.max(0, Math.min(h, total - y));
  return `<figure class="crop"><figcaption>${etiqueta}</figcaption>
    <div class="vista" style="height:${hh}px"><img data-img="${n}-${modo}" alt="${nombres[n]}, ${modo}" style="margin-top:-${y}px"></div></figure>`;
};
const par = (izq, der) => `<div class="par">${izq}${der}</div>`;
const pie = (n, m, y0, h) =>
  y0 + h < alto(n, m) ? `<p class="corte">… sigue ${(alto(n, m) - y0 - h).toLocaleString("es-AR")} px más</p>` : "";

const m = M;
const R = m["personas-ahora"]["Reemplazos durante"] - 70;
const RA = m["personas-ahora"]["Respuestas"] - 24;
const RD = m["personas-despues"]["Respuestas"] - 24;
const R2 = m["personas-despues"]["Reemplazos"] - 70;

const secciones = [
  {
    id: "personas",
    titulo: "1 · Personas de la reunión",
    hoy: alto("personas", "ahora"),
    despues: alto("personas", "despues"),
    texto: `<p><b>Qué se mantiene (decidido el 25/11, DESIGN.md «Preparar · Personas en una pantalla»):</b> una sola pantalla con las mismas secciones y en el mismo orden: resumen, tres números, Estado por equipo, Puestos por equipo, Respuestas y Participantes. <b>Los equipos ya estaban plegados</b> (uno abierto, el resto de 54 px): eso no cambia.</p>
      <p><b>Qué cambia:</b> «Reemplazos», «Solapamientos» y «Responsables de actividades» (3 000 px) pasan a una fila plegada con su conteo. «Respuestas» (8 263 px, el 56 % de la pantalla) pasa de una tarjeta por persona a <b>una fila por persona</b>: la primera abierta, las otras cerradas, 5 a la vista y «Ver las N». «Participantes» queda plegado.</p>`,
    cortes: () =>
      par(
        crop("personas", "ahora", R, 1500, "Ahora · Reemplazos, Solapamientos y Responsables"),
        crop("personas", "despues", R2, 1100, "Después · tres filas plegadas y Respuestas") ,
      ) +
      par(
        crop("personas", "ahora", RA, 1300, "Ahora · Respuestas: una tarjeta de ~450 px por persona"),
        crop("personas", "despues", RD, 1200, "Después · una fila por persona, una abierta"),
      ),
  },
  {
    id: "puestos",
    titulo: "2 · Puestos de la reunión",
    hoy: alto("puestos", "ahora"),
    despues: alto("puestos", "despues"),
    texto: `<p><b>Lo que ya estaba hecho en Personas y acá no:</b> en Personas un solo equipo queda abierto; en esta pantalla <b>los seis equipos están abiertos</b> (5 400 px) y los bloques de Reemplazos, Solapamientos y Responsables ocupan otros 3 000 px.</p>
      <p><b>Qué cambia:</b> la misma regla que en Personas: un equipo abierto (el que tiene huecos), los demás plegados, y los tres bloques en filas plegadas. Un puesto vacío o pendiente no queda cerrado.</p>
      <p class="nota">Ojo: según DESIGN.md esta ruta sobrevive «hasta que no queden referencias» a ella; hoy la enlazan Resumen («Ver puestos») y Confirmaciones. Si se la retira, este cambio sobra.</p>`,
    cortes: () =>
      par(
        crop("puestos", "ahora", 85, 2400, "Ahora (primeros 2 400 px)"),
        crop("puestos", "despues", 85, 2400, "Después (pantalla completa)"),
      ),
  },
  {
    id: "confirmaciones",
    titulo: "3 · Confirmaciones",
    hoy: alto("confirmaciones", "ahora"),
    despues: alto("confirmaciones", "despues"),
    texto: `<p><b>Qué se mantiene:</b> la franja de reuniones, el resumen «5 de 20 confirmados», «Pendientes · Todos» y los botones «Confirmar» / «No puedo» con el modal de confirmación (decidido el 04/12).</p>
      <p><b>Qué cambia:</b> la misma fila por persona que en Personas (acá se muestran todas, porque esta pantalla es la lista). La primera queda abierta como ejemplo; «Dejar una nota» e «Historial» quedan dentro de la fila abierta.</p>`,
    cortes: () =>
      par(
        crop("confirmaciones", "ahora", 85, 1900, "Ahora (primeros 1 900 px)"),
        crop("confirmaciones", "despues", 85, 2000, "Después (pantalla completa)"),
      ),
  },
  {
    id: "recursos",
    titulo: "4 · Recursos › Canciones",
    hoy: alto("recursos", "ahora"),
    despues: alto("recursos", "despues"),
    texto: `<p><b>Qué se mantiene (DESIGN.md, «Biblioteca › Canciones»):</b> título, «Gestionar», buscador, pastillas y una canción por fila.</p>
      <p><b>Qué cambia:</b> la lista muestra las 10 más recientes y «Ver las 60 canciones»; el buscador y las pastillas siguen filtrando todas. Es el mismo patrón «5 a la vista y Ver las N» que ya usa «Para atender» (04/12).</p>`,
    cortes: () =>
      par(
        crop("recursos", "ahora", 85, 1600, "Ahora (primeros 1 600 px)"),
        crop("recursos", "despues", 85, 1700, "Después (pantalla completa)"),
      ),
  },
];

const escala = 0.2;
const fila = (id) => {
  const s = secciones.find((x) => x.id === id);
  const a = (modo) =>
    `<div class="tira"><img data-img="${id}-${modo}" style="width:${360 * escala}px" alt=""><span>${modo === "ahora" ? "Ahora" : "Después"}</span></div>`;
  return `<div class="tiras" style="min-height:${Math.round(s.hoy * escala)}px">${a("ahora")}${a("despues")}<h3>${nombres[id]}</h3></div>`;
};

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Acortar las cuatro pantallas largas · antes y después</title>
<style>
:root{--bg:#f3f4f6;--tx:#10151c;--mu:#4a5565;--line:#dee0e4;--ac:#1d4ed8;--ok:#0b7a3b;--card:#fff}
body.oscuro{--bg:#10151c;--tx:#e8edf3;--mu:#a3adbb;--line:#2b3644;--ac:#6cb6ff;--card:#18202b}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.5 "Nunito Sans","Avenir Next","Segoe UI",sans-serif}
.w{max-width:860px;margin:0 auto;padding:24px 16px 80px}
h1{font-size:28px;line-height:1.2;margin:0 0 8px}h2{font-size:22px;margin:48px 0 8px}h3{margin:0}
.mu{color:var(--mu)}.top{display:flex;gap:8px;position:sticky;top:0;background:var(--bg);padding:8px 0;z-index:5}
button{font:inherit;border:1px solid var(--line);background:var(--card);color:var(--tx);border-radius:8px;min-height:44px;padding:0 16px}
table{border-collapse:collapse;width:100%;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
th,td{padding:8px 12px;border-bottom:1px solid var(--line);text-align:left}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.ok{color:var(--ok);font-weight:700}
.tiras-fila{display:flex;gap:28px;align-items:flex-start;flex-wrap:wrap;margin:16px 0}
.tiras{position:relative;display:flex;gap:6px;align-items:flex-start;padding-top:28px;
  background-image:repeating-linear-gradient(to bottom,transparent 0,transparent 159px,#c2410c66 159px,#c2410c66 160px);background-size:100% 100%;background-position:0 28px}
.tiras h3{position:absolute;top:0;left:0;font-size:14px;white-space:nowrap}
.tira{display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--mu)}.tira img{display:block;border:1px solid var(--line)}
.par{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;margin:16px 0}
.crop{margin:0;width:362px}.crop figcaption{font-size:14px;font-weight:700;margin-bottom:6px}
.vista{overflow:hidden;width:362px;border:1px solid var(--line);border-radius:12px;background:var(--bg)}
.vista img{display:block;width:360px;max-width:none}
.corte{font-size:13px;color:var(--mu);margin:4px 0 0}
.cab{display:flex;gap:16px;align-items:baseline;flex-wrap:wrap}
.nota{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 12px}
.leyenda{font-size:14px;color:var(--mu)}
</style></head>
<body><div class="w">
<div class="top"><button id="t">Ver en oscuro</button></div>
<h1>Acortar las cuatro pantallas largas: ahora y después</h1>
<p class="mu">06/12/2026 · propuesta, <b>sin aplicar</b>. Cada captura es la pantalla real a 360 px con la org ficticia «Iglesia Demo Pasada» (60 canciones, reunión «Domingo completo»), rol Admin. «Ahora» es la app tal cual. «Después» es <b>la misma página real con las secciones afectadas reemplazadas por la propuesta</b> (mismo CSS, mismas fuentes y datos); lo que no cambia es idéntico. Plan y razones: <code>docs/auditoria-pantallas/16-plan-acortar-pantallas.md</code>.</p>
<p class="nota"><b>Qué es y qué no es:</b> las alturas «después» son de una maqueta hecha sobre el DOM real, no de código construido; la pantalla final puede medir algo más o menos. Las filas nuevas usan solo tokens y clases que ya existen, sin colores nuevos. No se aprobó nada de esto: es para decidir.</p>

<h2>Resumen (360 px, claro)</h2>
<table><thead><tr><th>Pantalla</th><th class="n">Ahora</th><th class="n">Después (maqueta)</th><th class="n">Meta del plan</th></tr></thead><tbody>
${secciones
  .map((s) => {
    const meta = s.id === "recursos" ? 2400 : 4000;
    return `<tr><td>${nombres[s.id]}</td><td class="n">${s.hoy.toLocaleString("es-AR")} px · ${pant(s.hoy)} p</td><td class="n ${s.despues <= meta ? "ok" : ""}">${s.despues.toLocaleString("es-AR")} px · ${pant(s.despues)} p</td><td class="n">≤ ${meta.toLocaleString("es-AR")} px</td></tr>`;
  })
  .join("")}
</tbody></table>
<p class="leyenda">p = pantallas de 800 px. Las líneas naranjas de abajo marcan una pantalla cada una.</p>

<h2>Todo a escala (1 : 5)</h2>
<div class="tiras-fila">${secciones.map((s) => fila(s.id)).join("")}</div>

${secciones
  .map(
    (s) => `<h2 id="${s.id}">${s.titulo}</h2>
<div class="cab"><b>Ahora ${s.hoy.toLocaleString("es-AR")} px</b> → <b class="ok">después ≈ ${s.despues.toLocaleString("es-AR")} px</b></div>
${s.texto}
${s.cortes()}`,
  )
  .join("\n")}
</div>
<script>
const body=document.body,btn=document.getElementById('t');
function pintar(){document.querySelectorAll('img[data-img]').forEach(i=>{i.src='img/'+i.dataset.img+'-'+(body.classList.contains('oscuro')?'dark':'light')+'.png'});btn.textContent=body.classList.contains('oscuro')?'Ver en claro':'Ver en oscuro'}
btn.onclick=()=>{body.classList.toggle('oscuro');pintar()};pintar();
</script></body></html>`;
writeFileSync(`${dir}/index.html`, html);
console.log("ok", html.length);
