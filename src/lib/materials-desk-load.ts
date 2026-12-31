import "server-only";
import type { accessContext } from "@/lib/auth";
import { isDbError } from "@/lib/db-errors";
import {
  blockLinks,
  inPreparation,
  materialView,
  messageSlides,
  repertoireView,
  type RepertoireView,
} from "@/lib/music/repertoire";
import type { DeskActivity, DeskMaterials } from "@/lib/materials-desk";

type Access = Extract<
  Awaited<ReturnType<typeof accessContext>>,
  { state: "approved" }
>;
type Read = { data: unknown; error: unknown };

/** Same wording as the Setlist page for each reader. */
function statusOf(view: RepertoireView) {
  if (view.scope === "music")
    return view.sharedVersion
      ? `Compartido · versión ${view.sharedVersion}`
      : "Todavía sin compartir";
  if (view.scope === "sound" || view.scope === "sound_stream")
    return "Lo ves desde la carga";
  if (view.scope === "multimedia")
    return view.inPreparation ? "En preparación" : "Compartido";
  if (inPreparation(view)) return "En preparación";
  return view.shared
    ? `Compartido · versión ${view.shared.version}`
    : "Música todavía no lo compartió";
}

function setlistOf(read: Read): DeskMaterials["setlist"] {
  if (isDbError(read.error as never, "forbidden")) return "forbidden";
  const parsed = read.error ? null : repertoireView.safeParse(read.data);
  if (!parsed?.success) return "failed";
  const view = parsed.data;
  const items =
    view.scope === "shared"
      ? (inPreparation(view) ?? view.shared)?.items
      : view.items;
  return {
    status: statusOf(view),
    songs:
      items?.map((song) => ({
        id: song.songId,
        title: song.title,
        key: "key" in song ? (song.key ?? null) : null,
      })) ?? null,
  };
}

function multimediaOf(
  material: Read,
  links: Read,
  slides: Read,
): DeskMaterials["multimedia"] {
  // Another team's private rehearsal refuses the material: nothing to offer.
  if (isDbError(material.error as never, "forbidden")) return null;
  const view = material.error ? null : materialView.safeParse(material.data);
  if (!view?.success) return "failed";
  const linked = links.error ? null : blockLinks.safeParse(links.data);
  const passed = slides.error ? null : messageSlides.safeParse(slides.data);
  const slideRows = passed?.success ? passed.data : [];
  const linkRows = linked?.success ? linked.data : [];
  const linksOf = (blockKey: string) => [
    ...slideRows
      .filter((row) => row.blockKey === blockKey)
      .map((row) => ({ label: "Diapositivas", url: row.url })),
    ...linkRows
      .filter((row) => row.blockKey === blockKey)
      .map((row) => ({ label: row.label, url: row.url })),
  ];
  const activities: DeskActivity[] = view.data.blocks.map((block) => ({
    blockKey: block.blockKey,
    name: block.name,
    state: block.state,
    songs: block.songs.map((song) => song.title),
    notes: block.notes.map((note) => ({
      id: note.id,
      title: note.title,
      missing: !note.lyrics,
    })),
    links: linksOf(block.blockKey),
  }));
  const seen = new Set(activities.map((activity) => activity.blockKey));
  for (const row of [...slideRows].sort((a, b) => a.position - b.position)) {
    if (seen.has(row.blockKey)) continue;
    seen.add(row.blockKey);
    activities.push({
      blockKey: row.blockKey,
      name: row.name,
      state: null,
      songs: [],
      notes: [],
      links: linksOf(row.blockKey),
    });
  }
  return {
    activities,
    missing: [
      ...(linked?.success ? [] : ["los enlaces"]),
      ...(passed?.success ? [] : ["las diapositivas"]),
    ],
  };
}

/**
 * The chosen meeting, from the readers its two screens use, as the signed-in
 * person. `null`: not visible to them.
 */
export async function loadDeskMaterials(
  { client, orgId }: Access,
  id: string,
): Promise<DeskMaterials | null> {
  const meeting = await client
    .from("meetings")
    .select("id")
    .eq("org_id", orgId)
    .eq("id", id)
    .maybeSingle();
  if (meeting.error) throw new Error("No se pudo cargar la reunión.");
  if (!meeting.data) return null;
  const [repertoire, allowed] = await Promise.all([
    client.rpc("get_repertoire", { p_meeting: id }),
    client.rpc("can_open_material", { p_org: orgId }),
  ]);
  // A permission that could not be read is said, not taken for a «no».
  let multimedia: DeskMaterials["multimedia"] = allowed.error ? "failed" : null;
  if (allowed.data === true) {
    const [material, links, slides] = await Promise.all([
      client.rpc("get_material", { p_meeting: id }),
      client.rpc("list_block_links", { p_meeting: id }),
      client.rpc("get_message_slides", { p_meeting: id }),
    ]);
    multimedia = multimediaOf(material, links, slides);
  }
  return { setlist: setlistOf(repertoire), multimedia };
}
