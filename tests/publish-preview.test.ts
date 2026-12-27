import { describe, expect, it } from "vitest";
import { describePublish, notifiedText } from "@/lib/editor/publish-preview";

const base = {
  recipients: 9,
  positions: { unassigned: 0, pending: 0, criticalUnassigned: 0 },
};
describe("ventana de publicación", () => {
  const first = (p: Parameters<typeof describePublish>[0]) =>
    describePublish(p, undefined, { firstPublish: true }).facts;
  it("la primera vez dice a cuántas personas, a los Responsables y por dónde", () => {
    expect(first(base)).toEqual([
      "Se avisará a 9 personas y a los Responsables de equipo, en la app y por correo.",
    ]);
    expect(first({ ...base, recipients: 1 })).toEqual([
      "Se avisará a 1 persona y a los Responsables de equipo, en la app y por correo.",
    ]);
  });
  it("al republicar no muestra un número: solo a quienes les cambió algo", () => {
    for (const recipients of [0, 1, 9])
      expect(describePublish({ ...base, recipients }).facts).toEqual([
        "Se avisará solo a quienes les cambió algo, en la app y por correo.",
      ]);
  });
  it("la primera vez, sin nadie con cuenta, no dice que nadie se entera si un Responsable sí", () => {
    expect(first({ ...base, recipients: 0 })).toEqual([
      "Nadie recibe aviso: todavía no hay personas asignadas.",
    ]);
    expect(
      first({
        ...base,
        recipients: 0,
        positions: { unassigned: 2, pending: 0, criticalUnassigned: 0 },
      }),
    ).toEqual([
      "Se avisará solo a los Responsables de equipo, en la app y por correo.",
    ]);
  });
  it("junta lo que hay que mirar en una lista aparte, lo más grave primero", () => {
    expect(
      describePublish({
        ...base,
        overlaps: 1,
        positions: { unassigned: 2, pending: 1, criticalUnassigned: 1 },
      }).review,
    ).toEqual([
      "1 solapamiento de horario",
      "1 puesto crítico sin asignar",
      "1 puesto sin asignar",
      "1 pendiente",
    ]);
    expect(describePublish({ ...base, overlaps: 2 }).review).toEqual([
      "2 solapamientos de horario",
    ]);
  });
  it("sin pendientes no hay lista", () => {
    expect(describePublish({ ...base, overlaps: 0 }).review).toEqual([]);
    expect(describePublish(base).review).toEqual([]);
  });
  it("aclara a qué asignados no les llega", () => {
    expect(
      first({ ...base, recipients: 0, assignedWithoutAccount: 6 }),
    ).toEqual([
      "Se avisará solo a los Responsables de equipo, en la app y por correo.",
      "6 asignados no tienen cuenta y no reciben aviso.",
    ]);
    expect(
      first({ ...base, recipients: 3, assignedWithoutAccount: 1 })[1],
    ).toBe("1 asignado no tiene cuenta y no recibe aviso.");
    expect(
      describePublish({ ...base, assignedWithoutAccount: 1 }).facts[1],
    ).toBe("1 asignado no tiene cuenta y no recibe aviso.");
  });
  it("dice que la reunión se ve en el enlace público solo si es cierto", () => {
    expect(describePublish({ ...base, onPublicAgenda: true }).facts).toContain(
      "Quien tenga el enlace público va a ver el programa.",
    );
    for (const p of [base, { ...base, onPublicAgenda: false }])
      expect(describePublish(p).facts.join(" ")).not.toContain(
        "enlace público",
      );
  });
  it("cada línea entra en 100 caracteres", () => {
    const { review, facts } = describePublish(
      {
        recipients: 0,
        assignedWithoutAccount: 25,
        onPublicAgenda: true,
        overlaps: 12,
        positions: { unassigned: 30, pending: 20, criticalUnassigned: 15 },
      },
      { from: "2026-09-27", to: "2026-09-30" },
    );
    for (const line of [...review, ...facts])
      expect(line.length).toBeLessThanOrEqual(100);
  });
});

