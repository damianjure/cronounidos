import { AgendaView } from "@/components/agenda/agenda-view";
import { demoEditor } from "@/lib/editor/demo";
import { editorAgenda } from "@/lib/agenda/model";
export const dynamic = "force-dynamic";
export default function DemoAgenda() {
  const { snapshot, catalog } = demoEditor();
  const block = snapshot.blocks[1];
  block.teamId = catalog.teams[0].id;
  block.responsibles = [
    {
      assignmentId: null,
      personId: catalog.people[0].id,
      teamId: block.teamId,
      roleId: catalog.roles[0].id,
    },
  ];
  block.songIds = [catalog.songs[0].id];
  block.notes = "Indicaciones ficticias de alabanza.";
  block.resourceIds = [catalog.resources[0].id];
  return (
    <>
      <h1>Cronograma de demostración</h1>
      <p className="notice">
        Datos ficticios. Modo consulta, sin conexión ni modificaciones a
        Supabase.
      </p>
      <section className="panel">
        <h2>Actividades</h2>
        <AgendaView blocks={editorAgenda(snapshot, catalog)} />
      </section>
    </>
  );
}
