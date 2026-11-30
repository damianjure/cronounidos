import { AdminTabs } from "@/components/admin/admin-tabs";
import { requireAdminPage } from "@/lib/admin-page";
import { saveChurchAddress } from "./actions";

export const metadata = { title: "Iglesia" };

export default async function Iglesia({
  searchParams,
}: {
  searchParams?: Promise<{ ok?: string; error?: string }>;
}) {
  const query = (await searchParams) ?? {};
  const access = await requireAdminPage();
  if (!access) return null;
  const { data, error } = await access.client
    .from("organizations")
    .select("address")
    .eq("id", access.orgId)
    .maybeSingle();
  const address = typeof data?.address === "string" ? data.address : "";
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Administración</h1>
          <p className="muted">Datos de la iglesia.</p>
        </div>
      </div>
      <AdminTabs current="iglesia" />
      {query.ok === "guardado" && (
        <p className="notice" role="status">
          Guardamos la dirección.
        </p>
      )}
      {query.error && (
        <p className="notice" role="alert">
          {query.error === "datos"
            ? "Revisá la dirección: puede tener hasta 200 caracteres."
            : "No pudimos guardar la dirección. Probá de nuevo."}
        </p>
      )}
      {error ? (
        <p className="notice" role="alert">
          No pudimos cargar los datos de la iglesia.
        </p>
      ) : (
        <form action={saveChurchAddress} className="panel stack">
          <input type="hidden" name="orgId" value={access.orgId} />
          <label>
            Dirección de la iglesia
            <input
              name="address"
              defaultValue={address}
              maxLength={200}
              autoComplete="street-address"
              placeholder="Calle y número, ciudad"
            />
          </label>
          <p className="muted">
            La ve cualquiera en la agenda pública, en «Cómo llegar». Si la dejás
            vacía, el botón no aparece.
          </p>
          <button className="button button-primary" type="submit">
            Guardar
          </button>
        </form>
      )}
    </>
  );
}
