import { ImageResponse } from "next/og";
import { designTokens } from "@/lib/design-tokens";

// The picture a chat shows with an invitation link. The same for everybody: it
// never says who is invited nor to which team. Same family as the meeting's.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Crono US";

export default function Image() {
  const { bg, fg } = designTokens.emphasis;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 56,
        background: bg,
        color: fg,
        fontSize: 104,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 232,
          height: 232,
          borderRadius: 50,
          background: fg,
        }}
      >
        <svg
          width="140"
          height="140"
          viewBox="0 0 24 24"
          fill="none"
          stroke={bg}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
      </div>
      <div>Crono US</div>
    </div>,
    size,
  );
}
