"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { areaStates, saveTaskInput } from "@/lib/area-prep";
import { areaSwitchNames, areaSwitchRows } from "@/lib/area-switches";

// Every action only forwards to a SECURITY DEFINER function that decides who
// may do it; nothing here grants anything. A refusal ends as a redirect.
const ids = z.object({ meeting: z.uuid(), team: z.uuid() });
const back = (meeting: string, team: string, flag: string) =>
  `/mi-area?meeting=${meeting}&area=${team}&${flag}`;

async function context() {
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  return a.client;
}

export async function saveAreaTask(form: FormData) {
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
  if (!parsed.success) redirect(back(meeting, team, "error=tarea"));
  const client = await context();
  const { error } = await client.rpc("save_area_task", {
    p_meeting: meeting,
    p_team: team,
    p_task: taskId.success ? taskId.data : null,
    p_title: parsed.data.title,
    p_note: parsed.data.note,
    p_required: parsed.data.required,
    p_assignees: parsed.data.people,
    p_responsible: parsed.data.responsible,
  });
  if (error) redirect(back(meeting, team, "error=tarea"));
  revalidatePath("/mi-area");
  redirect(back(meeting, team, "ok=tarea"));
}

export async function deleteAreaTask(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  if (!where.success || !task.success) redirect("/mi-area?error=datos");
  const client = await context();
  const { error } = await client.rpc("delete_area_task", { p_task: task.data });
  if (error) redirect(back(where.data.meeting, where.data.team, "error=tarea"));
  revalidatePath("/mi-area");
  redirect(back(where.data.meeting, where.data.team, "ok=borrada"));
}

export async function setAreaTaskDone(form: FormData) {
  const where = ids.safeParse({
    meeting: form.get("meeting"),
    team: form.get("team"),
  });
  const task = z.uuid().safeParse(form.get("task"));
  if (!where.success || !task.success) redirect("/mi-area?error=datos");
  const client = await context();
  const { error } = await client.rpc("set_area_task_done", {
    p_task: task.data,
    p_done: form.get("done") === "true",
  });
  if (error)
    redirect(back(where.data.meeting, where.data.team, "error=cierre"));
  revalidatePath("/mi-area");
  redirect(back(where.data.meeting, where.data.team, "ok=cierre"));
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
  if (error)
    redirect(back(where.data.meeting, where.data.team, "error=estado"));
  revalidatePath("/mi-area");
  redirect(back(where.data.meeting, where.data.team, "ok=estado"));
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
    redirect(back(where.data.meeting, where.data.team, "error=indicacion"));
  revalidatePath("/mi-area");
  redirect(back(where.data.meeting, where.data.team, "ok=indicacion"));
}

const member = z.object({
  team: z.uuid(),
  user: z.uuid(),
  level: z.enum(["collaborator", "viewer"]).optional(),
});
export async function saveAreaMember(form: FormData) {
  const parsed = member.safeParse({
    team: form.get("team"),
    user: form.get("user"),
    level: form.get("level") ?? undefined,
  });
  if (!parsed.success || !parsed.data.level)
    redirect("/mi-area/equipo?error=datos");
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

export async function removeAreaMember(form: FormData) {
  const parsed = member.omit({ level: true }).safeParse({
    team: form.get("team"),
    user: form.get("user"),
  });
  if (!parsed.success) redirect("/mi-area/equipo?error=datos");
  const client = await context();
  const { error } = await client.rpc("remove_area_member", {
    p_team: parsed.data.team,
    p_user: parsed.data.user,
  });
  const base = `/mi-area/equipo?area=${parsed.data.team}`;
  if (error) redirect(`${base}&error=equipo`);
  revalidatePath("/mi-area/equipo");
  redirect(`${base}&ok=quitada`);
}

/** S4 · Forwards only the switches that changed; set_area_switch decides who may. */
export async function saveAreaSwitches(form: FormData) {
  const team = z.uuid().safeParse(form.get("team"));
  if (!team.success) redirect("/mi-area/equipo?error=datos");
  const a = await requireAccess();
  if (a.state !== "approved") redirect("/ingresar");
  const base = `/mi-area/equipo?area=${team.data}`;
  const current = await a.client.rpc("area_switch_states", {
    p_org: a.orgId,
    p_team: team.data,
  });
  const rows = areaSwitchRows.safeParse(current.data);
  if (current.error || !rows.success) redirect(`${base}&error=interruptores`);
  const was = new Map(rows.data.map((r) => [r.switch, r.enabled]));
  for (const name of areaSwitchNames) {
    const wanted = form.get(name) === "on";
    if (was.get(name) === wanted) continue;
    const { error } = await a.client.rpc("set_area_switch", {
      p_org: a.orgId,
      p_team: team.data,
      p_switch: name,
      p_enabled: wanted,
    });
    if (error) redirect(`${base}&error=interruptores`);
  }
  revalidatePath("/mi-area/equipo");
  redirect(`${base}&ok=interruptores`);
}

const proposalBack = (meeting: string, team: string, flag: string) =>
  back(meeting, team, flag);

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
  if (error) redirect(proposalBack(meeting, team, "error=propuesta"));
  revalidatePath("/mi-area");
  redirect(
    proposalBack(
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
  if (!parsed.success) redirect(proposalBack(meeting, team, "error=propuesta"));
  const client = await context();
  const { error } = await client.rpc("propose_area_task", {
    p_meeting: meeting,
    p_team: team,
    p_title: parsed.data.title,
    p_note: parsed.data.note || null,
    p_required: form.get("required") === "on",
  });
  if (error) redirect(proposalBack(meeting, team, "error=propuesta"));
  revalidatePath("/mi-area");
  redirect(proposalBack(meeting, team, "ok=propuesta-enviada"));
}
