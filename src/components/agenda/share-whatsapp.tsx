"use client";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { appBasePath } from "@/lib/app-path";
import { publicAgendaUrl, whatsappShareUrl } from "@/lib/share";
// Opens WhatsApp with a message that points at the meeting's public page.
export function ShareWhatsApp({
  meetingId,
  title,
  when,
}: {
  meetingId: string;
  title: string;
  when: string;
}) {
  function share() {
    const link = publicAgendaUrl(
      window.location.origin,
      appBasePath(),
      meetingId,
    );
    window.open(
      whatsappShareUrl({ title, when, link }),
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
