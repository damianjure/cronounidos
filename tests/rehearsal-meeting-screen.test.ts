import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readEditorSource } from "./helpers/editor-sources";

// Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): el
// ensayo dejó de tener pantallas propias y vive en la reunión. Estas pantallas
// son componentes de servidor que leen Supabase (no se pueden montar sin base),
// así que se verifica el cableado y que las rutas borradas no vuelvan.
const read = (path: string) => readFileSync(path, "utf8");

describe("las pantallas propias del ensayo se borraron", () => {
  it.each([
    "src/app/(interno)/ensayos/page.tsx",
    "src/app/(interno)/ensayos/nuevo/page.tsx",
    "src/app/(interno)/ensayos/[id]/page.tsx",
    "src/app/(interno)/ensayos/actions.ts",
  ])("%s ya no existe", (path) => {
    expect(existsSync(path)).toBe(false);
  });

  it("el filtro «Ensayos» de Crono se retiró (decisión del 02/12/2026)", () => {
    expect(read("src/lib/cronograma-header.ts")).not.toMatch(
      /label: "Ensayos"/,
    );
  });
});

describe("el ensayo se abre en la pantalla de la reunión", () => {
  it("el editor de la reunión muestra la etiqueta y el modo simple", () => {
    const editor = read("src/app/(interno)/cronograma/[id]/editor-content.tsx");
    expect(editor).toMatch(/loadRehearsalInfo/);
    expect(editor).toMatch(/\{rehearsal\.label\}/);
    expect(editor).toMatch(/simple\n/);
  });

  it("la vista de consulta también lleva la etiqueta del ensayo", () => {
    const consult = read(
      "src/app/(interno)/cronograma/[id]/ver/consultation.tsx",
    );
    expect(consult).toMatch(/rehearsal\.label/);
    // El Responsable del equipo llega desde acá al editor de su ensayo.
    expect(consult).toMatch(/rehearsal\?\.manages && !rehearsal\.closed/);
  });

  it("el editor tiene el modo simple del Responsable", () => {
    const component = readEditorSource();
    expect(component).toMatch(/simple\?: boolean;/);
    expect(component).toMatch(/if \(simple\)/);
    expect(component).not.toMatch(/Modo simple: actividades y minutos/);
  });
});

describe("invitar equipos vive en «Personas» de la reunión", () => {
  it("la pantalla de Personas dibuja la sección del ensayo", () => {
    const personas = read(
      "src/app/(interno)/cronograma/[id]/personas/page.tsx",
    );
    expect(personas).toMatch(/EnsayoInvitations/);
    expect(personas).toMatch(
      /hasPersonasScreen\(value\) \|\| Boolean\(rehearsal\?\.manages\)/,
    );
  });

  it("la sección invita, cancela y retira con las acciones de la reunión", () => {
    const section = read("src/components/editor/ensayo-invitations.tsx");
    for (const action of [
      "inviteRehearsalTeam",
      "cancelRehearsalInvitation",
      "withdrawRehearsalTeam",
    ])
      expect(section).toMatch(new RegExp(action));
    // Los textos no se escriben en la sección: salen de los códigos conocidos.
    expect(section).toMatch(/rehearsalPageMessage/);
    expect(read("src/lib/rehearsal.ts")).toMatch(/Invitación enviada\./);
  });

  it("Inicio responde la invitación con la acción de la reunión", () => {
    expect(read("src/app/(interno)/inicio/page.tsx")).toMatch(
      /<RehearsalInvites/,
    );
    const home = read("src/components/rehearsal-invites.tsx");
    expect(home).toMatch(/from "@\/lib\/rehearsal-actions"/);
    expect(home).toMatch(/respondRehearsalInvitation/);
  });
});

describe("«Nueva reunión» ofrece la tarjeta del ensayo", () => {
  it("la pantalla pide los equipos que la persona responde", () => {
    const page = read("src/app/(interno)/cronograma/nueva/page.tsx");
    expect(page).toMatch(/loadMyResponsibleTeams/);
    expect(page).toMatch(/<NewRehearsalForm/);
    expect(page).toMatch(/canEditMeetings/);
  });

  it("la tarjeta pregunta cuándo y a quién invitar", () => {
    const form = read("src/components/editor/new-rehearsal-form.tsx");
    for (const question of ["¿Cuándo?", "¿A quién invitás?"])
      expect(form).toMatch(new RegExp(question.replace(/[¿?]/g, "\\$&")));
    expect(form).toMatch(/Reunión de mi equipo/);
    expect(form).toMatch(/createTeamRehearsal/);
  });
});
