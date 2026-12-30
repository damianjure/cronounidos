import { ImageResponse } from "next/og";
import { cardTitle, publicTimes } from "@/lib/agenda/public-meeting";
import { loadPublicMeeting } from "@/lib/agenda/public-meeting-load";
import { meetingDateKey } from "@/lib/agenda/public-summary";
import { BrandImage } from "@/components/brand-image";
import { designTokens } from "@/lib/design-tokens";

const dayPart = (options: Intl.DateTimeFormatOptions) => (dateKey: string) =>
  new Intl.DateTimeFormat("es-AR", { ...options, timeZone: "UTC" })
    .format(new Date(`${dateKey}T12:00:00Z`))
    .replace(".", "")
    .toUpperCase();
const weekday = dayPart({ weekday: "short" });
const dayNumber = dayPart({ day: "numeric" });
const month = dayPart({ month: "short" });

// The picture a chat shows with the link: the day as a tile, the title and the
// time. Drawn from the same open read as the page, so it never names people.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Día, título y hora de la reunión";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const meeting = await loadPublicMeeting((await params).id).catch(() => null);
  const { bg, fg } = designTokens.emphasis;
  const base = {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    padding: 72,
    gap: 64,
    background: bg,
    color: fg,
  } as const;
  if (!meeting)
    return new ImageResponse(
      <div style={{ ...base, justifyContent: "center" }}>
        <BrandImage height={240} />
      </div>,
      size,
    );
  const { card, rows } = meeting;
  const title = cardTitle(card);
  const dateKey = meetingDateKey(card.starts_at, card.timezone);
  return new ImageResponse(
    <div style={base}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: 320,
          height: 370,
          flexShrink: 0,
          borderRadius: 40,
          background: fg,
          color: bg,
          fontSize: 56,
        }}
      >
        <div>{weekday(dateKey)}</div>
        <div style={{ fontSize: 150, lineHeight: 1.1 }}>
          {dayNumber(dateKey)}
        </div>
        <div>{month(dateKey)}</div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 24,
          width: 672,
        }}
      >
        <div style={{ fontSize: title.length > 40 ? 56 : 76, lineHeight: 1.1 }}>
          {title.length > 90 ? `${title.slice(0, 89)}…` : title}
        </div>
        <div style={{ fontSize: 52 }}>
          {card.status === "cancelled"
            ? "Se canceló"
            : card.status === "finished"
              ? "Ya terminó"
              : publicTimes(card, rows)}
        </div>
      </div>
      <div
        style={{ position: "absolute", right: 48, bottom: 32, display: "flex" }}
      >
        <BrandImage height={52} />
      </div>
    </div>,
    size,
  );
}
