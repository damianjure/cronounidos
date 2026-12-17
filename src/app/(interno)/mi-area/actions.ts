"use server";
import { redirect, RedirectType } from "next/navigation";
import { isDbError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { isConfirmed } from "@/lib/confirmed";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import {
  areaStates,
  dueDateInput,
  saveTaskInput,
  taskReason,
} from "@/lib/area-prep";
import { facultyChanges } from "@/lib/member-faculties";
import { meetingBaseInput } from "@/lib/meeting-base-input";
import { isRepeatedBase } from "@/lib/repeated-meeting-base";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";

// Every action only forwards to a SECURITY DEFINER function that decides who
// may do it; nothing here grants anything. A refusal ends as a redirect.
const ids = z.object({ meeting: z.uuid(), team: z.uuid() });
const back = (meeting: string, team: string, flag: string) =>
  `/mi-area?meeting=${meeting}&area=${team}&${flag}`;

// Replaces the history entry, so acting never adds an «Atrás» step.
function leave(to: string): never {
  redirect(to, RedirectType.replace);
}

async function context() {
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  return a.client;
}

// Answers with the form's own state instead of redirecting on a mistake, so the
// form keeps what was typed (acta L1566). Only success leaves the page.
export async function saveAreaTask(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  if (!where.success) redirect("/mi-area?error=datos");
  const { meeting, team } = where.data;
  const taskId = z.uuid().safeParse(form.get("task"));
  const parsed = saveTaskInput.safeParse({
    title: form.get("title"),
    note: form.get("note"),
    required: form.get("required"),
    people: form.getAll("people"),
    responsible: form.get("responsible"),
  });
  if (!parsed.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: fieldErrors(parsed.error.issues, {
        title: {
          name: "title",
          message: "Escribí la tarea (hasta 120 letras).",
        },
        note: { name: "note", message: "La nota admite hasta 1000 letras." },
        people: {
          name: "people",
          message: "Una tarea admite hasta 20 personas.",
        },
      }),
    };
  const due = dueDateInput.safeParse(form.get("due"));
  if (!due.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: { due: "La fecha límite no es válida." },
    };
  const client = await context();
  const { data: savedId, error } = await client.rpc("save_area_task", {
    p_meeting: meeting,
    p_team: team,
    p_task: taskId.success ? taskId.data : null,
    p_title: parsed.data.title,
    p_note: parsed.data.note,
    p_required: parsed.data.required,
    p_assignees: parsed.data.people,
    p_responsible: parsed.data.responsible,
  });
  if (error)
    return {
      message:
        "No se pudo guardar la tarea. Revisá tus permisos o si cambió la reunión; lo que escribiste sigue acá.",
    };
  // The due date is its own call (the save RPC keeps its signature); it only
  // reschedules reminders when the date really changed.
  const dueError = savedId
    ? (
        await client.rpc("set_area_task_due", {
          p_task: savedId as string,
          p_due: due.data as string,
        })
      ).error
    : null;
  if (dueError) {
    // La tarea ya existe: la lista debe mostrarla aunque la fecha falle.
    revalidatePath("/mi-area");
    return {
      message:
        "La tarea se guardó, pero no se pudo guardar la fecha límite. Probá de nuevo: no se crea otra tarea.",
      savedId: savedId as string,
    };
  }
  revalidatePath("/mi-area");
  leave(back(meeting, team, "ok=tarea"));
}

export async function deleteAreaTask(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  if (!where.success || !task.success) redirect("/mi-area?error=datos");
  if (!isConfirmed(form))
    leave(back(where.data.meeting, where.data.team, "error=confirmar"));
  const reason = taskReason.safeParse(form.get("reason"));
  if (!reason.success)
    leave(back(where.data.meeting, where.data.team, "error=motivo"));
  const client = await context();
  const { error } = await client.rpc("remove_area_task", {
    p_task: task.data,
    p_reason: reason.data,
  });
  if (error) leave(back(where.data.meeting, where.data.team, "error=tarea"));
  revalidatePath("/mi-area");
  leave(back(where.data.meeting, where.data.team, "ok=borrada"));
}

export async function restoreAreaTask(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  if (!where.success || !task.success) redirect("/mi-area?error=datos");
  const client = await context();
  const { error } = await client.rpc("restore_area_task", {
    p_task: task.data,
  });
  if (error) leave(back(where.data.meeting, where.data.team, "error=tarea"));
  revalidatePath("/mi-area");
  leave(back(where.data.meeting, where.data.team, "ok=restaurada"));
}

export async function cancelAreaTask(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  if (!where.success || !task.success) redirect("/mi-area?error=datos");
  if (!isConfirmed(form))
    leave(back(where.data.meeting, where.data.team, "error=confirmar"));
  const reason = taskReason.safeParse(form.get("reason"));
  if (!reason.success)
    leave(back(where.data.meeting, where.data.team, "error=motivo"));
  const client = await context();
  const { error } = await client.rpc("cancel_area_task", {
    p_task: task.data,
    p_reason: reason.data,
  });
  if (error) leave(back(where.data.meeting, where.data.team, "error=tarea"));
  revalidatePath("/mi-area");
  leave(back(where.data.meeting, where.data.team, "ok=cancelada"));
}

export async function reactivateAreaTask(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  if (!where.success || !task.success) redirect("/mi-area?error=datos");
  const client = await context();
  const { error } = await client.rpc("reactivate_area_task", {
    p_task: task.data,
  });
  if (error) leave(back(where.data.meeting, where.data.team, "error=tarea"));
  revalidatePath("/mi-area");
  leave(back(where.data.meeting, where.data.team, "ok=reactivada"));
}

// «En revisión» (E18 T13): a restored task keeps a person who left the team. The
// Responsable drops them or swaps them for someone on the team; the database
// decides who may (same permission as editing the task).
export async function resolveTaskReview(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  const person = z.uuid().safeParse(form.get("person"));
  const replacement = z.uuid().safeParse(form.get("replacement"));
  if (!where.success || !task.success || !person.success)
    redirect("/mi-area?error=datos");
  // «Reasignar» without choosing someone is a mistake, not a removal.
  if (form.get("intent") === "reassign" && !replacement.success)
    leave(back(where.data.meeting, where.data.team, "error=revision"));
  const client = await context();
  const swap = form.get("intent") === "reassign" && replacement.success;
  const { error } = await client.rpc("resolve_task_review", {
    p_task: task.data,
    p_person: person.data,
    p_replacement: swap ? replacement.data : null,
  });
  if (error) leave(back(where.data.meeting, where.data.team, "error=tarea"));
  revalidatePath("/mi-area");
  leave(
    back(
      where.data.meeting,
      where.data.team,
      swap ? "ok=revision-cambio" : "ok=revision-quitada",
    ),
  );
}

// «No puedo hacerla» and the one-at-a-time responsible proposal (E18 T2).
async function handoffAction(
  form: FormData,
  rpc:
    | "task_cant_do"
    | "propose_task_responsible"
    | "respond_task_responsible"
    | "cancel_task_responsible_proposal",
  args: Record<string, unknown>,
  ok: string,
) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  if (!where.success) redirect("/mi-area?error=datos");
  const client = await context();
  const { error } = await client.rpc(rpc, args);
  if (error) leave(back(where.data.meeting, where.data.team, "error=tarea"));
  revalidatePath("/mi-area");
  leave(back(where.data.meeting, where.data.team, `ok=${ok}`));
}

