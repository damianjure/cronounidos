import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, Route } from "lucide-react";
import { RowIcon, TapList, TapRow } from "@/components/tap-row";
import { accessContext, enforceProfileGate } from "@/lib/auth";
import { guidedTours } from "@/lib/guided-tours";
import { loadNavContext } from "@/lib/nav-context";
import { permissionAsker } from "@/lib/permission-rpc";
export const metadata = { title: "Paso a paso" };

/** «Más › Ayuda › Paso a paso»: the guided tours this person can follow. */
export default async function StepByStep() {
  const access = await accessContext();
  // «Más» sends whoever has no access to the right place.
  if (access.state !== "approved") redirect("/mas");
  await enforceProfileGate(access);
  const tours = guidedTours(
    await loadNavContext(
      access.client,
      access.orgId,
      access.user.id,
      permissionAsker(access.client),
    ),
  );
  if (!tours.length) redirect("/mas");
  return (
    <>
      <Link className="back-link" href="/mas">
        <ChevronLeft size={18} aria-hidden="true" /> Más
      </Link>
      <div className="page-heading">
        <h1>Paso a paso</h1>
      </div>
      <TapList label="Paso a paso">
        {tours.map((tour) => (
          <TapRow key={tour.href} {...tour} lead={<RowIcon icon={Route} />} />
        ))}
      </TapList>
    </>
  );
}
