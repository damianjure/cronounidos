import {
  bandejaList,
  type BandejaItem,
  type BandejaInput,
} from "@/lib/bandeja";
import type { BandejaLoad } from "@/lib/bandeja-load";
import { firstName } from "@/lib/home-admin";
import { shortDayLabel } from "@/lib/home-emphasis";
import { noticeText } from "@/lib/notifications/model";
import { personasError } from "@/lib/staffing/personas-messages";
import type { AssignGroup, Availability } from "@/lib/staffing/assign-list";
import { unpaddedDay } from "@/lib/date-label";
import { argentinaDate } from "@/lib/schedule-list";

/** «Responder» on a computer: the list at the left, one row per thing. */
export type InboxRow = {
  key: string;
  kind: BandejaItem["kind"];
  title: string;
  detail: string;
  /** Days left to the date it is about; none without a date. */
  days?: number;
};

type Gap = BandejaLoad["gaps"][number];

export function gapTitle(gap: Pick<Gap, "names" | "posts" | "left">) {
  return [
    gap.names.length && `${gap.names.join(", ")} no puede`,
    gap.posts?.length && `Sin cubrir: ${gap.posts.join(", ")}`,
    gap.left?.length &&
      `${gap.left.join(", ")} ${gap.left.length > 1 ? "dejaron" : "dejó"} el equipo`,
  ]
    .filter(Boolean)
    .join(" · ");
}

const day = (iso: string) => unpaddedDay(shortDayLabel(iso)).toLowerCase();
const joined = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(" · ");

export function inboxRows(load: BandejaLoad, now = Date.now()): InboxRow[] {
  const today = Date.parse(argentinaDate(new Date(now)));
  const left = (date?: string | null) => {
    const days = date
      ? Math.round((Date.parse(date.slice(0, 10)) - today) / 86_400_000)
      : -1;
    return days < 0 ? undefined : days;
  };
  const about = (
    item: BandejaItem,
  ): { title: string; detail: string; days?: number } | null | undefined => {
    const id = item.key.slice(item.kind.length + 1);
    const on = item.date ? day(item.date) : null;
    switch (item.kind) {
      case "turno": {
        const m = load.meetings.find((x) => x.meetingId === id);
        return m && { title: m.title, detail: joined("Tu turno", on) };
      }
      case "reemplazo": {
        const p = load.proposals.find((x) => x.id === id);
        return (
          p && {
            title: `Reemplazar a ${p.original_name}`,
            detail: joined(p.role_name, p.meeting_title),
          }
        );
      }
      case "disponibilidad": {
        const group = load.availability.find(
          (x) => `${x.team_id}-${x.date}` === id,
        );
        const count = group?.days?.length ?? 1;
        return {
          title:
            count > 1 ? `${count} fechas por responder` : "¿Podés ese día?",
          detail: joined(group?.team_name, on),
        };
      }
      case "invitacion": {
        const offer = load.offers.find((x) => x.id === id);
        return (
          offer && { title: "Te invitan a un equipo", detail: "Invitación" }
        );
      }
      case "ensayo": {
        const r = load.rehearsals.find((x) => x.invitation_id === id);
        return r && { title: r.title, detail: joined("Ensayo", on) };
      }
      case "responsable": {
        const p = load.responsible.find((x) => x.id === id);
        return (
          p && { title: `Responsable de ${p.team}`, detail: "Te proponen" }
        );
      }
      case "pedido": {
        const r = load.requests.find((x) => x.id === id);
        return (
          r && {
            title: `Pedido para ${r.to}`,
            detail: joined(r.body, r.sender),
            days: left(r.date),
          }
        );
      }
      case "feedback": {
        const f = load.feedback.find((x) => x.id === id);
        return f && { title: f.title, detail: "Te piden feedback" };
      }
      case "aprobar": {
        const r = load.reviews.find((x) => x.meetingId === id);
        return (
          r && {
            title: r.title,
            detail: joined("Borrador para aprobar", r.submittedBy),
            days: left(r.date),
          }
        );
      }
      case "devuelto": {
        const d = load.returned.find((x) => x.meetingId === id);
        return d && { title: d.title, detail: "Te devolvieron el borrador" };
      }
      case "persona": {
        const p = load.people.find((x) => x.id === id);
        return (
          p && { title: `${p.personName} quiere sumarse`, detail: p.teamName }
        );
      }
      case "cuenta": {
        const a = load.accounts.find((x) => x.userId === id);
        return (
          a && {
            title: `${a.name} quiere entrar`,
            detail: "Cuenta por aprobar",
          }
        );
      }
      case "revision": {
        const a = load.accountReviews.find((x) => x.userId === id);
        return (
          a && { title: `${a.name} pide revisión`, detail: "Cuenta sin acceso" }
        );
      }
      case "vivo": {
        const s = load.stepDowns.find((x) => x.id === id);
        return (
          s && {
            title: `${firstName(s.personName) ?? "Una persona"} no puede seguir`,
            detail: joined("Ahora", s.title),
          }
        );
      }
      case "puesto": {
        const g = load.gaps.find((x) => `${x.meetingId}-${x.teamId}` === id);
        return g && { title: gapTitle(g), detail: joined(g.title, on) };
      }
      case "cambio": {
        const w = load.swaps.find((x) => x.notice.id === id);
        return (
          w && {
            title: noticeText(w.notice).title,
            detail: joined("Cambio de puesto", on),
          }
        );
      }
    }
  };
  return bandejaList(load satisfies BandejaInput).flatMap((item) => {
    const found = about(item);
    return found
      ? [{ key: item.key, kind: item.kind, days: left(item.date), ...found }]
      : [];
  });
}