export async function taskCantDo(form: FormData) {
  const task = z.uuid().safeParse(form.get("task"));
  if (!task.success) redirect("/mi-area?error=datos");
  const reason = String(form.get("reason") ?? "")
    .trim()
    .slice(0, 300);
  return handoffAction(
    form,
    "task_cant_do",
    { p_task: task.data, p_reason: reason },
    "no-puedo",
  );
}

export async function proposeTaskResponsible(form: FormData) {
  const task = z.uuid().safeParse(form.get("task"));
  const person = z.uuid().safeParse(form.get("person"));
  if (!task.success || !person.success) redirect("/mi-area?error=datos");
  return handoffAction(
    form,
    "propose_task_responsible",
    { p_task: task.data, p_person: person.data },
    "propuesta-responsable",
  );
}

export async function respondTaskResponsible(form: FormData) {
  const offer = z.uuid().safeParse(form.get("offer"));
  if (!offer.success) redirect("/mi-area?error=datos");
  const accept = form.get("accept") === "true";
  return handoffAction(
    form,
    "respond_task_responsible",
    { p_handoff: offer.data, p_accept: accept },
    accept ? "responsable-acepto" : "responsable-rechazo",
  );
}

export async function cancelTaskProposal(form: FormData) {
  const offer = z.uuid().safeParse(form.get("offer"));
  if (!offer.success) redirect("/mi-area?error=datos");
  return handoffAction(
    form,
    "cancel_task_responsible_proposal",
    { p_handoff: offer.data },
    "propuesta-cancelada",
  );
}

