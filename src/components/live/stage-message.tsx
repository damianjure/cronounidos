// The console message on the stage: what the room has to read from far away,
// so it gets its own, larger type instead of the next-activity size.
export function StageMessage({ body }: { body: string }) {
  return (
    <section
      className="live-band live-message"
      // Up to 80 letters: a long one steps down so «Sigue» still fits.
      data-long={body.length > 40 || undefined}
      role="status"
      aria-label="Mensaje de la consola"
    >
      <p className="live-tag">Mensaje</p>
      <p className="live-stage-message-text">{body}</p>
    </section>
  );
}
