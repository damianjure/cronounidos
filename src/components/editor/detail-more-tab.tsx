"use client";
import { appPath } from "@/lib/app-path";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import { safeUrl, type Catalog, type EditorBlock } from "@/lib/editor/model";
import { CatalogChoices as Choices } from "./catalog-choices";
import { DetailAdvanced } from "./detail-advanced";
import { DetailParallel } from "./detail-parallel";
import type { Conduct } from "./no-notice";
import { PartsEditor } from "./parts-editor";
import { PasteLink, type NewLink } from "./paste-link";

/** «Más»: resources, parallel activities, parts and the activity's fields. */
export function DetailMoreTab({
  active,
  busy,
  catalog,
  conduct,
  confirm,
  createLink,
  currentType,
  edit,
  editSub,
  hidden,
}: {
  active: EditorBlock;
  busy: boolean;
  catalog: Catalog;
  conduct: Conduct;
  confirm: ReturnType<typeof useConfirm>[1];
  createLink: (input: {
    url: string;
    title: string;
    note: string;
  }) => Promise<NewLink | { message: string }>;
  currentType: Catalog["blockTypes"][number] | undefined;
  edit: (patch: Partial<EditorBlock>) => void;
  editSub: (
    index: number,
    patch: Partial<EditorBlock["subactivities"][number]>,
  ) => void;
  hidden: boolean;
}) {
  return (
    <div data-detail-tab="mas" hidden={hidden}>
      <Choices
        key={`${active.clientKey}-resources`}
        label="Recursos y enlaces"
        section="resources"
        items={catalog.resources}
        value={active.resourceIds}
        disabled={busy}
        onChange={(resourceIds) => edit({ resourceIds })}
        header={
          <PasteLink
            disabled={busy}
            onCreate={async (input) => {
              const created = await createLink(input);
              if ("message" in created) return created;
              edit({
                resourceIds: [...active.resourceIds, created.id],
              });
              return created;
            }}
          />
        }
      />
      {active.resourceIds.map((id) => {
        const resource = catalog.resources.find((r) => r.id === id);
        const href =
          resource && resource.storagePath
            ? appPath(`/recursos/${resource.id}`)
            : resource?.url && safeUrl.safeParse(resource.url).success
              ? resource.url
              : null;
        return href ? (
          <a
            className="button button-ghost resource-link"
            key={id}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir {resource?.name ?? "recurso"}
          </a>
        ) : null;
      })}
      <DetailParallel
        active={active}
        busy={busy}
        catalog={catalog}
        conduct={conduct}
        edit={edit}
        editSub={editSub}
      />
      <PartsEditor
        block={active}
        teams={catalog.teams}
        people={catalog.people}
        conduct={conduct}
        busy={busy}
        onChange={edit}
      />
      <DetailAdvanced
        active={active}
        busy={busy}
        confirm={confirm}
        currentType={currentType}
        edit={edit}
      />
    </div>
  );
}
