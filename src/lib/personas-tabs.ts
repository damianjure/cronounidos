/**
 * «Personas y equipos»: one screen, four tabs. Which tabs exist for a person is
 * decided here from the two answers the database already gives (can_view_people
 * and «administer»); nothing here grants access: every read and every action is
 * checked again by its own secure function.
 */
export const PERSONAS_VIEWS = [
  "personas",
  "equipos",
  "por-aprobar",
  "invitaciones",
] as const;
export type PersonasView = (typeof PERSONAS_VIEWS)[number];

const LABELS: Record<PersonasView, string> = {
  personas: "Personas",
  equipos: "Equipos",
  "por-aprobar": "Por aprobar",
  invitaciones: "Invitaciones",
};

/** The tabs a person sees: a tab they cannot use is not shown (never an empty one). */
export function personasTabs({
  canViewPeople,
  canAdmin,
}: {
  canViewPeople: boolean;
  canAdmin: boolean;
}): { key: PersonasView; label: string }[] {
  const keys: PersonasView[] = [
    ...(canViewPeople ? (["personas", "equipos"] as const) : []),
    ...(canAdmin ? (["por-aprobar", "invitaciones"] as const) : []),
  ];
  return keys.map((key) => ({ key, label: LABELS[key] }));
}

/** The requested tab when it is allowed; otherwise the first one they have. */
export function resolvePersonasView(
  requested: string | undefined,
  tabs: { key: PersonasView }[],
): PersonasView | null {
  const asked = tabs.find((t) => t.key === requested);
  return (asked ?? tabs[0])?.key ?? null;
}

/** Old «/administracion?vista=» values, mapped to the tab that now holds them. */
export function legacyAdminView(vista: string | undefined): PersonasView {
  if (vista === "invitar") return "invitaciones";
  if (vista === "cuentas") return "personas";
  return "por-aprobar";
}

/** One ficha per person; an account not linked to a person yet opens by its user id. */
export function fichaPath(personId: string | null, userId: string): string {
  return personId ? `/personas/${personId}` : `/personas/${userId}?cuenta=1`;
}

const FICHA_RETURN =
  /^\/personas(\/[0-9a-f-]{36}(\?cuenta=1)?|\?view=por-aprobar)$/;

/**
 * Where an account action goes back to. Only the ficha and the «Por aprobar»
 * tab are accepted (a fixed shape, never a free address); anything else keeps
 * the action's own default.
 */
export function safeReturn(
  raw: FormDataEntryValue | null,
  fallback: string,
): string {
  return typeof raw === "string" && FICHA_RETURN.test(raw) ? raw : fallback;
}

/** Appends «ok=…» or «error=…» to a return path that may already have a query. */
export function withFlag(path: string, flag: string): string {
  return `${path}${path.includes("?") ? "&" : "?"}${flag}`;
}
