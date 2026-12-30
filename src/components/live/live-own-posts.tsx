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

export function LiveOwnPosts({ meetingId }: { meetingId: string }) {
  const [posts, setPosts] = useState<OwnLivePost[]>([]);
  const [asking, setAsking] = useState<OwnLivePost | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const alive = useRef(true);
  // Only the newest read counts: one asked before the tap cannot undo it.
  const newest = useRef(0);
  const read = useCallback(async () => {
    const mine = ++newest.current;
    const found = await loadOwnLivePosts(browserClient(), meetingId);
    if (found && alive.current && mine === newest.current) setPosts(found);
  }, [meetingId]);
  const waiting = posts.some((post) => post.requestId);
  useEffect(() => {
    alive.current = true;
    const visible = () => {
      if (document.visibilityState === "visible") void read();
    };
    const first = setTimeout(visible, 0);
    document.addEventListener("visibilitychange", visible);
    // Somebody may accept at any moment: only then it is worth asking again.
    const poll = waiting ? setInterval(visible, POLL_MS) : undefined;
    return () => {
      alive.current = false;
      clearTimeout(first);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [read, waiting]);

  async function send(
    call: () => Promise<{ ok: true } | { ok: false; message: string }>,
  ) {
    if (pending) return;
    setPending(true);
    setMessage("");
    try {
      const result = await call();
      if (!result.ok) setMessage(result.message);
    } catch {
      setMessage(NO_ANSWER);
    } finally {
      // Read before the buttons answer again, whatever happened.
      await read();
      setPending(false);
    }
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
              onClick={() =>
                void send(() => undoStepDownLive(meetingId, post.requestId!))
              }
            >
              Ya puedo seguir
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
        onClose={() => setAsking(null)}
      >
        <div className="confirm-actions">
          <Button variant="outline" onClick={() => setAsking(null)}>
            Volver
          </Button>
          <Button
            disabled={pending}
            onClick={() => {
              const post = asking;
              setAsking(null);
              if (post) void send(() => stepDownLive(meetingId, post.id));
            }}
          >
            {texts?.send}
          </Button>
        </div>
      </LiveDialog>
    </section>
  );
}