export async function setAreaTaskDone(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  if (!where.success || !task.success) redirect("/mi-area?error=datos");
  const client = await context();
  const done = form.get("done") === "true";
  const { error } = await client.rpc("set_area_task_done", {
    p_task: task.data,
    p_done: done,
  });
  const to = (flag: string) =>
    leave(back(where.data.meeting, where.data.team, flag));
  if (error) to("error=cierre");
  revalidatePath("/mi-area");
  to(done ? "ok=lista" : "ok=reabierta");
}

export async function setAreaState(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const state = z.enum(areaStates).safeParse(form.get("state"));
  if (!where.success || !state.success) redirect("/mi-area?error=datos");
  const client = await context();
  const { error } = await client.rpc("set_area_state", {
    p_meeting: where.data.meeting,
    p_team: where.data.team,
    p_state: state.data,
  });
  if (error) leave(back(where.data.meeting, where.data.team, "error=estado"));
  revalidatePath("/mi-area");
  leave(back(where.data.meeting, where.data.team, "ok=estado"));
}

export async function saveAreaIndication(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const block = z.uuid().safeParse(form.get("block"));
  const body = z
    .string()
    .trim()
    .max(140)
    .safeParse(form.get("body") ?? "");
  if (!where.success || !block.success || !body.success)
    redirect(
      where.success
        ? back(where.data.meeting, where.data.team, "error=indicacion")
        : "/mi-area?error=datos",
    );
  const client = await context();
  const { error } = await client.rpc("save_block_indication", {
    p_meeting: where.data.meeting,
    p_block: block.data,
    p_team: where.data.team,
    p_body: body.data,
  });
  if (error)
    leave(back(where.data.meeting, where.data.team, "error=indicacion"));
  revalidatePath("/mi-area");
  leave(
    `${back(where.data.meeting, where.data.team, "ok=indicacion")}&bloque=${block.data}#bloque-${block.data}`,
  );
}

const member = z.object({
  team: z.uuid(),
  user: z.uuid(),
  level: z.enum(["collaborator"]),
});
export async function saveAreaMember(form: FormData) {
  const parsed = member.safeParse({
    team: form.get("team"),
    user: form.get("user"),
    level: form.get("level") ?? undefined,
  });
  if (!parsed.success) redirect("/mi-area/equipo?error=datos");
  const client = await context();
  const { error } = await client.rpc("save_area_member", {
    p_team: parsed.data.team,
    p_user: parsed.data.user,
    p_level: parsed.data.level,
  });
  const base = `/mi-area/equipo?area=${parsed.data.team}`;
  if (error) redirect(`${base}&error=equipo`);
  revalidatePath("/mi-area/equipo");
  redirect(`${base}&ok=equipo`);
}

