// Marca chica para los enlaces a Spotify y YouTube. Es decorativa: el texto del
// enlace sigue siendo lo que lee un lector de pantalla. Hereda el color del
// texto, así que no necesita tokens de marca.
export type SongProvider = "Spotify" | "YouTube";

export function SongProviderIcon({
  provider,
  size = 16,
}: {
  provider: SongProvider;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      data-provider={provider}
      style={{ verticalAlign: "-0.15em", marginRight: "0.3em" }}
    >
      {provider === "YouTube" ? (
        <>
          <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
          <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9.5" />
          <path d="M6.5 9.5c3.5-1.2 7.5-.9 11 1" />
          <path d="M7 13c3-.9 6.2-.6 9 .9" />
          <path d="M7.7 16.2c2.4-.6 4.8-.4 7 .7" />
        </>
      )}
    </svg>
  );
}
