import { ImageResponse } from "next/og";
import { BrandImage } from "@/components/brand-image";
import { designTokens } from "@/lib/design-tokens";

// The picture a chat shows with an invitation link. The same for everybody: it
// never says who is invited nor to which team. Same family as the meeting's.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Crono US";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: designTokens.emphasis.bg,
      }}
    >
      <BrandImage height={240} />
    </div>,
    size,
  );
}