const facultiesInput = z.object({ team: z.uuid(), user: z.uuid() });
/** One on/off per faculty of the team; the database decides who may set them. */
export async function saveMemberFaculties(form: FormData) {
  const parsed = facultiesInput.safeParse({
    team: form.get("team"),
    user: form.get("user"),
  });
  if (!parsed.success) redirect("/mi-area/equipo?error=datos");
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  const base = `/mi-area/equipo?area=${parsed.data.team}`;
  const had = form.get("had");
  const sorted = (list: string[]) => list.filter(Boolean).sort().join();
  if (
    typeof had === "string" &&
    sorted(had.split(",")) === sorted(form.getAll("faculty").map(String))
  )
    redirect(`${base}&ok=sin-cambios`);
  const changes = facultyChanges(
    form.getAll("faculty").map(String),
    form.get("program") === "1",
  );
  let applied = 0;
  for (const c of changes) {
    const { error } = await a.client.rpc("set_member_faculty", {
      p_org: a.orgId,
      p_team: parsed.data.team,
      p_user: parsed.data.user,
      p_faculty: c.faculty,
      p_enabled: c.enabled,
    });
    if (error) {
      // CONF-7: earlier changes already stuck; say so instead of a generic failure.
      if (applied > 0) {
        revalidatePath("/mi-area/equipo");
        redirect(`${base}&error=facultades-parcial`);
      }
      redirect(`${base}&error=equipo`);
    }
    applied += 1;
  }
  revalidatePath("/mi-area/equipo");
  redirect(`${base}&ok=facultades`);
}

const teamName = z.object({ name: z.string().trim().min(1).max(60) });
function teamProblem(error?: { code?: string; message?: string } | null) {
  // «duplicate key» es el 23505 nativo de Postgres: no viene de DB_ERRORS.
  const message = error?.message ?? "";
  if (message.includes("duplicate key"))
    return "Ya hay un equipo con ese nombre.";
  if (isDbError(error, "invalidName"))
    return "Ese nombre está reservado. Elegí otro.";
  if (isDbError(error, "forbidden"))
    return "No tenés permiso para este cambio.";
  return "No se pudo crear el equipo. Intentá de nuevo.";
}

/** Programa (or Admin) creates a team; the database marks it as Programa-run. */
export async function createProgramTeam(form: FormData) {
  const parsed = teamName.safeParse({ name: form.get("name") ?? "" });
  if (!parsed.success) return { message: "Escribí un nombre." };
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  const { data, error } = await a.client.rpc("create_team", {
    p_org: a.orgId,
    p_name: parsed.data.name,
  });
  const id = z.uuid().safeParse(data);
  if (error || !id.success) return { message: teamProblem(error) };
  revalidatePath("/mi-area/equipo");
  redirect(`/mi-area/equipo?area=${id.data}&ok=equipo-creado`);
}

/** Names (`enabled=on`) or removes the Responsable of a team, or withdraws a
 *  pending proposal (`retire=1`). Removing needs confirmation; the person stays
 *  on the team as a member. */
export async function setTeamResponsible(form: FormData) {
  const parsed = facultiesInput.safeParse({
    team: form.get("team"),
    user: form.get("user"),
  });
  if (!parsed.success) redirect("/mi-area/equipo?error=datos");
  const base = `/mi-area/equipo?area=${parsed.data.team}`;
  const naming = form.get("enabled") === "on";
  const retiring = form.get("retire") === "1";
  if (!naming && !retiring && !isConfirmed(form))
    redirect(`${base}&error=confirmar`);
  const client = await context();
  const { error } = await client.rpc("set_team_responsible", {
    p_team: parsed.data.team,
    p_user: parsed.data.user,
    p_enabled: naming,
  });
  if (error) redirect(`${base}&error=equipo`);
  revalidatePath("/mi-area/equipo");
  const done = retiring
    ? "propuesta-retirada"
    : naming
      ? "responsable"
      : "sin-responsable";
  redirect(`${base}&ok=${done}`);
}

/** Admin only: lets Programa manage a team that has no Responsable. */
export async function authorizeProgramTeam(form: FormData) {
  const team = z.uuid().safeParse(form.get("team"));
  if (!team.success) redirect("/mi-area/equipo?error=datos");
  const client = await context();
  const { error } = await client.rpc("authorize_program_team", {
    p_team: team.data,
    p_enabled: form.get("enabled") === "on",
  });
  const base = `/mi-area/equipo?area=${team.data}`;
  if (error) redirect(`${base}&error=equipo`);
  revalidatePath("/mi-area/equipo");
  redirect(`${base}&ok=autorizado`);
}

