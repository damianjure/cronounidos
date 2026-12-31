"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useWide } from "@/components/meeting/meeting-desk";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { mine, stampSeq } from "@/components/ui/use-back-dismiss";
import { useDirtyForms } from "@/components/ui/use-dirty-forms";

type Song = {
  id: string;
  title: string;
  subtitle: string;
  actions?: ReactNode;
  body: ReactNode;
};

/**
 * La canción abierta, en una hoja sobre la lista (14/12/2026): así se ve que se
 * trabaja en una canción y la lista queda donde estaba. Sigue abriéndose por la
 * dirección (`?song=`), y por eso el anfitrión se monta siempre: si vio la lista
 * sin canción, cerrar es volver atrás; si se llegó con un enlace directo, se
 * reemplaza la dirección por la de la lista.
 *
 * La hoja sube al tocar la fila, con su título y un esqueleto, sin esperar al
 * servidor (15/12/2026): la fila lleva esos datos en `data-song-*`.
 *
 * On a computer it is not a layer but the column beside the list (owner,
 * 30/12/2026), so there is always a song open: `firstHref` opens the first.
 */
export function SongSheet({
  song,
  closeHref,
  firstHref,
}: {
  song: Song | null;
  closeHref: string;
  /** The first song of the list; none while a notice has to be read. */
  firstHref?: string;
}) {
  const wide = useWide();
  const router = useRouter();
  const sawList = useRef(false);
  const [tapped, setTapped] = useState<Song | null>(null);
  if (song && tapped) setTapped(null);
  useEffect(() => {
    // With the column the list has no entry of its own to go back to.
    if (!song) sawList.current = !wide;
  }, [song, wide]);
  const open = wide && !song && !tapped ? firstHref : undefined;
  useEffect(() => {
    if (open) router.replace(open, { scroll: false });
  }, [open, router]);
  useEffect(() => {
    const tap = (event: MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey)
        return;
      const row =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("a[data-song-id]")
          : null;
      const { songId, songTitle, songSubtitle } = row?.dataset ?? {};
      if (songId)
        setTapped({
          id: songId,
          title: songTitle ?? "",
          subtitle: songSubtitle ?? "",
          body: <Loading />,
        });
    };
    document.addEventListener("click", tap, true);
    return () => document.removeEventListener("click", tap, true);
  }, []);
  const shown = song ?? tapped;
  return shown ? (
    <OpenSheet
      key={shown.id}
      song={shown}
      closeHref={closeHref}
      sawList={sawList}
      // Todavía sin respuesta: cerrar reemplaza la navegación en curso.
      cancel={
        song
          ? undefined
          : () => {
              setTapped(null);
            }
      }
      wide={wide}
    />
  ) : wide ? (
    <div className="song-desk-empty">
      {open ? (
        <Loading />
      ) : (
        <p className="muted">Elegí una canción de la lista.</p>
      )}
    </div>
  ) : null;
}

function Loading() {
  return (
    <div
      role="status"
      aria-label="Cargando la canción"
      className="song-loading"
    >
      <Skeleton className="song-loading-tabs" />
      {["70%", "90%", "55%", "85%", "65%", "80%"].map((width) => (
        <SkeletonText key={width} width={width} />
      ))}
    </div>
  );
}

const guarded = () =>
  Boolean(
    (window.history.state as { cronoSheet?: unknown } | null)?.cronoSheet,
  );

function OpenSheet({
  song,
  closeHref,
  sawList,
  cancel,
  wide,
}: {
  song: Song;
  closeHref: string;
  sawList: { current: boolean };
  cancel?: () => void;
  wide: boolean;
}) {
  const router = useRouter();
  const [dialog, confirm] = useConfirm();
  // Hay una entrada propia en el historial para que «atrás» no tire lo escrito.
  const pushed = useRef(false);
  const guard = () => {
    if (pushed.current) return;
    pushed.current = true;
    window.history.pushState(
      stampSeq(mine(), { cronoSheet: true }),
      "",
      window.location.href,
    );
  };
  // Formularios con algo escrito sin guardar.
  const forms = useDirtyForms(guard);
  const leave = () => {
    if (cancel) {
      cancel();
      router.replace(closeHref, { scroll: false });
      return;
    }
    const extra = pushed.current ? 1 : 0;
    pushed.current = false;
    forms.clear();
    if (sawList.current) window.history.go(-1 - extra);
    else router.replace(closeHref, { scroll: false });
  };
  const ask = () =>
    confirm({
      title: "¿Cerrar sin guardar?",
      description: "Lo que escribiste se pierde si cerrás ahora.",
      confirmLabel: "Cerrar sin guardar",
      discards: true,
      cancelLabel: "Seguir editando",
    });
  const close = async () => {
    if (!forms.unsaved() || (await ask())) leave();
  };
  const back = useRef<() => void>(() => {});
  useEffect(() => {
    back.current = async () => {
      if (!pushed.current || guarded()) return;
      // Un diálogo abierto encima maneja su propio «atrás».
      if ((window.history.state as { cronoDialog?: unknown })?.cronoDialog)
        return;
      pushed.current = false;
      if (!forms.unsaved()) return leave();
      if (await ask()) leave();
      else guard();
    };
  });
  useEffect(() => {
    const pop = () => back.current();
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  return (
    <>
      <DetailSheet
        title={song.title}
        subtitle={song.subtitle}
        actions={song.actions}
        side={wide}
        // The column has nothing under it to go back to.
        onClose={wide ? () => {} : close}
      >
        <div
          className="song-open"
          // No se toca el historial al enviar: un «atrás» a mitad del guardado
          // cancela la respuesta. La entrada propia se descarta al cerrar.
          {...forms.listeners}
        >
          {song.body}
        </div>
      </DetailSheet>
      {dialog}
    </>
  );
}
