"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isDbError } from "@/lib/db-errors";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { justifyUnavailableAssignment } from "@/lib/justify-unavailable";
import {
  addParticipantInput,
  cleanForm,
  confirmParticipantInput,
  createGroupInput,
  removeParticipantInput,
} from "@/lib/program/participants";

const meetingOf = (form: FormData) => String(form.get("meetingId") ?? "");
// Back to «Personas», where participants live. The destination is built from
// the validated id.
const back = async (
  form: FormData,
  flag: "ok" | "error",
  code = "1",
): Promise<never> => {
  const id = meetingOf(form);
  return redirect(
    z.uuid().safeParse(id).success
      ? `/cronograma/${id}/personas?${flag}=${code}`
      : "/cronograma?error=datos",
  );
};

async function run(
  form: FormData,
  call: (
    client: Extract<
      Awaited<ReturnType<typeof requireAccess>>,
      { state: "approved" }
    >["client"],
    orgId: string,
  ) => PromiseLike<{ error: { code?: string; message: string } | null }>,
) {
  const id = meetingOf(form);
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await call(access.client, access.orgId);
  if (error) {
    return back(
      form,
      "error",
      error.message.includes("Forbidden")
        ? "permiso"
        : error.message.includes("duplicate")
          ? "repetido"
          : error.message.includes("version conflict")
            ? "conflicto"
            : error.message.includes("Meeting closed")
              ? "cerrada"
              : isDbError(error, "personUnavailable")
                ? "disponibilidad"
                : "guardar",
    );
  }
  revalidatePath(`/cronograma/${id}/personas`);
  revalidatePath("/calendario");
  return back(form, "ok");
}

export async function addParticipant(form: FormData) {
  const v = addParticipantInput.safeParse(cleanForm(form));
  if (!v.success) return back(form, "error", "datos");
  const p = v.data;
  return run(form, async (client) => {
    if (p.personId && p.unavailableReason) {
      const rejected = await justifyUnavailableAssignment(
        client,
        p.meetingId,
        p.personId,
        p.unavailableReason,
      );
      if (rejected) return { error: rejected };
    }
    return client.rpc("add_block_participant", {
      p_meeting: p.meetingId,
      p_block_key: p.blockKey,
      p_person: p.personId ?? null,
      p_group: p.groupId ?? null,
      p_function: p.function,
    });
  });
}

export async function confirmParticipant(form: FormData) {
  const v = confirmParticipantInput.safeParse(cleanForm(form));
  if (!v.success) return back(form, "error", "datos");
  const p = v.data;
  return run(form, (client) =>
    client.rpc("confirm_participant", {
      p_participant: p.participantId,
      p_status: p.status,
      p_note: p.note || null,
      p_expected_version: p.expectedVersion,
    }),
  );
}

export async function removeParticipant(form: FormData) {
  const v = removeParticipantInput.safeParse(cleanForm(form));
  if (!v.success) return back(form, "error", "datos");
  return run(form, (client) =>
    client.rpc("remove_block_participant", {
      p_participant: v.data.participantId,
      p_expected_version: v.data.expectedVersion,
    }),
  );
}

export async function createGroup(form: FormData) {
  const v = createGroupInput.safeParse(cleanForm(form));
  if (!v.success) return back(form, "error", "datos");
  const p = v.data;
  return run(form, (client, orgId) =>
    client.rpc("create_meeting_group", {
      p_org: orgId,
      p_name: p.name,
      p_referent: p.referentId ?? null,
    }),
  );
}
