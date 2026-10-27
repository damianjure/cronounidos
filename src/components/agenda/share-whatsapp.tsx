"use client";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { appBasePath } from "@/lib/app-path";
import { publicAgendaUrl, whatsappShareUrl } from "@/lib/share";
// Opens WhatsApp with a message that points at the public agenda.
export function ShareWhatsApp({
  meetingId,
  title,
  date,
}: {
  meetingId: string;
  title: string;
  date: string;
}) {
  function share() {
    const link = publicAgendaUrl(
      window.location.origin,
      appBasePath(),
      meetingId,
    );
    window.open(
      whatsappShareUrl({ title, date, link }),
      "_blank",
      "noopener,noreferrer",
    );
  }
  return (
    <Button type="button" variant="outline" onClick={share}>
      <Share2 aria-hidden="true" /> Compartir por WhatsApp
    </Button>
  );
}
