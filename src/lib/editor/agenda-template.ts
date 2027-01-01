import type { SupabaseClient } from "@supabase/supabase-js";
import { agendaTemplateSchema, type AgendaTemplate } from "./public-agenda";

/** The church's template of the public agenda; null while there is none. */
export async function readAgendaTemplate(
  client: Pick<SupabaseClient, "rpc">,
  orgId: string,
): Promise<{ ok: true; template: AgendaTemplate | null } | { ok: false }> {
  try {
    const { data, error } = await client.rpc("public_agenda_template", {
      p_org: orgId,
    });
    if (error) return { ok: false };
    if (data === null) return { ok: true, template: null };
    const parsed = agendaTemplateSchema.safeParse(data);
    return parsed.success ? { ok: true, template: parsed.data } : { ok: false };
  } catch {
    return { ok: false };
  }
}
