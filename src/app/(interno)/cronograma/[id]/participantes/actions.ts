"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";
import {
  addParticipantInput,
  cleanForm,
  confirmParticipantInput,
  createGroupInput,
} from "@/lib/program/participants";

const back = (id: string, flag: "ok" | "error", code = "1"): never =>
  redirect(`/cronograma/${id}/participantes?${flag}=${code}`);
const meetingOf = (form: FormData) => String(form.get("meetingId") ?? "");

async function run(
  form: FormData,
  call: (
    client: Extract<Awaited<ReturnType<typeof requireAccess>>, { state: "approved" }>["client"],
    orgId: string,
  ) => PromiseLike<{ error: { message: string } | null }>,
) {
  const id = meetingOf(form);
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await call(access.client, access.orgId);
  if (error) {
    return back(
      id,
      "error",
      error.message.includes("Forbidden")
        ? "permiso"
        : error.message.includes("duplicate")
          ? "repetido"
          : "guardar",
    );
  }
  revalidatePath(`/cronograma/${id}/participantes`);
  revalidatePath("/calendario");
  return back(id, "ok");
}

export async function addParticipant(form: FormData) {
  const v = addParticipantInput.safeParse(cleanForm(form));
  if (!v.success) return back(meetingOf(form), "error", "datos");
  const p = v.data;
  return run(form, (client) =>
    client.rpc("add_block_participant", {
      p_meeting: p.meetingId,
      p_block_key: p.blockKey,
      p_person: p.personId ?? null,
      p_group: p.groupId ?? null,
      p_function: p.function,
    }),
  );
}

export async function confirmParticipant(form: FormData) {
  const v = confirmParticipantInput.safeParse(cleanForm(form));
  if (!v.success) return back(meetingOf(form), "error", "datos");
  const p = v.data;
  return run(form, (client) =>
    client.rpc("confirm_participant", {
      p_participant: p.participantId,
      p_status: p.status,
      p_note: p.note || null,
    }),
  );
}

export async function removeParticipant(form: FormData) {
  const id = String(form.get("participantId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return back(meetingOf(form), "error", "datos");
  return run(form, (client) => client.rpc("remove_block_participant", { p_participant: id }));
}

export async function createGroup(form: FormData) {
  const v = createGroupInput.safeParse(cleanForm(form));
  if (!v.success) return back(meetingOf(form), "error", "datos");
  const p = v.data;
  return run(form, (client, orgId) =>
    client.rpc("create_meeting_group", {
      p_org: orgId,
      p_name: p.name,
      p_referent: p.referentId ?? null,
    }),
  );
}
