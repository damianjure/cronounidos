import { KeepForm } from "@/components/keep-form";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { requireAdminPage } from "@/lib/admin-page";
import { SubmitButton } from "@/components/submit-button";
import { ProDeckKey } from "@/components/admin/prodeck-key";
import { appBaseUrl } from "@/lib/app-path";
import { screenKeyStatus } from "@/lib/external-screen/model";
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
  const [{ data, error }, status] = await Promise.all([
    access.client
      .from("organizations")
      .select("address")
      .eq("id", access.orgId)
      .maybeSingle(),
    access.client.rpc("screen_key_status", { p_org: access.orgId }),
  ]);
  // If its status cannot be read, only the ProDeck card is missing.
  const screenKey = screenKeyStatus.safeParse(status.data);
  const base = appBaseUrl(process.env.APP_URL);
  const address = typeof data?.address === "string" ? data.address : "";
  return (
    <>
      <div className="page-heading" data-narrow>
        <div>
          <h1>Iglesia</h1>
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
            : "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá."}
        </p>
      )}
      {error ? (
        <p className="notice" role="alert">
          No pudimos cargar los datos de la iglesia.
        </p>
      ) : (
        <KeepForm action={saveChurchAddress} className="panel stack">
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
            Va en el evento que crea «Agendar», en el enlace público de cada
            reunión. Si la dejás vacía, el evento queda sin lugar.
          </p>
          <SubmitButton>Guardar</SubmitButton>
        </KeepForm>
      )}
      {!status.error && screenKey.success && base && (
        <details className="page-help">
          <summary>Conectar ProDeck</summary>
          <ProDeckKey
            orgId={access.orgId}
            createdAt={screenKey.data.createdAt}
            address={`${base}/api/pantalla/reunion`}
          />
        </details>
      )}
    </>
  );
}
