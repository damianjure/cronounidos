import { expect, it, vi } from "vitest";
import { copyLyrics } from "@/lib/music/copy-lyrics";

// V2 E20 T9: «Letra copiada» solo tras éxito comprobado del navegador.
it("avisa solo cuando el navegador copió", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  await expect(copyLyrics({ writeText }, "Letra")).resolves.toBe(true);
  expect(writeText).toHaveBeenCalledWith("Letra");
});
it("no avisa si copiar falla o no hay portapapeles", async () => {
  await expect(
    copyLyrics(
      { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
      "x",
    ),
  ).resolves.toBe(false);
  await expect(copyLyrics(undefined, "x")).resolves.toBe(false);
  await expect(copyLyrics({ writeText: vi.fn() }, "  ")).resolves.toBe(false);
});
