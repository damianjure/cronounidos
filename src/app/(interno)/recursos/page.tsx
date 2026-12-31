import { RereadAfterSave } from "@/components/reread-after-save";
import { requireAccess } from "@/lib/auth";
import { ContenidosView } from "@/components/contenidos/contenidos-view";
import { MaterialsLibrary } from "@/components/material/materials-library";
import {
  loadSongPermissions,
  readsSongLibrary,
  SongsLibrary,
} from "@/components/songs/songs-library";
import { RecursosTabs } from "./tab-links";
import { queryToStrings, recursosTab } from "./tabs";
import { permissionRpc } from "@/lib/permission-rpc";

export const metadata = { title: "Recursos" };
// Remembered for these seconds: coming back is immediate (DESIGN.md).
export const unstable_dynamicStaleTime = 30;

/**
 * «Recursos», la biblioteca general de «Más» (DECISIONS 25/11/2026): las
 * pestañas Canciones · Materiales · Contenidos reutilizables juntan lo que antes
 * eran las entradas `canciones`, `repertorio`, `material` y `contenidos`.
 * La pestaña vive en la dirección para que un enlace abra la que importa, como
 * en «Equipo» y en la propia pestaña de Contenidos.
 */
export default async function Recursos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = queryToStrings(await searchParams);
  // «Canciones» no depende del permiso de abajo: los suyos salen a la par.
  if (recursosTab(query, true) === "canciones")
    loadSongPermissions().catch(() => {});
  // Contenidos reutilizables conserva la puerta de siempre (editorContext pide
  // `can_edit_meetings`): se pregunta acá para no dibujar una pestaña que la
  // pantalla de adentro va a negar.
  const permission = await permissionRpc(access.client, "can_edit_meetings", {
    p_org: access.orgId,
  });
  const canCoordinate = !permission.error && permission.data === true;
  // Quien coordina lee las canciones. Si la lectura falla, la pestaña queda y es
  // ella la que lo dice.
  const canReadSongs =
    canCoordinate ||
    (await loadSongPermissions().then(readsSongLibrary, () => true));
  const tab = recursosTab(query, canCoordinate, canReadSongs);
  return (
    <>
      <RereadAfterSave />
      <div className="page-heading">
        <h1>Recursos</h1>
        <RecursosTabs
          current={tab}
          canCoordinate={canCoordinate}
          canReadSongs={canReadSongs}
        />
      </div>
      {tab === "canciones" && (
        <SongsLibrary query={query} canEdit={canCoordinate} />
      )}
      {tab === "materiales" && <MaterialsLibrary />}
      {tab === "contenidos" && <ContenidosView query={query} />}
    </>
  );
}
