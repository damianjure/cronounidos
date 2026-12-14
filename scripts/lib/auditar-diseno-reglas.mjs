// Reglas objetivas de DESIGN.md › «Reglas medibles del Estándar», como funciones
// puras: reciben la «foto» que arma el recolector (auditar-diseno-recolector.mjs)
// y devuelven { fallas, dudas }. Falla = incumple una cifra; duda = criterio.
// No toca el DOM: por eso se prueba con fixtures de datos (tests/auditar-diseno.test.ts).

const MAX_POR_REGLA = 12;

// DESIGN.md gives two incompatible values for section titles. Until the owner
// picks one, matching either is a doubt. Leaving a single entry here makes that
// value pass silently and the other one fail.
const TITULO_SECCION = [
  { size: 18, weight: 800 },
  { size: 20, weight: 700 },
];

const cerca = (size, esperado) => Math.abs(size - esperado) <= 1;

// Title rules by the role the collector gave each heading (`funcion`).
function revisarTitulo(t, ancho, F, D) {
  const medido = `${t.funcion} ${t.size}px/${t.weight}`;
  if (t.funcion === "seccion") {
    const valores = TITULO_SECCION.map((v) => `${v.size}/${v.weight}`);
    const coincide = TITULO_SECCION.some(
      (v) => cerca(t.size, v.size) && t.weight === v.weight,
    );
    if (!coincide) F("texto-titulo", t, medido, valores.join(" o "));
    else if (valores.length > 1)
      D("titulo-seccion", t, medido, `sin decidir: ${valores.join(" o ")}`);
    return;
  }
  if (t.funcion === "vacio") {
    if (!cerca(t.size, 20) || t.weight !== 800)
      F("texto-titulo", t, medido, "20/800");
    return;
  }
  // The meeting title is 28 px at every width (owner, 12/12/2026; it was 30
  // from 07/12/2026), so it is the one screen title that does not grow to 36.
  const reunion = /meeting-heading/.test(t.sel ?? "");
  const esperado = {
    pantalla: !reunion && ancho >= 768 ? [28, 36] : [28],
    tarjeta: [20],
    item: [16],
  }[t.funcion];
  if (!esperado) return;
  // DESIGN.md also lists a card under the 16/600 item title.
  if (t.funcion === "tarjeta" && cerca(t.size, 16)) {
    D("titulo-tarjeta", t, medido, "20/700 o 16/600");
    return;
  }
  if (!esperado.some((e) => cerca(t.size, e)))
    F("texto-titulo", t, medido, `${esperado.join(" o ")}px`);
  if (t.funcion !== "item" && t.weight === 600)
    D("texto-peso-titulo", t, medido, "700");
}

