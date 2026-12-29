export const dynamic = "force-dynamic";
import { requireAccess } from "@/lib/auth";
import { TeamTonesProvider } from "@/components/activity-capsule";
import { readOrgToneNames } from "@/lib/meeting-summary-tones";
import { OfflineSync } from "@/components/offline-sync";
import { OfflineBanner } from "@/components/offline-banner";
import { SetupNotice } from "@/components/setup-notice";
export default async function InternalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const access = await requireAccess();
  if (access.state === "unconfigured")
    return (
      <>
        <h1>Espacio del equipo</h1>
        <p className="muted auth-setup-copy">
          El acceso no está disponible por ahora. Avisá a Admin.
        </p>
        <SetupNotice />
      </>
    );
  // Not awaited: the pages do not wait for their colors.
  const tones =
    access.state === "approved"
      ? readOrgToneNames(access).catch(() => null)
      : null;
  return (
    <TeamTonesProvider tones={tones}>
      <OfflineBanner />
      {children}
      {access.state === "approved" && <OfflineSync userId={access.user.id} />}
    </TeamTonesProvider>
  );
}
