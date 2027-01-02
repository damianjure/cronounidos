"use client";
// «No puedo seguir»: the person's own posts while the meeting runs. It only
// opens the request; who staffs the team chooses the replacement.
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { browserClient } from "@/lib/supabase/browser";
import { stepDownLive, undoStepDownLive } from "@/lib/live-actions";
import {
  loadOwnLivePosts,
  stepDownTexts,
  type OwnLivePost,
} from "@/lib/live/own-posts";
import { LiveDialog } from "./live-dialog";

const POLL_MS = 10000;
const NO_ANSWER = "No se guardó. Revisá la conexión y reintentá.";
// Shown while the posts could not be read back; the next good read drops them.
const NOT_READ_BACK =
  "Se guardó. No pudimos actualizar la pantalla; seguimos intentando.";
const UNKNOWN =
  "No sabemos si se guardó: se cortó la conexión. Seguimos intentando.";

export function LiveOwnPosts({ meetingId }: { meetingId: string }) {
  const [posts, setPosts] = useState<OwnLivePost[]>([]);
  const [asking, setAsking] = useState<OwnLivePost | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [unread, setUnread] = useState(false);
  const alive = useRef(true);
  // Only the newest read counts: one asked before the tap cannot undo it.
  const newest = useRef(0);
  const read = useCallback(async () => {
    const mine = ++newest.current;
    const found = await loadOwnLivePosts(browserClient(), meetingId);
    if (alive.current && mine === newest.current) {
      setUnread(!found);
      if (found) {
        setPosts(found);
        setMessage((now) =>
          now === NOT_READ_BACK || now === UNKNOWN ? "" : now,
        );
      }
    }
    return found;
  }, [meetingId]);
  const waiting = posts.some((post) => post.requestId);
  useEffect(() => {
    alive.current = true;
    const visible = () => {
      if (document.visibilityState === "visible") void read();
    };
    const first = setTimeout(visible, 0);
    document.addEventListener("visibilitychange", visible);
    // Worth asking again only while somebody may accept, or after a failed read.
    const poll = waiting || unread ? setInterval(visible, POLL_MS) : undefined;
    return () => {
      alive.current = false;
      clearTimeout(first);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [read, waiting, unread]);

  async function send(
    call: () => Promise<{ ok: true } | { ok: false; message: string }>,
    /** Whether the posts show the change: the answer may be lost, not the save. */
    saved: (posts: OwnLivePost[]) => boolean,
  ) {
    if (pending) return;
    setPending(true);
    setMessage("");
    const result = await call().catch(() => null);
    // Read before the buttons answer again, whatever happened.
    const found = await read();
    if (result?.ok) setMessage(found ? "" : NOT_READ_BACK);
    else if (result) setMessage(result.message);
    else if (!found) setMessage(UNKNOWN);
    else setMessage(saved(found) ? "" : NO_ANSWER);
    setPending(false);
  }
  if (!posts.length && !message) return null;
  const texts = asking && stepDownTexts(asking);
  return (
    <section
      className="panel live-card mt-4 grid gap-3"
      aria-label="Tu puesto"
      data-testid="live-own-posts"
    >
      {posts.map((post) => {
        const { sent, after } = stepDownTexts(post);
        return post.requestId ? (
          <div key={post.id} className="grid gap-3">
            <p role="status">
              <strong>{sent}</strong>
              <br />
              <span className="muted">{after}</span>
            </p>
            <Button
              variant="outline"
              disabled={pending}
              aria-busy={pending || undefined}
              onClick={() =>
                void send(
                  () => undoStepDownLive(meetingId, post.requestId!),
                  (now) => now.some((p) => p.id === post.id && !p.requestId),
                )
              }
            >
              {pending ? "Guardando…" : "Ya puedo seguir"}
            </Button>
          </div>
        ) : (
          <div key={post.id} className="grid gap-3">
            <p>
              <strong>
                Te toca: {post.team} · {post.role}
              </strong>
            </p>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => {
                setMessage("");
                setAsking(post);
              }}
            >
              No puedo seguir
            </Button>
          </div>
        );
      })}
      {message && <p role="alert">{message}</p>}
      <LiveDialog
        open={!!asking}
        title="¿Avisamos que no podés seguir?"
        description={texts?.ask}
        closeButton={false}
        onClose={() => !pending && setAsking(null)}
      >
        <div className="confirm-actions">
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => setAsking(null)}
          >
            Volver
          </Button>
          <Button
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={async () => {
              const post = asking;
              if (post)
                await send(
                  () => stepDownLive(meetingId, post.id),
                  (now) => now.some((p) => p.id === post.id && !!p.requestId),
                );
              setAsking(null);
            }}
          >
            {pending ? "Avisando…" : texts?.send}
          </Button>
        </div>
      </LiveDialog>
    </section>
  );
}
