import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { readLive } from "@/app/(interno)/en-vivo/[id]/actions";
import { liveNowNext } from "@/lib/live/now-next";
import {
  canSendObservation,
  loadMeetingNav,
  visibleMoments,
} from "@/lib/meeting-nav";
export const metadata = { title: "Reunión en vivo" };

// En vivo moment: what is on now and next, the door to the live console and
// the observation. The console and the observation page keep their guards.
export default async function EnVivo({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const nav = await loadMeetingNav(id);
  if (!nav || !visibleMoments(nav).includes("envivo")) notFound();
  const live = nav.published ? await readLive(id) : null;
  const view = live?.ok ? liveNowNext(live.snapshot) : null;
  const finished = view?.status === "finished";
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{nav.title}</h1>
        </div>
      </div>
      <MeetingNav id={id} moment="envivo" />
      {!nav.published && (
        <p className="notice" role="status">
          Esta reunión todavía es un borrador. El modo en vivo se activa cuando
          la publicás.
        </p>
      )}
      {view && (
        <>
          <section
            className="reunion-now"
            aria-label="Ahora"
            data-state={view.status}
          >
            <span>
              <strong>
                {view.status === "interrupted"
                  ? "Interrumpida"
                  : finished
                    ? "Terminó"
                    : view.now
                      ? "Ahora"
                      : "Todavía no empezó"}
              </strong>
              {view.now && <small>{view.now}</small>}
            </span>
            <Link className="button button-primary" href={`/en-vivo/${id}`}>
              {finished ? "Ver ejecución" : "Abrir en vivo"}
            </Link>
          </section>
          {view.next && !finished && (
            <p className="reunion-row reunion-next">
              <span>
                Sigue
                <small>{view.next}</small>
              </span>
            </p>
          )}
        </>
      )}
      {live && !live.ok && !live.denied && (
        <p className="notice" role="status">
          {live.message}
        </p>
      )}
      {canSendObservation(nav) && (
        <>
          <Link
            className="button button-primary reunion-observe"
            href={`/cronograma/${id}/observacion`}
          >
            Enviar una observación
          </Link>
          <p className="muted reunion-hint">
            La observación queda registrada con la hora y la ven Programa y
            Admin.
          </p>
        </>
      )}
      {nav.canPlan && (
        <Link
          className="button button-outline reunion-observe"
          href={`/cronograma/${id}/observacion`}
        >
          Ver observaciones recibidas
        </Link>
      )}
    </>
  );
}
