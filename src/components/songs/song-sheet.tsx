"use client";
import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { stampSeq } from "@/components/ui/use-back-dismiss";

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
 */
export function SongSheet({
  song,
  closeHref,
}: {
  song: Song | null;
  closeHref: string;
}) {
  const sawList = useRef(false);
  useEffect(() => {
    if (!song) sawList.current = true;
  }, [song]);
  return song ? (
    <OpenSheet
      key={song.id}
      song={song}
      closeHref={closeHref}
      sawList={sawList}
    />
  ) : null;
}

const guarded = () =>
  Boolean(
    (window.history.state as { cronoSheet?: unknown } | null)?.cronoSheet,
  );

function OpenSheet({
  song,
  closeHref,
  sawList,
}: {
  song: Song;
  closeHref: string;
  sawList: { current: boolean };
}) {
  const router = useRouter();
  const [dialog, confirm] = useConfirm();
  // Formularios con algo escrito sin guardar.
  const dirty = useRef(new Set<HTMLFormElement>());
  // Hay una entrada propia en el historial para que «atrás» no tire lo escrito.
  const pushed = useRef(false);
  const unsaved = () => [...dirty.current].some((form) => form.isConnected);
  const guard = () => {
    if (pushed.current) return;
    pushed.current = true;
    window.history.pushState(
      stampSeq(mine(), { cronoSheet: true }),
      "",
      window.location.href,
    );
  };
  const leave = () => {
    const extra = pushed.current ? 1 : 0;
    pushed.current = false;
    dirty.current.clear();
    if (sawList.current) window.history.go(-1 - extra);
    else router.replace(closeHref, { scroll: false });
  };
  const ask = () =>
    confirm({
      title: "¿Cerrar sin guardar?",
      description: "Lo que escribiste se pierde si cerrás ahora.",
      confirmLabel: "Cerrar sin guardar",
      cancelLabel: "Seguir editando",
    });
  const close = async () => {
    if (!unsaved() || (await ask())) leave();
  };
  const back = useRef<() => void>(() => {});
  useEffect(() => {
    back.current = async () => {
      if (!pushed.current || guarded()) return;
      // Un diálogo abierto encima maneja su propio «atrás».
      if ((window.history.state as { cronoDialog?: unknown })?.cronoDialog)
        return;
      pushed.current = false;
      if (!unsaved()) return leave();
      if (await ask()) leave();
      else guard();
    };
  });
  useEffect(() => {
    const pop = () => back.current();
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const formOf = (event: FormEvent) =>
    (event.target as HTMLElement).closest("form");
  const typed = (event: FormEvent) => {
    const form = formOf(event);
    if (!form) return;
    dirty.current.add(form);
    guard();
  };
  return (
    <>
      <DetailSheet
        title={song.title}
        subtitle={song.subtitle}
        actions={song.actions}
        onClose={close}
      >
        <div
          className="song-open"
          onInput={typed}
          onChange={typed}
          // No se toca el historial acá: un «atrás» a mitad del guardado cancela
          // la respuesta. La entrada propia se descarta al cerrar.
          onSubmit={(event) => {
            const form = formOf(event);
            if (form) dirty.current.delete(form);
          }}
        >
          {song.body}
        </div>
      </DetailSheet>
      {dialog}
    </>
  );
}

/** El estado del historial sin lo que Next agrega solo. */
export function mine() {
  const state = {
    ...(window.history.state as Record<string, unknown> | null),
  };
  delete state.__NA;
  delete state.__PRIVATE_NEXTJS_INTERNALS_TREE;
  return state;
}
