"use client";
import { useState } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareWhatsApp } from "@/components/agenda/share-whatsapp";
import { appBasePath } from "@/lib/app-path";
import { publicAgendaUrl } from "@/lib/share";

// The meeting's public link in the two ways people use it: copied, or sent over
// WhatsApp (the same message as always, from ShareWhatsApp).
export function ShareLinkActions({
  meetingId,
  title,
  when,
}: {
  meetingId: string;
  title: string;
  when: string;
}) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        publicAgendaUrl(window.location.origin, appBasePath(), meetingId),
      );
      setStatus("Enlace copiado.");
    } catch {
      setStatus("No se pudo copiar el enlace.");
    }
  }
  return (
    <section className="share-link-actions no-print">
      <h2>Enlace público</h2>
      <div className="share-link-actions-row">
        <Button type="button" variant="outline" onClick={copy}>
          <Link2 aria-hidden="true" /> Copiar enlace
        </Button>
        <ShareWhatsApp meetingId={meetingId} title={title} when={when} />
      </div>
      <p className="muted" role="status">
        {status}
      </p>
    </section>
  );
}
