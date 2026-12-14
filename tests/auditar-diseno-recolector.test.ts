import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { recolectar } from "../scripts/lib/auditar-diseno-recolector.mjs";

// Prueba el recolector contra HTML estático en Chrome real (una sola página).
// Si Chrome no está instalado, la suite se omite.
let browser: Browser | null = null;
let page: Page;
beforeAll(async () => {
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  } catch {
    browser = null;
  }
});
afterAll(async () => {
  await browser?.close();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const medir = async (html: string): Promise<any> => {
  await page.setContent(`<body><main>${html}</main></body>`);
  return page.evaluate(recolectar);
};

describe("auditar-diseno · recolector (Chrome real)", () => {
  it("ignora lo oculto a propósito (sr-only, opacidad 0) y lo de un details cerrado", async (ctx) => {
    if (!browser) return ctx.skip();
    const f = await medir(`
      <button class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;padding:0;border:0">Buscar</button>
      <a href="/x" style="opacity:0;display:block;width:44px;height:10px">+</a>
      <details><summary>Más</summary><form><input name="a"><button class="button-primary">Ok</button></form></details>
      <button style="height:30px">Chico</button>`);
    const hs = f.controles.filter((c: { tipo: string }) => c.tipo === "boton");
    expect(hs.map((c: { h: number }) => c.h)).toEqual([30]);
    expect(f.campos).toEqual([]);
    expect(f.botones.filter((b: { primario: boolean }) => b.primario)).toEqual(
      [],
    );
  });

  it("repetido-con-form exige un <form> propio en cada bloque", async (ctx) => {
    if (!browser) return ctx.skip();
    const filas = (n: number, propio: boolean) =>
      Array.from({ length: n }, () =>
        propio
          ? `<li class="b"><form><input name="x"></form></li>`
          : `<li class="b"><label><input type="checkbox"></label></li>`,
      ).join("");
    const ajeno = await medir(`<form><ul>${filas(5, false)}</ul></form>`);
    expect(ajeno.repetidos.every((r: { conForm: boolean }) => !r.conForm)).toBe(
      true,
    );
    const propio = await medir(`<ul>${filas(5, true)}</ul>`);
    expect(
      propio.repetidos.some(
        (r: { conForm: boolean; n: number }) => r.conForm && r.n === 5,
      ),
    ).toBe(true);
  });

  it("cuenta hermanos con texto junto a un «Sin …»", async (ctx) => {
    if (!browser) return ctx.skip();
    const f = await medir(`
      <section class="panel"><h2>Obs</h2><p class="muted">Todavía no hay observaciones.</p></section>
      <li><a href="/a">Ensayo</a><p class="muted">Sin enlace</p></li>
      <article><h3>Ana</h3><p class="muted">Sin cuenta vinculada · Pendiente</p></article>`);
    const por = Object.fromEntries(
      f.vacios.map((v: { recorte: string; hermanosConTexto: number }) => [
        v.recorte.slice(0, 12),
        v.hermanosConTexto,
      ]),
    );
    expect(por["Todavía no h"]).toBe(0);
    expect(por["Sin enlace ⟨"]).toBe(1);
    expect(f.vacios.find((v: { meta: boolean }) => v.meta)).toBeTruthy();
  });

  it("clasifica cada título por su función, no por su etiqueta", async (ctx) => {
    if (!browser) return ctx.skip();
    const f = await medir(`
      <h1>Pantalla</h1>
      <h2>Grupo</h2>
      <section class="panel"><h2 class="section-heading">Seccion en tarjeta</h2></section>
      <div class="section-title"><h2>Seccion envuelta</h2></div>
      <section class="panel"><h2>Tarjeta</h2><h3>Fila de tarjeta</h3></section>
      <section class="panel"><h3>Tarjeta h3</h3></section>
      <h2 class="item-title">Item h2</h2>
      <ul><li><h3>Item de lista</h3></li></ul>
      <ul><li class="panel"><h2>Tarjeta de lista</h2></li></ul>
      <nav><h2>Mes</h2></nav>
      <div class="panel empty empty-state"><h2>Vacio</h2></div>
      <div class="panel empty empty-state empty-state-page"><h1>Sin acceso</h1></div>
      <p>Texto</p>`);
    const por = Object.fromEntries(
      f.textos.map((t: { recorte: string; funcion?: string }) => [
        t.recorte.split(" ⟨")[0],
        t.funcion,
      ]),
    );
    expect(por).toEqual({
      Pantalla: "pantalla",
      Grupo: "seccion",
      "Seccion en tarjeta": "seccion",
      "Seccion envuelta": "seccion",
      Tarjeta: "tarjeta",
      "Fila de tarjeta": "item",
      "Tarjeta h3": "tarjeta",
      "Item h2": "item",
      "Item de lista": "item",
      "Tarjeta de lista": "tarjeta",
      Mes: undefined,
      Vacio: "vacio",
      "Sin acceso": "pantalla",
      Texto: undefined,
    });
  });
});