/** The address wins, then an old `#…` anchor, then the linked meeting. */
export function pickInbox(
  keys: string[],
  link: {
    item?: string | null;
    anchor?: string | null;
    meeting?: string | null;
  },
) {
  return (
    [link.item, link.anchor, link.meeting && `turno-${link.meeting}`].find(
      (key): key is string => !!key && keys.includes(key),
    ) ??
    keys[0] ??
    null
  );
}

export type Replacement = {
  id: string;
  name: string;
  state: Availability;
  /** What the assignment sheet says of the person, without the answer. */
  note: string;
  /** Already holds a post in this meeting. */
  busy: boolean;
  confirms?: boolean;
};

export function replacements(
  groups: AssignGroup[],
  availability: (personId: string) => Availability,
): Replacement[] {
  return groups.flatMap((group) =>
    group.people.map(({ id, name, detail, confirms }) => {
      const parts = detail.split(" · ");
      return {
        id,
        name,
        confirms,
        state: availability(id),
        busy: parts.some((part) => part.startsWith("Ya tiene ")),
        note: parts
          .filter(
            (part) =>
              !/^(Dijo |Ofreció |Cargó |0 veces )/.test(part) && part !== "",
          )
          .join(" · "),
      };
    }),
  );
}

/** Seen first: free that day who can, then who has not answered. */
export function splitReplacements<T extends Replacement>(list: T[]) {
  const rank = ({ state, busy }: T) =>
    busy
      ? null
      : state === "can" || state === "offered"
        ? 0
        : state === "none"
          ? 1
          : null;
  return {
    first: list
      .filter((c) => rank(c) !== null)
      .sort((a, b) => rank(a)! - rank(b)!),
    rest: list.filter((c) => rank(c) === null),
  };
}

/** Where the assignment action would have gone, said in place instead. */
export function staffOutcome(target: string): {
  done?: string;
  message?: string;
} {
  const query = new URL(target, "http://app.invalid").searchParams;
  const error = query.get("error");
  if (error) return { message: personasError(error) ?? "No se guardó." };
  return {
    done:
      query.get("ok") === "cruce"
        ? "Asignado. Ojo: también está en otra reunión a esa hora."
        : "Asignado.",
  };
}