export async function removeAreaMember(form: FormData) {
  const parsed = member.omit({ level: true }).safeParse({
    team: form.get("team"),
    user: form.get("user"),
  });
  if (!parsed.success) redirect("/mi-area/equipo?error=datos");
  const base = `/mi-area/equipo?area=${parsed.data.team}`;
  if (!isConfirmed(form)) redirect(`${base}&error=confirmar`);
  const client = await context();
  const { error } = await client.rpc("remove_area_member", {
    p_team: parsed.data.team,
    p_user: parsed.data.user,
  });
  if (error) redirect(`${base}&error=equipo`);
  revalidatePath("/mi-area/equipo");
  redirect(`${base}&ok=quitada`);
}

/** Accept or reject a task Programa proposed; the database decides who may. */
export async function decideAreaProposal(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  const decision = z.enum(["accept", "reject"]).safeParse(form.get("decision"));
  if (!where.success || !task.success || !decision.success)
    redirect("/mi-area?error=datos");
  const { meeting, team } = where.data;
  const client = await context();
  const { error } = await client.rpc(
    decision.data === "accept"
      ? "accept_area_task_proposal"
      : "reject_area_task_proposal",
    { p_task: task.data },
  );
  if (error) redirect(back(meeting, team, "error=propuesta"));
  revalidatePath("/mi-area");
  redirect(
    back(
      meeting,
      team,
      decision.data === "accept"
        ? "ok=propuesta-aceptada"
        : "ok=propuesta-rechazada",
    ),
  );
}

const proposalInput = z.object({
  title: z.string().trim().min(1).max(120),
  note: z.string().trim().max(1000),
});

/** Programa proposes a task to another area; it stays «Propuesta» until its Responsable accepts. */
export async function proposeAreaTask(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  if (!where.success) redirect("/mi-area?error=datos");
  const { meeting, team } = where.data;
  const parsed = proposalInput.safeParse({
    title: form.get("title") ?? "",
    note: form.get("note") ?? "",
  });
  if (!parsed.success) redirect(back(meeting, team, "error=propuesta"));
  const client = await context();
  const { error } = await client.rpc("propose_area_task", {
    p_meeting: meeting,
    p_team: team,
    p_title: parsed.data.title,
    p_note: parsed.data.note || null,
    p_required: form.get("required") === "on",
  });
  if (error) redirect(back(meeting, team, "error=propuesta"));
  revalidatePath("/mi-area");
  redirect(back(meeting, team, "ok=propuesta-enviada"));
}

/**
 * A team's habitual meetings, managed from «Equipo» by whoever cannot open
 * Ajustes de reuniones. The database decides who may (`can_edit_base`).
 */
export async function saveTeamMeetingBase(form: FormData) {
  const input = meetingBaseInput(form);
  if (!input.success || !input.data.team) {
    // The weekday boxes cannot be required by the browser: keep the team.
    const shown = z.uuid().safeParse(form.get("teamId"));
    redirect(
      shown.success
        ? `/mi-area/equipo?area=${shown.data}&error=dias`
        : "/mi-area/equipo?error=datos",
    );
  }
  const { id, team, name, weekdays, start } = input.data;
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  if (await isRepeatedBase(a.client, a.orgId, input.data))
    redirect(`/mi-area/equipo?area=${team}&error=repetida`);
  const { error } = await a.client.rpc("save_meeting_base", {
    p_org: a.orgId,
    p_id: id || null,
    p_team: team,
    p_name: name,
    p_weekdays: weekdays,
    p_start: start,
  });
  const base = `/mi-area/equipo?area=${team}`;
  if (error) redirect(`${base}&error=habitual`);
  revalidatePath("/mi-area/equipo");
  redirect(`${base}&ok=habitual`);
}

export async function setTeamMeetingBaseArchived(form: FormData) {
  const parsed = z
    .object({ id: z.uuid(), team: z.uuid() })
    .safeParse({ id: form.get("id"), team: form.get("team") });
  if (!parsed.success) redirect("/mi-area/equipo?error=datos");
  const client = await context();
  const { error } = await client.rpc("set_meeting_base_archived", {
    p_id: parsed.data.id,
    p_archived: form.get("archived") === "yes",
  });
  const base = `/mi-area/equipo?area=${parsed.data.team}`;
  if (error) redirect(`${base}&error=habitual`);
  revalidatePath("/mi-area/equipo");
  redirect(`${base}&ok=habitual`);
}
