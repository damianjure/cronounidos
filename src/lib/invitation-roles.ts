// What an invitation says about the role. The wording mirrors the permission
// presets that approval actually applies (supabase: private.approve_member_core),
// and it only describes: the real permissions come from the database.
// «Integrante» is the provisional name of the base role (see STATUS).

type RoleCopy = {
  label: string;
  summary: string;
  perms: string[];
  limits: string;
};

export function invitationRole(role: string, team?: string | null): RoleCopy {
  switch (role) {
    case "leader":
      return {
        label: team ? `Responsable de ${team}` : "Responsable de equipo",
        summary: "Cuidás que tu equipo tenga cubierto cada puesto.",
        perms: [
          "Asignar y confirmar a las personas de tu equipo.",
          "Ver el programa, a las personas y el contenido de tu equipo.",
          "Ver la reunión en vivo desde el celular.",
        ],
        limits: "No podés crear cuentas ni dar permisos.",
      };
    case "editor":
      return {
        label: "Editor de programas",
        summary: "Armás y corregís el programa de las reuniones.",
        perms: [
          "Editar programas y sus contenidos.",
          "Elegir a las personas responsables de cada actividad.",
          "Ver el programa y el contenido.",
        ],
        limits:
          "No podés gestionar cuentas, contactos ni permisos, ni conducir el en vivo.",
      };
    case "planner":
      return {
        label: "Coordinador de reunión",
        summary: "Preparás cada reunión y la conducís el domingo.",
        perms: [
          "Preparar y publicar reuniones, y asignar y confirmar a las personas.",
          "Conducir el en vivo y ver los contactos.",
          "Ver el programa, a las personas y el contenido.",
        ],
        limits: "No podés crear cuentas ni dar permisos a otras personas.",
      };
    case "admin":
      return {
        label: "Admin",
        summary: "Administrás la aplicación y a las personas que entran.",
        perms: [
          "Armar y publicar reuniones, aprobar cuentas y dar permisos.",
          "Ver los datos privados de contacto.",
        ],
        limits: "",
      };
    default:
      return {
        label: "Integrante",
        summary: "Seguís el programa de las reuniones donde participás.",
        perms: [
          "Ver el programa de las reuniones y el calendario.",
          "Ver y confirmar lo que te asignen.",
          "Ver la reunión en vivo desde el celular.",
        ],
        limits:
          "No podés cambiar el programa ni ver datos privados de otras personas.",
      };
  }
}

/**
 * What a new invitation gives: a role in each team, Pastor, or Administración.
 * A team whose name could not be read keeps its role, without the name.
 */
export function invitationAccess(
  special: string | null,
  areas: { team: string; level: string }[],
  teamNames: Record<string, string>,
): { role: string; label?: string } {
  if (special === "admin") return { role: "admin" };
  const named = areas
    .map((a) => ({
      lead: a.level === "responsible",
      text: `${a.level === "responsible" ? "Responsable" : "Integrante"} de ${teamNames[a.team] ?? "un equipo"}`,
    }))
    .sort((a, b) => Number(b.lead) - Number(a.lead));
  const labels = named.map((n) => n.text);
  if (special === "consulta") labels.unshift("Pastor");
  if (!labels.length) return { role: "member" };
  return {
    role: named[0]?.lead ? "leader" : "member",
    label: new Intl.ListFormat("es").format(labels),
  };
}

// The values the email template reads as {{ .Data.* }}. Set by the
// administrator when inviting; the person cannot change what an email already
// sent says.
// Names are typed by an administrator and end up inside an HTML email: markup
// characters are dropped rather than trusting the template engine to escape.
const plain = (value: string) => value.replace(/[<>&"`]/g, "").trim();

export function invitationData(input: {
  displayName: string;
  inviter?: string | null;
  org?: string | null;
  role: string;
  team?: string | null;
  label?: string;
}) {
  const copy = invitationRole(
    input.role,
    input.team ? plain(input.team) : input.team,
  );
  const data: Record<string, string> = {
    display_name: plain(input.displayName).slice(0, 100),
    role_label: input.label ? plain(input.label) : copy.label,
    role_summary: copy.summary,
    role_limits: copy.limits,
  };
  if (input.inviter) data.invited_by = plain(input.inviter).slice(0, 100);
  if (input.org) data.org_name = plain(input.org).slice(0, 100);
  copy.perms.slice(0, 3).forEach((p, i) => {
    data[`perm_${i + 1}`] = p;
  });
  return data;
}
