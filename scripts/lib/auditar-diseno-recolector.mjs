// Recolector del DOM: se serializa y corre DENTRO de la página (page.evaluate),
// por eso es autocontenido (sin imports ni variables externas). Solo mide y
// devuelve datos planos; los umbrales viven en auditar-diseno-reglas.mjs.
export function recolectar() {
  const main = document.querySelector("main");
  if (!main) return { sinMain: true };
  const CARDS = ".panel,.home-next,.account-cover";
  const ENFASIS = '.home-next,[data-emphasis],[class*="emphasis"]';
  const px = (v) => Math.round(parseFloat(v));
  const st = (e) => getComputedStyle(e);
  // Chrome da rectángulo a lo que hay dentro de un <details> cerrado: se descarta
  // todo lo que no sea su <summary>.
  const cerrado = (e) => {
    for (let x = e; x.parentElement; x = x.parentElement) {
      const d = x.parentElement;
      if (d.tagName === "DETAILS" && !d.open && x.tagName !== "SUMMARY")
        return true;
    }
    return false;
  };
  const vis = (e) => {
    const r = e.getBoundingClientRect();
    // Menos de 3 px o opacidad 0: oculto a propósito (sr-only, controles que
    // aparecen al enfocar); no es un control táctil ni texto a la vista.
    if (r.width < 3 || r.height < 3 || cerrado(e)) return false;
    const s = st(e);
    return (
      s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0"
    );
  };
  const rgba = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const p = m[1]
        .split(/[ ,/]+/)
        .filter(Boolean)
        .map(Number);
      return [p[0], p[1], p[2], p[3] ?? 1];
    }
    const c = document.createElement("canvas").getContext("2d");
    c.fillStyle = "#000";
    c.fillStyle = s;
    c.fillRect(0, 0, 1, 1);
    const d = c.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const nombre = (e) => {
    const cls = [...e.classList].slice(0, 2).join(".");
    return e.tagName.toLowerCase() + (cls ? "." + cls : "");
  };
  const sel = (e) => {
    const partes = [];
    for (
      let x = e, i = 0;
      x && x !== document.body && i < 3;
      x = x.parentElement, i++
    )
      partes.unshift(
        nombre(x) +
          (x.parentElement
            ? `:nth-child(${[...x.parentElement.children].indexOf(x) + 1})`
            : ""),
      );
    return partes.join(" > ");
  };
  const recorte = (e) =>
    (e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50) +
    " ⟨" +
    e.outerHTML.replace(/\s+/g, " ").slice(0, 100) +
    "⟩";
  const todos = (q) => [...main.querySelectorAll(q)].filter(vis);
  const base = (e) => ({ sel: sel(e), recorte: recorte(e) });
  const capasDe = (e) => {
    const capas = [];
    for (let x = e.parentElement; x; x = x.parentElement) {
      const c = rgba(st(x).backgroundColor);
      if (c[3] > 0) capas.push(c);
      if (c[3] >= 1) break;
    }
    return capas;
  };
  const etiqueta = (e) =>
    [
      e.name,
      e.id,
      e.getAttribute("aria-label"),
      e.labels && e.labels[0] ? e.labels[0].textContent : "",
      e.closest("fieldset")?.querySelector("legend")?.textContent ?? "",
    ].join(" ");

  // The role a title plays on screen; the tag alone does not tell it.
  const funcionDe = (e) => {
    if (e.tagName === "H1") return "pantalla";
    if (e.matches(".item-title")) return "item";
    // «Reuniones» on a computer: the chosen meeting's name.
    if (e.matches(".desk-ink h2")) return "reunion";
    if (e.matches(".detail-sheet-header h2")) return "hoja";
    if (e.matches(":is(.section-tabs,.view-tabs) > :is(a,button)"))
      return "pestana";
    if (
      e.matches(
        ".section-heading,.inicio-group-title,.section-title > h2,.desk-section > h3",
      )
    )
      return "seccion";
    if (!e.matches("h2,h3,h4")) return undefined;
    if (e.closest(".empty,.empty-state")) return "vacio";
    // A label sharing a row with buttons (the month) is not a section title.
    if (e.closest("nav")) return undefined;
    const tarjeta = e.closest(CARDS);
    const fila = e.closest("li,tr,.member-row");
    // A row inside a card is an item; a row that is the card is a card.
    if (fila && !(tarjeta && fila.contains(tarjeta))) return "item";
    if (tarjeta)
      return tarjeta.querySelector("h1,h2,h3,h4") === e ? "tarjeta" : "item";
    if (e.tagName === "H2") return "seccion";
    return e.tagName === "H3" ? "item" : undefined;
  };

  // Textos: elementos con texto propio.
  const textos = [];
  for (const e of main.querySelectorAll("*")) {
    if (!vis(e)) continue;
    const propio = [...e.childNodes].some(
      (n) => n.nodeType === 3 && n.textContent.trim(),
    );
    if (!propio) continue;
    const s = st(e);
    textos.push({
      ...base(e),
      tag: e.tagName.toLowerCase(),
      size: px(s.fontSize),
      weight: Number(s.fontWeight),
      funcion: funcionDe(e),
    });
  }

  // Controles táctiles.
  const controles = [];
  const botonesQ =
    'a.button,button,.button,[role="button"],input[type="submit"],input[type="button"],.icon-button';
  for (const e of todos(botonesQ)) {
    if (e.closest(".editor-insert-row")) continue; // «+» de 24 con zona táctil de 44
    controles.push({
      ...base(e),
      tipo: "boton",
      h: Math.round(e.getBoundingClientRect().height),
    });
  }
  for (const e of todos("summary"))
    controles.push({
      ...base(e),
      tipo: "resumen",
      h: Math.round(e.getBoundingClientRect().height),
    });
  for (const e of todos(
    ".tap-list > *,.member-row,.directory li,.directory-row,li > a",
  ))
    if (!e.matches(botonesQ) && !e.matches("summary") && !e.closest("p"))
      controles.push({
        ...base(e),
        tipo: "fila",
        h: Math.round(e.getBoundingClientRect().height),
      });
  for (const e of todos("a"))
    if (
      !e.matches(botonesQ) &&
      !e.matches(".pill") &&
      !e.closest("p") &&
      !e.closest("li") &&
      st(e).display !== "inline"
    )
      controles.push({
        ...base(e),
        tipo: "enlace-fila",
        h: Math.round(e.getBoundingClientRect().height),
      });
  for (const e of todos(".pill,.st,.chip"))
    controles.push({
      ...base(e),
      tipo: "pastilla",
      h: Math.round(e.getBoundingClientRect().height),
      size: px(st(e).fontSize),
    });

  // Tarjetas dentro de tarjetas.
  const tarjetas = todos(CARDS).map((e) => ({
    ...base(e),
    dentroDeTarjeta: !!e.parentElement?.closest(CARDS),
  }));

  // Enlaces subrayados.
  const enlaces = todos("a").map((e) => ({
    ...base(e),
    subrayado: st(e).textDecorationLine.includes("underline"),
    enParrafo: !!e.closest("p"),
    enLinkAction: e.matches(".link-action"),
    esVolver: /^\s*←/.test(e.textContent || ""),
    esBackLink: e.classList.contains("back-link"),
  }));

  // Párrafos (texto explicativo, ayuda).
  const parrafos = todos("p").map((e) => {
    const det = e.closest("details");
    return {
      ...base(e),
      largo: (e.textContent || "").trim().length,
      atenuado: !!e.closest(".muted"),
      enDetails: !!det,
      enPageHelp: !!e.closest("details.page-help"),
      resumen: det?.querySelector(":scope > summary")?.textContent ?? "",
      tarjeta: sel(e.closest(CARDS) ?? main),
    };
  });

  // Botones primarios.
  const botones = todos("button,a.button,.button").map((e) => {
    const form = e.closest("form");
    return {
      ...base(e),
      primario: e.matches(".button-primary"),
      deshabilitado: !!e.disabled,
      enFormAbierto:
        !!form &&
        [
          ...form.querySelectorAll("input:not([type=hidden]),textarea,select"),
        ].some(vis),
      enFila: !!e.closest("li,tr,.member-row,[class*='-row']"),
      texto: (e.textContent || "").trim().slice(0, 40),
    };
  });

  // Familias de color de estado.
  const tonos = todos(".pill,.st,.chip,.badge").map((e) => ({
    ...base(e),
    tono: e.getAttribute("data-tone"),
    esPill: e.matches(".pill"),
  }));

  // Elegir personas o equipos.
  const grupos = new Map();
  for (const e of todos('input[type="checkbox"]')) {
    const g = e.closest("fieldset,form,ul,ol,section") ?? main;
    const r = grupos.get(g) ?? { ...base(g), n: 0, pista: "" };
    r.n++;
    if (r.n <= 3)
      r.pista += " " + etiqueta(e) + " " + (g.textContent || "").slice(0, 60);
    grupos.set(g, r);
  }
  const casillas = [...grupos.values()];
  const selects = todos("select").map((e) => ({
    ...base(e),
    opciones: e.options.length,
    pista: etiqueta(e),
  }));

  // Hermanos iguales con formulario abierto.
  const repetidos = [];
  const visto = new Set();
  for (const e of main.querySelectorAll("*")) {
    const padre = e.parentElement;
    if (!padre || visto.has(padre) || !vis(e)) continue;
    const firma = nombre(e);
    const iguales = [...padre.children].filter(
      (x) => nombre(x) === firma && vis(x),
    );
    if (iguales.length > 3) {
      visto.add(padre);
      repetidos.push({
        ...base(e),
        n: iguales.length,
        // Cada bloque trae SU PROPIO <form> con campos a la vista (no cuenta
        // un bloque que solo está dentro de un formulario ajeno).
        conForm: iguales.every((x) =>
          [x.matches("form") ? x : null, ...x.querySelectorAll("form")]
            .filter(Boolean)
            .some((f) =>
              [
                ...f.querySelectorAll(
                  "input:not([type=hidden]),textarea,select",
                ),
              ].some(vis),
            ),
        ),
      });
    }
  }

  // Campos con caja visible.
  const campos = todos(
    "input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=submit]):not([type=button]),textarea,select",
  ).map((e) => {
    const s = st(e);
    return {
      ...base(e),
      anchoBorde: Math.max(
        ...["Top", "Right", "Bottom", "Left"].map(
          (l) => px(s["border" + l + "Width"]) || 0,
        ),
      ),
      estiloBorde: s.borderTopStyle,
      borde: rgba(s.borderTopColor),
      relleno: rgba(s.backgroundColor),
      capasPadre: capasDe(e),
      // A wrapper that hugs the field (search bar with its icon) can draw the
      // box instead of the input: its border counts when it is at most twice
      // the field's height, so a whole panel never stands in for a field.
      envoltorio: (() => {
        const w = e.parentElement;
        if (!w || w.matches("label,body,main")) return null;
        const h = e.getBoundingClientRect().height;
        if (!h || w.getBoundingClientRect().height > 2 * h) return null;
        const ws = st(w);
        return {
          anchoBorde: Math.max(
            ...["Top", "Right", "Bottom", "Left"].map(
              (l) => px(ws["border" + l + "Width"]) || 0,
            ),
          ),
          estiloBorde: ws.borderTopStyle,
          borde: rgba(ws.borderTopColor),
          capasPadre: capasDe(w),
        };
      })(),
    };
  });

  // Estados vacíos.
  const RX = /^\s*(Todav[ií]a no hay|Sin |No hay)/;
  const vacios = [];
  for (const e of todos("p,h2,h3,h4,li,div,td,dd")) {
    const propio = [...e.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join("")
      .trim();
    if (!RX.test(propio) || e.closest(".pill,.st,.chip")) continue;
    // «Sin asignar» + pastilla es un rótulo de estado, no un estado vacío.
    if (e.querySelector(".pill,.st,.chip")) continue;
    const empty = e.closest(".empty,.empty-state");
    vacios.push({
      ...base(e),
      // Otros bloques con texto junto a este (sin contar títulos): si hay, es
      // un valor o rótulo dentro de una fila, no el estado vacío de la sección.
      hermanosConTexto: [...(e.parentElement?.children ?? [])].filter(
        (x) =>
          x !== e &&
          !x.matches("h1,h2,h3,h4,h5,h6,summary,script,style") &&
          (x.textContent || "").trim() &&
          vis(x),
      ).length,
      // DESIGN «Sección vacía»: a card with its own title and one grey line
      // («Todavía no hay…») is the section's empty state; EmptyState is for
      // the whole screen.
      seccionConTitulo:
        e.matches("p.muted") &&
        !!e.parentElement?.querySelector(
          ":scope > :is(h2,h3,h4,summary,.panel-title,legend)",
        ),
      // «A · B»: línea de datos de un ítem (autor · estado), no un vacío.
      meta: / · /.test((e.textContent || "").trim()),
      enEmptyState: !!empty,
      enEnfasis: !!empty && !!empty.closest(ENFASIS),
      enlaceSubrayado:
        !!empty &&
        [...empty.querySelectorAll("a")].some(
          (a) =>
            !a.matches(".button") &&
            st(a).textDecorationLine.includes("underline"),
        ),
    });
  }

  return {
    ancho: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    textos,
    controles,
    tarjetas,
    enlaces,
    parrafos,
    botones,
    tonos,
    casillas,
    selects,
    repetidos,
    campos,
    vacios,
  };
}
