import { describe, expect, it } from "vitest";
import {
  evaluar,
  limitar,
  ratio,
} from "../scripts/lib/auditar-diseno-reglas.mjs";

const it0 = { sel: "main > p", recorte: "x" };
const BLANCO = [255, 255, 255, 1];
const foto = (extra: Record<string, unknown> = {}) => ({
  ancho: 360,
  scrollWidth: 360,
  ...extra,
});
const reglas = (r: { regla: string }[]) => r.map((h) => h.regla);

describe("auditar-diseno · reglas", () => {
  const titulo = (funcion: string, size: number, weight: number) =>
    evaluar(foto({ textos: [{ ...it0, tag: "h2", funcion, size, weight }] }));

  it("1 nombre de la reunión elegida: 28 a cualquier ancho", () => {
    expect(titulo("reunion", 28, 700)).toEqual({ fallas: [], dudas: [] });
    expect(reglas(titulo("reunion", 18, 800).fallas)).toEqual(["texto-titulo"]);
  });

  it("1 título de sección: 18/800 pasa, cualquier otro falla", () => {
    expect(titulo("seccion", 18, 800)).toEqual({ fallas: [], dudas: [] });
    for (const [size, weight] of [
      [20, 700],
      [14, 600],
      [20, 800],
      [16, 600],
    ])
      expect(reglas(titulo("seccion", size, weight).fallas)).toEqual([
        "texto-titulo",
      ]);
  });

  it("1 título de hoja: 18/800", () => {
    expect(titulo("hoja", 18, 800)).toEqual({ fallas: [], dudas: [] });
    expect(reglas(titulo("hoja", 16, 700).fallas)).toEqual(["texto-titulo"]);
  });

  it("1 la letra de una pestaña mide 16", () => {
    expect(titulo("pestana", 16, 600)).toEqual({ fallas: [], dudas: [] });
    expect(reglas(titulo("pestana", 14, 600).fallas)).toEqual([
      "texto-pestana",
    ]);
  });

  it("1 título de tarjeta: 16/700 pasa, 16/600 es duda, 18 y 20 fallan", () => {
    expect(titulo("tarjeta", 16, 700)).toEqual({ fallas: [], dudas: [] });
    expect(reglas(titulo("tarjeta", 16, 600).dudas)).toEqual([
      "texto-peso-titulo",
    ]);
    expect(reglas(titulo("tarjeta", 20, 700).fallas)).toEqual(["texto-titulo"]);
    expect(reglas(titulo("tarjeta", 18, 800).fallas)).toEqual(["texto-titulo"]);
  });

  it("1 título de estado vacío va en 18/800", () => {
    expect(titulo("vacio", 18, 800)).toEqual({ fallas: [], dudas: [] });
    expect(reglas(titulo("vacio", 20, 800).fallas)).toEqual(["texto-titulo"]);
  });

  it("1 el título de ítem va en 16 aunque sea un h2", () => {
    expect(titulo("item", 16, 600)).toEqual({ fallas: [], dudas: [] });
    expect(reglas(titulo("item", 20, 700).fallas)).toEqual(["texto-titulo"]);
  });

  it("1 texto bajo 14 px falla; 14 pasa", () => {
    expect(
      reglas(
        evaluar(foto({ textos: [{ ...it0, tag: "p", size: 12, weight: 400 }] }))
          .fallas,
      ),
    ).toContain("texto-minimo");
    expect(
      evaluar(foto({ textos: [{ ...it0, tag: "p", size: 14, weight: 400 }] }))
        .fallas,
    ).toEqual([]);
  });

  it("1 títulos 28/16/16 y pesos 400/600/700", () => {
    const mal = evaluar(
      foto({
        textos: [
          { ...it0, tag: "h1", funcion: "pantalla", size: 24, weight: 500 },
        ],
      }),
    );
    expect(reglas(mal.fallas)).toEqual(["texto-peso", "texto-titulo"]);
    const bien = evaluar(
      foto({
        textos: [
          { ...it0, tag: "h1", funcion: "pantalla", size: 28, weight: 700 },
          { ...it0, tag: "h2", funcion: "tarjeta", size: 16, weight: 700 },
          { ...it0, tag: "h3", funcion: "item", size: 16, weight: 600 },
        ],
      }),
    );
    expect(bien).toEqual({ fallas: [], dudas: [] });
    expect(
      evaluar(
        foto({
          ancho: 1280,
          textos: [
            { ...it0, tag: "h1", funcion: "pantalla", size: 36, weight: 700 },
          ],
        }),
      ).fallas,
    ).toEqual([]);
  });

  // Owner, 12/12/2026: the meeting title is 28 px (it was 30 from 07/12/2026).
  it("1 el título de la reunión va a 28 px; 30 o 32 son falla", () => {
    const meeting = (size: number) =>
      evaluar(
        foto({
          textos: [
            {
              ...it0,
              tag: "h1",
              funcion: "pantalla",
              size,
              weight: 800,
              sel: "div.page-heading.meeting-heading > div > h1",
            },
          ],
        }),
      ).fallas;
    expect(meeting(28)).toEqual([]);
    expect(reglas(meeting(32))).toEqual(["texto-titulo"]);
    expect(reglas(meeting(30))).toEqual(["texto-titulo"]);
  });

  it("1 título de pantalla en 600 es duda, no falla", () => {
    const r = evaluar(
      foto({
        textos: [
          { ...it0, tag: "h1", funcion: "pantalla", size: 28, weight: 600 },
        ],
      }),
    );
    expect(r.fallas).toEqual([]);
    expect(reglas(r.dudas)).toEqual(["texto-peso-titulo"]);
  });

  it("2 controles bajo 44 px fallan; pastilla ≈24 pasa", () => {
    const r = evaluar(
      foto({
        controles: [
          { ...it0, tipo: "boton", h: 40 },
          { ...it0, tipo: "boton", h: 44 },
        ],
      }),
    );
    expect(reglas(r.fallas)).toEqual(["espacio-44"]);
    expect(
      evaluar(
        foto({ controles: [{ ...it0, tipo: "pastilla", h: 24, size: 14 }] }),
      ),
    ).toEqual({ fallas: [], dudas: [] });
    expect(
      reglas(
        evaluar(
          foto({ controles: [{ ...it0, tipo: "pastilla", h: 32, size: 14 }] }),
        ).dudas,
      ),
    ).toEqual(["espacio-pastilla"]);
  });

  it("3 tarjeta dentro de tarjeta y enlace subrayado fuera de <p> fallan", () => {
    const mal = evaluar(
      foto({
        tarjetas: [{ ...it0, dentroDeTarjeta: true }],
        enlaces: [{ ...it0, subrayado: true, enParrafo: false }],
      }),
    );
    expect(reglas(mal.fallas)).toEqual([
      "estructura-tarjeta-en-tarjeta",
      "estructura-enlace-subrayado",
    ]);
    const bien = evaluar(
      foto({
        tarjetas: [{ ...it0, dentroDeTarjeta: false }],
        enlaces: [
          { ...it0, subrayado: true, enParrafo: true, enLinkAction: true },
          { ...it0, subrayado: false, enParrafo: false },
        ],
      }),
    );
    expect(bien.fallas).toEqual([]);
  });

  it("3 un «← volver» sin la clase .back-link falla; con el chip pasa", () => {
    const mal = evaluar(
      foto({ enlaces: [{ ...it0, esVolver: true, esBackLink: false }] }),
    );
    expect(reglas(mal.fallas)).toEqual(["estructura-volver"]);
    const bien = evaluar(
      foto({ enlaces: [{ ...it0, esVolver: true, esBackLink: true }] }),
    );
    expect(bien.fallas).toEqual([]);
  });

  it("3 «Cómo funciona» sin details.page-help es duda", () => {
    const p = { ...it0, enDetails: true, resumen: "Cómo funciona", largo: 10 };
    expect(
      reglas(evaluar(foto({ parrafos: [{ ...p, enPageHelp: false }] })).dudas),
    ).toEqual(["estructura-ayuda"]);
    expect(
      evaluar(foto({ parrafos: [{ ...p, enPageHelp: true }] })).dudas,
    ).toEqual([]);
  });

  it("4 más de un primario fuera de formulario abierto falla", () => {
    const b = {
      ...it0,
      primario: true,
      enFormAbierto: false,
      enFila: false,
      texto: "Guardar",
    };
    expect(reglas(evaluar(foto({ botones: [b, { ...b }] })).fallas)).toEqual([
      "boton-primario-unico",
    ]);
    expect(
      evaluar(foto({ botones: [b, { ...b, enFormAbierto: true }] })).fallas,
    ).toEqual([]);
  });

  it("4 primario repetido por fila falla; uno solo en fila es duda", () => {
    const b = {
      ...it0,
      primario: true,
      enFormAbierto: true,
      enFila: true,
      texto: "Asignar",
    };
    expect(reglas(evaluar(foto({ botones: [b, { ...b }] })).fallas)).toEqual([
      "boton-primario-fila",
      "boton-primario-fila",
    ]);
    const una = evaluar(foto({ botones: [b] }));
    expect(una.fallas).toEqual([]);
    expect(reglas(una.dudas)).toEqual(["boton-primario-fila"]);
  });

  it("5 párrafo gris de más de 100 caracteres fuera de details es duda, una por tarjeta", () => {
    const p = {
      ...it0,
      atenuado: true,
      enDetails: false,
      enPageHelp: false,
      tarjeta: "t1",
      largo: 140,
    };
    expect(reglas(evaluar(foto({ parrafos: [p, { ...p }] })).dudas)).toEqual([
      "explicativo-largo",
    ]);
    expect(evaluar(foto({ parrafos: [{ ...p, largo: 100 }] })).dudas).toEqual(
      [],
    );
    expect(
      evaluar(foto({ parrafos: [{ ...p, enDetails: true }] })).dudas,
    ).toEqual([]);
  });

  it("6 amarillo y rojo son un solo acento, el de urgencia (DESIGN.md)", () => {
    // «Requerido» (amarillo) y «Crítico» (rojo) cuentan como un solo acento.
    expect(
      evaluar(
        foto({
          tonos: [
            { ...it0, tono: "warn", esPill: false },
            { ...it0, tono: "bad", esPill: true },
            { ...it0, tono: "pending" },
            { ...it0, tono: "danger" },
            { ...it0, tono: "neutral", esPill: true },
          ],
        }),
      ).fallas,
    ).toEqual([]);
  });

  it("no cuenta como acento el reborde verde ni la pastilla sin tono", () => {
    expect(
      evaluar(
        foto({
          tonos: [
            { ...it0, tono: "warn" },
            { ...it0, tono: "ok" },
            { ...it0, tono: "success" },
            { ...it0, tono: null, esPill: true },
          ],
        }),
      ).fallas,
    ).toEqual([]);
  });

  it("7 más de 12 casillas de personas falla; 12 pasa; sin pista es duda", () => {
    expect(
      reglas(
        evaluar(
          foto({ casillas: [{ ...it0, n: 13, pista: "Personas del equipo" }] }),
        ).fallas,
      ),
    ).toEqual(["elegir-casillas"]);
    expect(
      evaluar(foto({ casillas: [{ ...it0, n: 12, pista: "Personas" }] }))
        .fallas,
    ).toEqual([]);
    const duda = evaluar(
      foto({ casillas: [{ ...it0, n: 20, pista: "Días" }] }),
    );
    expect(duda.fallas).toEqual([]);
    expect(reglas(duda.dudas)).toEqual(["elegir-casillas"]);
  });

  it("7 select de personas con más de 12 opciones falla", () => {
    expect(
      reglas(
        evaluar(
          foto({
            selects: [{ ...it0, opciones: 30, pista: "Persona responsable" }],
          }),
        ).fallas,
      ),
    ).toEqual(["elegir-select"]);
    expect(
      evaluar(foto({ selects: [{ ...it0, opciones: 12, pista: "Persona" }] }))
        .fallas,
    ).toEqual([]);
  });

  it("8 más de 3 bloques iguales con formulario abierto falla", () => {
    expect(
      reglas(
        evaluar(foto({ repetidos: [{ ...it0, n: 4, conForm: true }] })).fallas,
      ),
    ).toEqual(["repetido-con-form"]);
    expect(
      evaluar(foto({ repetidos: [{ ...it0, n: 3, conForm: true }] })).fallas,
    ).toEqual([]);
    expect(
      evaluar(foto({ repetidos: [{ ...it0, n: 6, conForm: false }] })).fallas,
    ).toEqual([]);
  });

  it("9 campo sin borde ni relleno visibles falla; borde 3:1 pasa", () => {
    const campo = {
      ...it0,
      anchoBorde: 0,
      estiloBorde: "none",
      borde: [0, 0, 0, 0],
      relleno: [0, 0, 0, 0],
      capasPadre: [BLANCO],
    };
    expect(reglas(evaluar(foto({ campos: [campo] })).fallas)).toEqual([
      "campo-sin-caja",
    ]);
    const claro = {
      ...campo,
      anchoBorde: 1,
      estiloBorde: "solid",
      borde: [240, 240, 240, 1],
    };
    expect(reglas(evaluar(foto({ campos: [claro] })).fallas)).toEqual([
      "campo-sin-caja",
    ]);
    const ok = { ...claro, borde: [118, 118, 118, 1] };
    expect(ratio([118, 118, 118], [255, 255, 255])).toBeGreaterThanOrEqual(3);
    expect(evaluar(foto({ campos: [ok] })).fallas).toEqual([]);
    // A search bar draws the box on the wrapper that hugs the input.
    const envuelto = {
      ...campo,
      envoltorio: {
        anchoBorde: 1,
        estiloBorde: "solid",
        borde: [118, 118, 118, 1],
        capasPadre: [BLANCO],
      },
    };
    expect(evaluar(foto({ campos: [envuelto] })).fallas).toEqual([]);
    const envueltoClaro = {
      ...envuelto,
      envoltorio: { ...envuelto.envoltorio, borde: [240, 240, 240, 1] },
    };
    expect(reglas(evaluar(foto({ campos: [envueltoClaro] })).fallas)).toEqual([
      "campo-sin-caja",
    ]);
  });

  it("10 vacío suelto, en énfasis o con enlace subrayado falla; estándar pasa", () => {
    const v = {
      ...it0,
      enEmptyState: true,
      enEnfasis: false,
      enlaceSubrayado: false,
    };
    expect(evaluar(foto({ vacios: [v] })).fallas).toEqual([]);
    expect(
      reglas(evaluar(foto({ vacios: [{ ...v, enEmptyState: false }] })).fallas),
    ).toEqual(["vacio-suelto"]);
    // DESIGN «Sección vacía»: a titled card with one grey line passes.
    expect(
      evaluar(
        foto({
          vacios: [{ ...v, enEmptyState: false, seccionConTitulo: true }],
        }),
      ).fallas,
    ).toEqual([]);
    expect(
      reglas(evaluar(foto({ vacios: [{ ...v, enEnfasis: true }] })).fallas),
    ).toEqual(["vacio-enfasis"]);
    expect(
      reglas(
        evaluar(foto({ vacios: [{ ...v, enlaceSubrayado: true }] })).fallas,
      ),
    ).toEqual(["vacio-enlace"]);
  });

  it("11 desborde horizontal falla; ajustado pasa", () => {
    expect(reglas(evaluar(foto({ scrollWidth: 400 })).fallas)).toEqual([
      "desborde",
    ]);
    expect(evaluar(foto()).fallas).toEqual([]);
  });

  it("4 un primario deshabilitado o dentro de una fila no cuenta como «único»", () => {
    const b = {
      ...it0,
      primario: true,
      enFormAbierto: false,
      enFila: false,
      texto: "A",
    };
    expect(
      evaluar(foto({ botones: [b, { ...b, deshabilitado: true }] })).fallas,
    ).toEqual([]);
    const fila = evaluar(foto({ botones: [b, { ...b, enFila: true }] }));
    expect(reglas(fila.fallas)).toEqual([]);
  });

  it("10 «Sin …» junto a otros bloques de la fila es rótulo, no estado vacío", () => {
    const v = {
      ...it0,
      enEmptyState: false,
      enEnfasis: false,
      enlaceSubrayado: false,
    };
    expect(
      evaluar(foto({ vacios: [{ ...v, hermanosConTexto: 2 }] })).fallas,
    ).toEqual([]);
    expect(
      reglas(evaluar(foto({ vacios: [{ ...v, hermanosConTexto: 0 }] })).fallas),
    ).toEqual(["vacio-suelto"]);
  });

  it("10 una línea «autor · estado» no es un estado vacío suelto", () => {
    const v = {
      ...it0,
      enEmptyState: false,
      enEnfasis: false,
      enlaceSubrayado: false,
      hermanosConTexto: 0,
    };
    expect(evaluar(foto({ vacios: [{ ...v, meta: true }] })).fallas).toEqual(
      [],
    );
    expect(
      reglas(evaluar(foto({ vacios: [{ ...v, meta: false }] })).fallas),
    ).toEqual(["vacio-suelto"]);
  });

  it("limita a 12 hallazgos por regla y resume el resto", () => {
    const lista = Array.from({ length: 15 }, () => ({
      regla: "r",
      selector: "s",
      medido: "m",
      umbral: "u",
      recorte: "",
    }));
    const out = limitar(lista);
    expect(out).toHaveLength(13);
    expect(out[12].medido).toBe("+3 más");
  });
});
