import brand from "@/lib/brand.json";
import { designTokens } from "@/lib/design-tokens";

const { symbol, name } = brand;
const sized = ([, , width, height]: number[], drawn: number) => ({
  width: (drawn * width) / height,
  height: drawn,
});

/** The logo on ink inside a drawn image (`ImageResponse` reads no CSS):
 * `height` is the symbol's; the name is half as tall, as in the app. */
export function BrandImage({ height }: { height: number }) {
  const { fg } = designTokens.emphasis;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: height * 0.24 }}>
      <svg
        {...sized(symbol.box, height)}
        viewBox={symbol.box.join(" ")}
        fill="none"
        strokeWidth={symbol.stroke}
        strokeLinecap="round"
      >
        {symbol.bars.map((d, i) => (
          <path
            key={d}
            d={d}
            stroke={
              i === symbol.bars.length - 1 ? designTokens.brandNextOnInk : fg
            }
          />
        ))}
      </svg>
      <svg
        {...sized(name.box, height / 2)}
        viewBox={name.box.join(" ")}
        fill={fg}
      >
        <path d={name.d} />
      </svg>
    </div>
  );
}
