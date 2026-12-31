import { z } from "zod";
import { PrintButton, PrintSheet } from "@/components/agenda/print-sheet";
import { ScopedAgenda } from "@/components/agenda/scoped-agenda";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { MeetingHeading } from "@/components/meeting/meeting-heading";
import { MeetingMissing } from "@/components/meeting/meeting-missing";
import { MeetingMoments } from "@/components/meeting/meeting-nav";
import { OverflowMenu } from "@/components/overflow-menu";
import { loadLedDraft } from "@/lib/agenda/led-draft";
import { programSpan } from "@/lib/agenda/model";
import { requireAccess } from "@/lib/auth";
import { hasPersonas, loadPersonasNav } from "@/lib/meeting-nav";

/**
 * What opens for a meeting the person cannot see: a team Responsable reads the
 * general draft, without editing it; for everybody else it does not exist.
 */
export async function LedDraft({
  id,
  volver,
}: {
  id: string;
  volver: string | undefined;
}) {
  if (!z.uuid().safeParse(id).success) return <MeetingMissing noindex />;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const [draft, personas] = await Promise.all([
    loadLedDraft(access.client, id),
    loadPersonasNav(id),
  ]);
  if (!draft) return <MeetingMissing noindex />;
  const nav = {
    title: draft.title,
    date: draft.date,
    time: draft.startLocalTime ?? "",
    status: "draft",
    published: false,
    canPlan: false,
    canEdit: false,
    canShare: false,
    // «Personas» only when its screen opens for them.
    canStaff: personas.kind === "loaded" && hasPersonas(personas.data),
    teams: [],
  };
  return (
    <>
      <MeetingHeading
        back={<MeetingBack id={id} volver={volver} date={draft.date} />}
        nav={nav}
        span={programSpan(draft.blocks)}
        actions={
          <OverflowMenu>
            <PrintButton />
          </OverflowMenu>
        }
      />
      <MeetingMoments
        id={id}
        nav={nav}
        moment="preparar"
        sub="programa"
        volver={volver}
        bare
      />
      <PrintSheet title={draft.title} date={draft.date} blocks={draft.blocks} />
      <p className="notice">
        Borrador: puede cambiar hasta que Coordinación lo publique.
      </p>
      <section className="agenda-page" aria-label="Actividades" data-desk>
        <ScopedAgenda
          desk="draft"
          blocks={draft.blocks}
          personalized={draft.personalized}
          readiness
          meetingId={id}
          volver={volver}
        />
      </section>
    </>
  );
}