export function luminancia([r, g, b]) {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function ratio(a, b) {
  const [hi, lo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Pone `top` (rgba) sobre `bottom` (rgba opaco).
export function componer(top, bottom) {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
}

// `capas`: fondos de los ancestros del más cercano al más lejano (rgba cada uno).
export function fondoEfectivo(capas, base = [255, 255, 255, 1]) {
  let acc = base;
  for (const capa of [...capas].reverse()) acc = componer(capa, acc);
  return acc;
}

const hallazgo = (regla, item, medido, umbral) => ({
  regla,
  selector: item.sel,
  medido,
  umbral,
  recorte: item.recorte ?? "",
});

// Only fills count as accent: a green outline and a toneless pill do not.
// DESIGN.md: «Requerido» (amarillo) y «Crítico» (rojo) cuentan como un solo
// acento, el de urgencia. Una familia nueva se agrega acá con su propio nombre.
const TONOS = {
  warn: "urgencia",
  pending: "urgencia",
  bad: "urgencia",
  alert: "urgencia",
  danger: "urgencia",
  error: "urgencia",
};

export function familiaDeTono(item) {
  return TONOS[item.tono] ?? null; // verde, neutral y sin tono no cuentan
}

const PERSONAS = /person|equipo|team|miembro|member|respons|asign|usuari|user/i;

export function evaluar(foto) {
  const fallas = [];
  const dudas = [];
  const F = (...a) => fallas.push(hallazgo(...a));
  const D = (...a) => dudas.push(hallazgo(...a));
  const ancho = foto.ancho;

  // 1. Texto
  for (const t of foto.textos ?? []) {
    if (t.size < 14) F("texto-minimo", t, `${t.size}px`, ">= 14px");
    // 800 is --weight-heavy, approved for titles and empty states (07/12/2026).
    if (![400, 600, 700, 800].includes(t.weight))
      F("texto-peso", t, String(t.weight), "400, 600, 700 o 800");
    if (t.funcion) revisarTitulo(t, ancho, F, D);
  }

  // 2. Espacio
  for (const c of foto.controles ?? []) {
    if (c.tipo === "pastilla") {
      if (Math.abs(c.h - 24) > 2)
        D("espacio-pastilla", c, `${c.h}px de alto`, "24px");
      if (c.size > 14) D("espacio-pastilla", c, `${c.size}px de texto`, "14px");
    } else if (c.h < 44) {
      F("espacio-44", c, `${c.tipo} ${c.h}px`, ">= 44px");
    }
  }

  // 3. Estructura
  for (const t of foto.tarjetas ?? [])
    if (t.dentroDeTarjeta)
      F(
        "estructura-tarjeta-en-tarjeta",
        t,
        "tarjeta dentro de tarjeta",
        "ninguna",
      );
  for (const e of foto.enlaces ?? [])
    if (e.subrayado && !e.enParrafo)
      F(
        "estructura-enlace-subrayado",
        e,
        "subrayado fuera de <p>",
        "solo dentro de un párrafo",
      );
  for (const e of foto.enlaces ?? [])
    if (e.esVolver && !e.esBackLink)
      F(
        "estructura-volver",
        e,
        "«volver» sin el patrón",
        "chip de contorno .back-link",
      );
  for (const p of foto.parrafos ?? [])
    if (
      p.enDetails &&
      !p.enPageHelp &&
      /c[oó]mo funciona/i.test(p.resumen ?? "")
    )
      D(
        "estructura-ayuda",
        p,
        "«Cómo funciona» sin details.page-help",
        "details.page-help",
      );

  // 4. Botón primario
  const primarios = (foto.botones ?? []).filter(
    (b) => b.primario && !b.deshabilitado,
  );
  // Los primarios dentro de una fila los cubre «boton-primario-fila».
  const fuera = primarios.filter((b) => !b.enFormAbierto && !b.enFila);
  if (fuera.length > 1)
    for (const b of fuera.slice(1))
      F(
        "boton-primario-unico",
        b,
        `${fuera.length} primarios fuera de un formulario abierto`,
        "1",
      );
  const porTexto = new Map();
  for (const b of primarios.filter((b) => b.enFila))
    porTexto.set(b.texto, (porTexto.get(b.texto) ?? 0) + 1);
  for (const b of primarios.filter((b) => b.enFila)) {
    const n = porTexto.get(b.texto);
    if (n > 1)
      F(
        "boton-primario-fila",
        b,
        `«${b.texto}» primario repetido ${n} veces por fila`,
        "contorno",
      );
    else
      D(
        "boton-primario-fila",
        b,
        "primario dentro de una fila",
        "contorno si se repite",
      );
  }

  // 5. Texto explicativo largo
  const porTarjeta = new Set();
  for (const p of foto.parrafos ?? []) {
    if (!p.atenuado || p.enDetails || p.largo <= 100) continue;
    if (porTarjeta.has(p.tarjeta)) continue;
    porTarjeta.add(p.tarjeta);
    D(
      "explicativo-largo",
      p,
      `${p.largo} caracteres`,
      "<= 100 fuera de un pliegue",
    );
  }

  // 6. Acento: una sola familia de estado por pantalla
  const familias = new Map();
  for (const t of foto.tonos ?? []) {
    const f = familiaDeTono(t);
    if (f) familias.set(f, [...(familias.get(f) ?? []), t]);
  }
  if (familias.size > 1) {
    const lista = [...familias.keys()].sort().join(", ");
    for (const [f, items] of familias)
      F(
        "acento-familias",
        items[0],
        `${familias.size} familias (${lista}); esta: ${f}, ${items.length} usos`,
        "1 familia",
      );
  }

  // 7. Elegir personas o equipos
  for (const g of foto.casillas ?? [])
    if (g.n > 12) {
      const hit = PERSONAS.test(g.pista ?? "");
      (hit ? F : D)("elegir-casillas", g, `${g.n} casillas`, "<= 12");
    }
  for (const s of foto.selects ?? [])
    if (s.opciones > 12) {
      const hit = PERSONAS.test(s.pista ?? "");
      (hit ? F : D)("elegir-select", s, `${s.opciones} opciones`, "<= 12");
    }

  // 8. Contenido repetido con formulario abierto
  for (const r of foto.repetidos ?? [])
    if (r.n > 3 && r.conForm)
      F(
        "repetido-con-form",
        r,
        `${r.n} bloques iguales con formulario abierto`,
        "<= 3 (acordeón)",
      );

  // 9. Campo con caja visible
  for (const c of foto.campos ?? []) {
    const fondo = fondoEfectivo(c.capasPadre ?? []);
    const cands = [];
    if (c.anchoBorde >= 1 && c.estiloBorde !== "none" && c.borde[3] > 0)
      cands.push(ratio(componer(c.borde, fondo), fondo));
    if (c.relleno[3] > 0) cands.push(ratio(componer(c.relleno, fondo), fondo));
    const w = c.envoltorio;
    if (w && w.anchoBorde >= 1 && w.estiloBorde !== "none" && w.borde[3] > 0) {
      const fondoW = fondoEfectivo(w.capasPadre ?? []);
      cands.push(ratio(componer(w.borde, fondoW), fondoW));
    }
    const mejor = cands.length ? Math.max(...cands) : 1;
    if (mejor < 3) F("campo-sin-caja", c, `${mejor.toFixed(2)}:1`, ">= 3:1");
  }

  // 10. Estado vacío estándar
  for (const v of foto.vacios ?? []) {
    if (!v.enEmptyState && v.hermanosConTexto > 0) continue; // rótulo de fila
    if (!v.enEmptyState && v.meta) continue; // línea «autor · estado»
    if (!v.enEmptyState && v.seccionConTitulo) continue; // sección vacía (DESIGN)
    if (!v.enEmptyState)
      F(
        "vacio-suelto",
        v,
        "texto de vacío fuera de EmptyState",
        "section.empty",
      );
    else {
      if (v.enEnfasis)
        F(
          "vacio-enfasis",
          v,
          "EmptyState en tarjeta de énfasis",
          "tarjeta normal",
        );
      if (v.enlaceSubrayado)
        F(
          "vacio-enlace",
          v,
          "acción como enlace subrayado",
          "botón de contorno",
        );
    }
  }

  // 11. Desborde horizontal
  if (foto.scrollWidth > foto.ancho)
    F(
      "desborde",
      { sel: "html", recorte: "" },
      `scrollWidth ${foto.scrollWidth}`,
      `<= ${foto.ancho}`,
    );

  return { fallas: limitar(fallas), dudas: limitar(dudas) };
}

// Máximo MAX_POR_REGLA por regla; el resto se resume en una línea.
export function limitar(lista, max = MAX_POR_REGLA) {
  const cuenta = new Map();
  const salida = [];
  const extra = new Map();
  for (const h of lista) {
    const n = (cuenta.get(h.regla) ?? 0) + 1;
    cuenta.set(h.regla, n);
    if (n <= max) salida.push(h);
    else extra.set(h.regla, n - max);
  }
  for (const [regla, n] of extra)
    salida.push({
      regla,
      selector: "…",
      medido: `+${n} más`,
      umbral: "",
      recorte: "",
    });
  return salida;
}
