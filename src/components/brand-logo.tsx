import brand from "@/lib/brand.json";

const { symbol, name } = brand;

/** The logo: four bars in a ring, the last one is what comes next, and the
 * name as outlines, so its lettering needs no extra font. */
export function BrandLogo({ tagline }: { tagline?: string }) {
  return (
    <>
      <svg
        className="brand-mark"
        viewBox={symbol.box.join(" ")}
        fill="none"
        strokeWidth={symbol.stroke}
        strokeLinecap="round"
        aria-hidden="true"
      >
        {symbol.bars.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
      <span>
        <svg
          className="brand-name"
          viewBox={name.box.join(" ")}
          aria-hidden="true"
        >
          <path d={name.d} />
        </svg>
        <span className="sr-only">Crono US</span>
        {tagline && <small>{tagline}</small>}
      </span>
    </>
  );
}