describe("publicar con fecha nueva", () => {
  it("dice de qué día a qué día pasa y que hay que confirmar de nuevo", () => {
    const text = describePublish(
      {
        ...base,
        overlaps: 1,
        positions: { unassigned: 2, pending: 3, criticalUnassigned: 0 },
      },
      { from: "2026-12-20", to: "2026-12-26" },
    );
    expect(text.facts.slice(0, 2)).toEqual([
      "Pasa del 20 de diciembre de 2026 al 26 de diciembre de 2026.",
      "Quienes confirmaron confirman de nuevo.",
    ]);
    // Everyone answers again, so «por confirmar» would be noise.
    expect(text.review).toEqual([
      "1 solapamiento de horario",
      "2 puestos sin asignar",
    ]);
  });
});

describe("el cartel avisa lo que falta (18/12/2026)", () => {
  it("suma actividades sin responsable y equipos sin puestos a «Para revisar»", () => {
    const { review } = describePublish(
      {
        ...base,
        teamsWithoutPositions: ["Programa", "Sonido"],
        positions: { unassigned: 1, pending: 0, criticalUnassigned: 0 },
      },
      undefined,
      { withoutResponsible: 3, firstPublish: true },
    );
    expect(review).toEqual([
      "3 actividades sin responsable",
      "Programa y Sonido sin puestos",
      "1 puesto sin asignar",
    ]);
  });
  it("singular y tres equipos", () => {
    const { review } = describePublish(
      { ...base, teamsWithoutPositions: ["A", "B", "C"] },
      undefined,
      { withoutResponsible: 1 },
    );
    expect(review).toEqual([
      "1 actividad sin responsable",
      "A, B y C sin puestos",
    ]);
  });
  it("el título dice «la reunión» solo la primera vez y sin fecha nueva", () => {
    const title = (
      firstPublish: boolean,
      move?: { from: string; to: string },
    ) => describePublish(base, move, { firstPublish }).title;
    expect(title(true)).toBe("¿Publicar la reunión?");
    expect(title(false)).toBe("¿Publicar los cambios?");
    expect(title(true, { from: "2026-12-20", to: "2026-12-27" })).toBe(
      "¿Publicar la fecha nueva?",
    );
  });
  it("con algo para revisar el botón dice «Publicar igual»; sin nada, «Publicar»; nunca bloquea", () => {
    expect(describePublish(base).confirmLabel).toBe("Publicar");
    expect(
      describePublish(base, undefined, { withoutResponsible: 2 }).confirmLabel,
    ).toBe("Publicar igual");
    expect(describePublish({ ...base, overlaps: 1 }).confirmLabel).toBe(
      "Publicar igual",
    );
  });
  it("con fecha nueva lo ya conocido sigue igual: sin «por confirmar» y con el aviso de fecha", () => {
    const { review, facts } = describePublish(
      {
        ...base,
        positions: { unassigned: 0, pending: 4, criticalUnassigned: 0 },
      },
      { from: "2026-12-20", to: "2026-12-27" },
    );
    expect(review).toEqual([]);
    expect(facts[1]).toBe("Quienes confirmaron confirman de nuevo.");
  });
});

describe("después de publicar", () => {
  it("dice a cuántas personas se avisó", () => {
    expect(notifiedText({ people: 14, mailFrom8: false })).toBe(
      "Se avisó a 14 personas.",
    );
    expect(notifiedText({ people: 1, mailFrom8: false })).toBe(
      "Se avisó a 1 persona.",
    );
    expect(notifiedText({ people: 0, mailFrom8: false })).toBe(
      "No hizo falta avisar a nadie.",
    );
  });
  it("entre las 22 y las 8 avisa que los correos esperan", () => {
    expect(notifiedText({ people: 3, mailFrom8: true })).toBe(
      "Se avisó a 3 personas. Los correos salen desde las 8.",
    );
  });
});
