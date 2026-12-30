"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import { appBaseUrl } from "@/lib/app-path";
import { feedToken, feedUrl } from "@/lib/calendar/feed";

// Los enlaces de suscripción son credenciales: la base guarda solo el hash y
// estas acciones devuelven el token una única vez, en la respuesta que la
// pantalla muestra durante esa visita. La regeneración y la revocación las
// decide regenerate_calendar_link/revoke_calendar_link (Admin o Coordinador
// para el calendario de la iglesia); acá no se otorga nada.
export type CalendarLinkResult = {
  message: string;
  ok?: boolean;
  url?: string;
  kind?: "personal" | "church";
};
const kind = z.object({ kind: z.enum(["personal", "church"]) });

export async function regenerateCalendarLink(
  _previous: CalendarLinkResult,
  form: FormData,
): Promise<CalendarLinkResult> {
  void _previous;
  const parsed = kind.safeParse({ kind: form.get("kind") });
  if (!parsed.success) return { message: "Calendario inválido." };
  const base = appBaseUrl(process.env.APP_URL);
  if (!base)
    return {
      message:
        "Falta configurar la dirección de la aplicación: no se generó el enlace.",
    };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const created = await settle(
    a.client.rpc("regenerate_calendar_link", {
      p_org: a.orgId,
      p_church: parsed.data.kind === "church",
    }),
    { data: null, error: { message: "" } },
  );
  const data = created.data as { token?: unknown } | null;
  if (created.error || !feedToken.safeParse(data?.token).success)
    return {
      message:
        parsed.data.kind === "church"
          ? "No podés regenerar el calendario de la iglesia."
          : "No se pudo generar tu enlace. Reintentá.",
    };
  revalidatePath("/calendario");
  return {
    ok: true,
    kind: parsed.data.kind,
    message:
      "Enlace listo. Copialo ahora: se muestra una sola vez. El anterior ya no sirve.",
    url: feedUrl(base, data!.token as string),
  };
}

/** Whether the caller already has a personal link; null if unreadable. */
export async function hasCalendarLink(): Promise<boolean | null> {
  const a = await requireApprovedAccess();
  if (!a) return null;
  const read = await settle(
    a.client.rpc("calendar_subscription_status", { p_org: a.orgId }),
    { data: null, error: { message: "" } },
  );
  const parsed = z
    .object({ personal: z.object({}).nullable() })
    .safeParse(read.data);
  return read.error || !parsed.success ? null : parsed.data.personal !== null;
}

export async function revokeCalendarLink(
  _previous: CalendarLinkResult,
  form: FormData,
): Promise<CalendarLinkResult> {
  void _previous;
  const parsed = kind.safeParse({ kind: form.get("kind") });
  if (!parsed.success) return { message: "Calendario inválido." };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const removed = await settle(
    a.client.rpc("revoke_calendar_link", {
      p_org: a.orgId,
      p_church: parsed.data.kind === "church",
    }),
    { data: null, error: { message: "" } },
  );
  if (removed.error || removed.data !== true)
    return {
      message:
        parsed.data.kind === "church"
          ? "No podés quitar el calendario de la iglesia."
          : "No se pudo quitar el enlace.",
    };
  revalidatePath("/calendario");
  return {
    ok: true,
    kind: parsed.data.kind,
    message:
      "Enlace quitado. Quien lo tuviera agregado dejará de recibir novedades.",
  };
}
