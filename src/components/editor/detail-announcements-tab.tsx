"use client";
import type { Catalog, EditorBlock } from "@/lib/editor/model";
import { CatalogChoices as Choices } from "./catalog-choices";

/** «Anuncios»: which ones, in order. */
export function DetailAnnouncementsTab({
  active,
  busy,
  catalog,
  edit,
  hidden,
}: {
  active: EditorBlock;
  busy: boolean;
  catalog: Catalog;
  edit: (patch: Partial<EditorBlock>) => void;
  hidden: boolean;
}) {
  return (
    <div data-detail-tab="anuncios" hidden={hidden}>
      <Choices
        key={`${active.clientKey}-announcements`}
        label="Anuncios"
        section="announcements"
        suggested
        items={catalog.announcements}
        value={active.announcementIds}
        disabled={busy}
        onChange={(announcementIds) => edit({ announcementIds })}
      />
    </div>
  );
}
