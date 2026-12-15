import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import load0 from "@/app/(interno)/cronograma/[id]/personas/loading";
import load1 from "@/app/(interno)/cronograma/[id]/equipos/[teamId]/loading";
import load2 from "@/app/(interno)/cronograma/[id]/resumen/loading";
import load3 from "@/app/(interno)/cronograma/[id]/ver/loading";
import load4 from "@/app/(interno)/cronograma/[id]/cierre/loading";
import load5 from "@/app/(interno)/personas/[id]/loading";
import load6 from "@/app/(interno)/notas/[id]/loading";
import load7 from "@/app/(interno)/mi-area/equipo/loading";
import load8 from "@/app/(interno)/repertorio/[id]/loading";
import load9 from "@/app/(interno)/material/[id]/loading";
import load10 from "@/app/(interno)/disponibilidad/loading";
import load11 from "@/app/(interno)/disponibilidad/equipo/loading";
import load12 from "@/app/(interno)/cobertura/personas/loading";
import load13 from "@/app/(interno)/cronograma/catalogos/loading";
import load14 from "@/app/(interno)/cronograma/contenidos/loading";
import load15 from "@/app/(interno)/cronograma/nueva/loading";
import load16 from "@/app/(interno)/practica/loading";

const loaders: Record<string, () => React.ReactElement> = {
  "cronograma/[id]/personas": load0,
  "cronograma/[id]/equipos/[teamId]": load1,
  "cronograma/[id]/resumen": load2,
  "cronograma/[id]/ver": load3,
  "cronograma/[id]/cierre": load4,
  "personas/[id]": load5,
  "notas/[id]": load6,
  "mi-area/equipo": load7,
  "repertorio/[id]": load8,
  "material/[id]": load9,
  disponibilidad: load10,
  "disponibilidad/equipo": load11,
  "cobertura/personas": load12,
  "cronograma/catalogos": load13,
  "cronograma/contenidos": load14,
  "cronograma/nueva": load15,
  practica: load16,
};

// Detail screens that show a skeleton while the server reads (fluidity, batch 2).
const SCREENS = [
  "cronograma/[id]/personas",
  "cronograma/[id]/equipos/[teamId]",
  "cronograma/[id]/resumen",
  "cronograma/[id]/ver",
  "cronograma/[id]/cierre",
  "personas/[id]",
  "notas/[id]",
  "mi-area/equipo",
  "repertorio/[id]",
  "material/[id]",
  "disponibilidad",
  "disponibilidad/equipo",
  "cobertura/personas",
  "cronograma/catalogos",
  "cronograma/contenidos",
  "cronograma/nueva",
  "practica",
];

describe("loading skeletons of detail screens", () => {
  it.each(SCREENS)("%s has its own skeleton with a label", (screen) => {
    const file = `src/app/(interno)/${screen}/loading.tsx`;
    expect(existsSync(file)).toBe(true);
    const source = readFileSync(file, "utf8");
    expect(source).toContain('from "@/components/page-skeleton"');
    expect(source).toMatch(/label="Cargando/);
  });

  it.each(SCREENS)(
    "%s renders skeleton blocks and its announcement",
    (screen) => {
      const loader = loaders[screen];
      expect(loader).toBeDefined();
      const html = renderToStaticMarkup(loader());
      expect(html).toContain('class="skeleton');
      expect(html).toContain("Cargando");
    },
  );

  it("login and sign-up forms keep no skeleton (they answer at once)", () => {
    for (const screen of ["ingresar", "registro", "recuperar", "salida"]) {
      expect(existsSync(`src/app/${screen}/loading.tsx`)).toBe(false);
    }
  });
});
