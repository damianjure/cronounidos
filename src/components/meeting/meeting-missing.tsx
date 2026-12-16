import { MissingPage } from "@/components/missing-page";

/**
 * «No encontramos esta reunión». Se usa como `not-found.tsx` del segmento y
 * también como elemento: un `notFound()` lanzado después de que salió el
 * esqueleto no llega como HTML, el navegador tiene que hidratar para pintarlo
 * (medido: ~1,4 s con CPU ×4 contra ~0,3 s como elemento). Con `noindex` se
 * conserva lo que `notFound()` agrega solo.
 */
export function MeetingMissing({ noindex = false }: { noindex?: boolean }) {
  return (
    <>
      {noindex && <meta name="robots" content="noindex" />}
      <MissingPage
        title="No encontramos esta reunión"
        description="Puede que la hayan borrado o cambiado de fecha. Si creés que deberías verla, pedile acceso a Admin."
        href="/inicio"
        label="Ir a Inicio"
      />
    </>
  );
}
