import Link from "next/link";
import { isUuid } from "@/lib/is-uuid";
import { notFound } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";
import { PublicAgenda, type PublicRow } from "@/components/public-agenda";
import { parsePublicNow } from "@/lib/public-now";
export const dynamic = "force-dynamic";
export const metadata = { title: "Agenda de la reunión" };

export default async function Meeting({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const client = publicClient();
  if (!client) notFound();
  const { data, error } = await client.rpc("public_agenda", { p_meeting: id });
  if (error) throw new Error("No se pudo consultar la agenda.");
  if (!data?.length) notFound();
  const now = await client.rpc("public_now", { p_meeting: id });
  return (
    <>
      <Link href="/" className="button button-ghost">
        ‹ Agenda
      </Link>
      <div className="page-heading">
        <h1>Agenda de la reunión</h1>
      </div>
      <section className="panel">
        <PublicAgenda
          rows={data as PublicRow[]}
          individual
          nowKeys={parsePublicNow(now.data)}
        />
      </section>
    </>
  );
}
