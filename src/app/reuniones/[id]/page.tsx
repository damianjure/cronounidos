import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicMeeting } from "@/components/public-meeting";
import { cardTitle, publicDescription } from "@/lib/agenda/public-meeting";
import { loadPublicMeeting } from "@/lib/agenda/public-meeting-load";
import { appBaseUrl } from "@/lib/app-path";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

// What a chat shows under the link. The page is for whoever got the link, so
// search engines are asked to leave it out.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const robots = { index: false, follow: false };
  const meeting = await loadPublicMeeting((await params).id).catch(() => null);
  if (!meeting) return { title: "Reunión", robots };
  const title = cardTitle(meeting.card);
  const description = publicDescription(meeting.card, meeting.rows);
  const base = appBaseUrl(process.env.APP_URL);
  return {
    // Next adds the base path (/crono) to the image on its own: only the origin.
    ...(base ? { metadataBase: new URL(new URL(base).origin) } : {}),
    title,
    description,
    robots,
    openGraph: {
      title,
      description,
      siteName: "Crono US",
      locale: "es_AR",
      type: "website",
    },
  };
}

export default async function Meeting({ params }: Props) {
  const { id } = await params;
  const meeting = await loadPublicMeeting(id);
  if (!meeting) notFound();
  return <PublicMeeting id={id} {...meeting} />;
}
