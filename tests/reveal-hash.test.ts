import { afterEach, expect, it, vi } from "vitest";
import { revealHash } from "../src/components/ui/reveal-hash";

afterEach(() => vi.unstubAllGlobals());

/** A fold inside another one, with the linked card inside. */
function page(hash: string) {
  const outer = { open: false, parentElement: null };
  const inner = { open: false, parentElement: { closest: () => outer } };
  const card = { closest: () => inner, scrollIntoView: vi.fn() };
  vi.stubGlobal("location", { hash });
  vi.stubGlobal("document", {
    getElementById: (id: string) => (id === "respuesta-1" ? card : null),
  });
  return { outer, inner, card };
}

it("lleva a la tarjeta del enlace y abre los pliegues que la tapan", () => {
  const { outer, inner, card } = page("#respuesta-1");
  revealHash();
  expect(inner.open).toBe(true);
  expect(outer.open).toBe(true);
  expect(card.scrollIntoView).toHaveBeenCalledOnce();
});

it("no mueve nada sin ancla, con una que no existe o que no es de la pantalla", () => {
  for (const [hash, linked] of [
    ["", undefined],
    ["#otra", undefined],
    ["#respuesta-1", /^#puesto-/],
  ] as const) {
    const { card } = page(hash);
    revealHash(linked);
    expect(card.scrollIntoView).not.toHaveBeenCalled();
  }
});
