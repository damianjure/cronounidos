"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { isDbError } from "@/lib/db-errors";

/**
 * «Pedir días»: whoever can ask a team for availability sends mail 12
 * («¿Qué días de enero podés servir?») to that team for a month. The database
 * decides who may, and refuses the same team and month twice in a day. It
 * answers back to the «Pedir días» panel of the team's Disponibilidad tab.
 */
export async function requestTeamDays(form: FormData) {
  const team = z.uuid().safeParse(form.get("teamId"));
  const month = z
    .string()
    .regex(/^\d{4}-\d{2}-01$/)
    .safeParse(form.get("month"));
  const answer = (key: "ok" | "error", code: string) =>
    `/mi-area/equipo?tab=disponibilidad${team.success ? `&equipo=${team.data}` : ""}&${key}=${code}#pedir-dias`;
  if (!team.success || !month.success)
    return redirect(answer("error", "dias-mes"));
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { data, error } = await access.client.rpc("request_team_days", {
    p_team: team.data,
    p_month: month.data,
  });
  if (error)
    return redirect(
      answer(
        "error",
        isDbError(error, "forbidden")
          ? "dias-permiso"
          : isDbError(error, "requestAlreadyExists")
            ? "dias-repetido"
            : isDbError(error, "invalidDates")
              ? "dias-mes"
              : "dias-guardar",
      ),
    );
  revalidatePath("/mi-area/equipo");
  return redirect(answer("ok", `dias-${typeof data === "number" ? data : 0}`));
}
