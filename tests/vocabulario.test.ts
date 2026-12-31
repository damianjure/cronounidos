import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Paso 13 · Vocabulario (decisión del 16/11/2026): en lo que ve la persona se
// dice «equipo», no «área»; «Admin» para el rol, no «administrador». Los
// identificadores y las rutas (mi-area, area-prep…) no cambian: solo se
// vigila el texto, así que se ignoran los comentarios y las palabras sin tilde.

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function withoutComments(code: string) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

const files = sources("src").filter(
  // Lista de contraseñas prohibidas y textos que emite la base (se comparan,
  // no se muestran): no son textos para la persona.
  (file) =>
    !file.endsWith("password-policy.ts") && !file.endsWith("lib/db-errors.ts"),
);

function offenders(pattern: RegExp) {
  return files.flatMap((file) =>
    withoutComments(readFileSync(file, "utf8"))
      .split("\n")
      .filter((line) => pattern.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  );
}

describe("vocabulario visible", () => {
  it("dice «equipo» y no «área» en archivos de interfaz", () => {
    expect(offenders(/[Áá]reas?(?![a-zñ])/)).toEqual([]);
  });

  it("dice «Admin» y no «administrador» para el rol", () => {
    expect(offenders(/[Aa]dministrador(es)?(?![a-zñ])/)).toEqual([]);
  });

  // Segunda tanda de textos (22/12/2026): lo que se arma y se comparte es una
  // «actividad». Quedan fuera la dirección (`bloque=`, `#bloque-`, `.bloque`).
  it("dice «actividad» y no «bloque»", () => {
    expect(offenders(/(?<![-.#&\w])[Bb]loques?(?![\wáéíóúñ=-])/)).toEqual([]);
  });

  it("los minutos se escriben con una función común, no sueltos en la pantalla", () => {
    // «2 h 17 min», nunca «137 min»: redondear a mano deja los minutos crudos.
    expect(offenders(/Math\.round\([^)]*[sS]econds \/ 60\)\}? min/)).toEqual(
      [],
    );
  });

  it("«Planificación» ya no nombra una sección ni un rol", () => {
    expect(
      offenders(
        /(Planificador|planificador|para planificación|a planificación|Planificación (los|rechazó))/,
      ),
    ).toEqual([]);
  });

  it("«Producción» ya no nombra un rol", () => {
    expect(offenders(/Producción/)).toEqual([]);
  });

  it("el rol se llama «Integrante», no «Colabora» (decisión 25/11/2026)", () => {
    expect(offenders(/Colabora(?![a-zñ])/)).toEqual([]);
  });

  it("los mensajes no nombran la infraestructura", () => {
    expect(
      offenders(
        /"[^"]*\b(Supabase Auth|membresía en Supabase|Staffing conflict)\b[^"]*"/,
      ),
    ).toEqual([]);
  });

  // Revisión de textos del 21/12/2026: estas palabras se escapaban porque
  // `vocabulario-estados.test.ts` solo mira los mapas de etiquetas, no los
  // textos escritos en cada componente.
  it("una asignación pendiente dice «Pendiente», nunca «Por confirmar» ni «Confirmó»", () => {
    // meeting-summary-attention lee la etiqueta que arma la base y la muestra
    // como «Pendiente»: compara el texto, no lo muestra.
    expect(
      offenders(/[Pp]or confirmar\b|(?<![Ll]o )\bConfirmó\b/).filter(
        (line) => !line.includes("lib/meeting-summary-attention.ts"),
      ),
    ).toEqual([]);
  });

  it("«administración» en minúscula no nombra al rol", () => {
    const allowed = ["components/admin/admin-tabs.tsx"]; // nombra la sección
    expect(
      offenders(/\badministración\b/).filter(
        (line) => !allowed.some((file) => line.includes(file)),
      ),
    ).toEqual([]);
  });

  it("quien arma la reunión es «Coordinación», no «quien planifica»", () => {
    expect(
      offenders(
        /[Qq]uien(es)? planifica|permisos? de (agenda o )?planificación/,
      ),
    ).toEqual([]);
  });

  it("los textos no nombran Supabase ni Realtime", () => {
    // lib/supabase/* avisa a quien instala que falta configurar el proyecto.
    expect(
      offenders(/\b(Supabase|Realtime) [a-záéíóúA-Z]/).filter(
        (line) => !line.includes("src/lib/supabase/"),
      ),
    ).toEqual([]);
  });

  it("la pantalla de canciones de una reunión es el «setlist», no el «repertorio»", () => {
    expect(offenders(/\b(el|del|un|de|ese) repertorio\b/)).toEqual([]);
  });

  // Un nombre para cada cosa (29/12/2026).
  it("la nota de la actividad es «Nota para el equipo»", () => {
    // La «Nota interna» de una canción y la de una persona son otras cosas.
    const allowed = [
      "repertorio/[id]/page.tsx",
      "person-create-panel.tsx",
      "personas/person-private",
    ];
    expect(
      offenders(
        /Nota privada|Nota interna|nota interna cargada|Indicaciones de la actividad/,
      ).filter((line) => !allowed.some((file) => line.includes(file))),
    ).toEqual([]);
  });

  it("dice «en simultáneo», no «paralela»; «Programa paralelo» es otra cosa", () => {
    // positions-overlaps traduce el texto que manda la base.
    expect(
      offenders(/[Pp]aralelas?(?![a-zñ])/).filter(
        (line) => !line.includes("positions-overlaps.tsx"),
      ),
    ).toEqual([]);
  });

  it("«rol» es el acceso; lo que alguien hace es «función» y lo que falta cubrir, «puesto»", () => {
    const access = [
      "components/personas/access-block.tsx",
      "components/personas/invitaciones.tsx",
      "components/personas/notices.tsx",
      "components/personas/person-teams.tsx",
      "components/inicio/after-folds.tsx",
      "mi-area/invitaciones-actions.ts",
      "lib/area-roles.ts",
      // El conteo de equipos lo cambia otra tanda.
      "components/directory/directory-view.tsx",
    ];
    // «Rol» con mayúscula abre una etiqueta; en minúscula va tras un artículo.
    const label = /(?<![\w$])Rol(es)?(?![\w$])(?! especial)/;
    const phrase =
      /\b([Uu]n|[Ee]l|[Ll]os|[Vv]arios|[Oo]tro|[Ss]in|[Ee]ste|[Aa]gregar|[Ee]ditar|[Gg]estionar|[Gg]uardar|equipo,) rol(es)?\b(?! especial)/;
    expect(
      [...offenders(label), ...offenders(phrase)].filter(
        (line) => !access.some((file) => line.includes(file)),
      ),
    ).toEqual([]);
  });

  // Revisión de todos los textos (30/12/2026).
  it("el evento es «reunión», no «jornada»", () => {
    expect(offenders(/\b[Jj]ornadas?\b/)).toEqual([]);
  });

  it("lo que se arma es el «programa»: ni «cronograma» ni «agenda publicada»", () => {
    // Queda en la ruta, en identificadores y en la demostración de /demo.
    expect(
      offenders(
        /\b([Ee]l|[Uu]n|[Ee]ste|[Dd]el|[Vv]er|[Ee]ditar|[Pp]ublicar|de) cronogramas?\b|agenda publicada|["«>]Cronograma["»<]/,
      ).filter((line) => !line.includes("src/app/demo/")),
    ).toEqual([]);
  });

  it("la sesión cortada se dice de una sola manera", () => {
    expect(
      offenders(
        /Volvé a ingresar[. ]|Sesión no autorizada|Acceso no autorizado/,
        // requireAdmin throws it uncaught: Next shows the error page, not the text.
      ).filter((line) => !line.startsWith("src/lib/auth.ts")),
    ).toEqual([]);
  });

  it("los enlaces «vencen» y se piden, sin palabras técnicas", () => {
    expect(
      offenders(
        /\b(expiró|solicitá)(?!\p{L})|URL HTTPS|enlace HTTPS|sin credenciales|zona IANA/iu,
      ),
    ).toEqual([]);
  });

  it("dos horarios que se pisan son un «choque de horario»", () => {
    expect(offenders(/\b[Ss]olapamientos?\b/)).toEqual([]);
  });

  it("para entrar se usa la «contraseña»; «clave» es solo la de ProDeck", () => {
    expect(
      offenders(/\b([Cc]ambiar la|La|tenés) clave\b/).filter(
        (line) => !/prodeck/i.test(line),
      ),
    ).toEqual([]);
  });

  it("«Administración» solo es título de sección; el rol se llama «Admin»", () => {
    const allowed = [
      "lib/nav.ts", // ítem de menú de la sección
      "lib/directory-presentation.ts", // traduce la etiqueta de la base a «Admin»
    ];
    expect(
      offenders(/Administración/).filter(
        (line) => !allowed.some((file) => line.includes(file)),
      ),
    ).toEqual([]);
  });
});
