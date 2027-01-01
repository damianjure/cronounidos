"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { settle } from "@/lib/action-guards";
import { requireAdmin } from "@/lib/auth";
import {
  agendaTemplateSchema,
  type AgendaTemplate,
} from "@/lib/editor/public-agenda";

/** The church's template of the public agenda, from its settings. */
export async function saveAgendaTemplate(
  org: string,
  input: AgendaTemplate,
): Promise<{ ok: boolean; message: string }> {
  const client = await requireAdmin(z.uuid().parse(org));
  const template = agendaTemplateSchema.safeParse(input);
  if (!template.success)
    return {
      ok: false,
      message: "Revisá los textos: hay uno que no es válido.",
    };
  const { error } = await settle(
    client.rpc("save_public_agenda_template", {
      p_org: org,
      p_definition: template.data,
    }),
    { data: null, error: { message: "" } },
  );
  if (error)
    return {
      ok: false,
      message: "No se guardó. Lo que elegiste sigue acá: reintentá.",
    };
  revalidatePath("/administracion/agenda");
  return { ok: true, message: "Plantilla guardada." };
}
