"use client";
import type { Dispatch, SetStateAction } from "react";
import { appPath } from "@/lib/app-path";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import { setMessageSlidesShared } from "@/app/(interno)/cronograma/actions";
import {
  offerable,
  safeUrl,
  type Catalog,
  type EditorBlock,
} from "@/lib/editor/model";
import { blockPresentation } from "@/lib/editor/presentation";
import { CatalogChoices as Choices } from "./catalog-choices";
import { DetailAdvanced } from "./detail-advanced";
import { DetailParallel } from "./detail-parallel";
import {
  NewMessage,
  type MessageInput,
  type NewMessageResult,
  type Preacher,
} from "./new-message";
import { PartsEditor } from "./parts-editor";
import { PasteLink, type NewLink } from "./paste-link";
import { ShareSlides, changeSlidesShare } from "./share-slides";

/** «Más»: announcements, message, resources, parallel activities and parts. */
export function DetailMoreTab({
  active,
  busy,
  catalog,
  confirm,
  createLink,
  createMessage,
  currentType,
  demo,
  edit,
  editSub,
  hidden,
  preacher,
  setSharedSlides,
  sharedSlides,
  slides,
}: {
  active: EditorBlock;
  busy: boolean;
  catalog: Catalog;
  confirm: ReturnType<typeof useConfirm>[1];
  createLink: (input: {
    url: string;
    title: string;
    note: string;
  }) => Promise<NewLink | { message: string }>;
  createMessage: (
    input: MessageInput,
    savedId: string | undefined,
  ) => Promise<NewMessageResult>;
  currentType: Catalog["blockTypes"][number] | undefined;
  demo: boolean;
  edit: (patch: Partial<EditorBlock>) => void;
  editSub: (
    index: number,
    patch: Partial<EditorBlock["subactivities"][number]>,
  ) => void;
  hidden: boolean;
  preacher: Preacher;
  setSharedSlides: Dispatch<SetStateAction<Set<string>>>;
  sharedSlides: Set<string>;
  slides: { meetingId: string; marked: string[]; savedKeys: string[] } | null;
}) {
  return (
    <div data-detail-tab="mas" hidden={hidden}>
      <Choices
        key={`${active.clientKey}-announcements`}
        label="Anuncios"
        section="announcements"
        suggested={
          blockPresentation(currentType?.name ?? active.name).kind ===
          "announcement"
        }
        items={catalog.announcements}
        value={active.announcementIds}
        disabled={busy}
        onChange={(announcementIds) => edit({ announcementIds })}
      />
      <Choices
        key={`${active.clientKey}-messages`}
        label="Mensaje"
        section="messages"
        suggested={
          blockPresentation(currentType?.name ?? active.name).kind === "message"
        }
        items={catalog.messages}
        value={active.messageIds}
        disabled={busy}
        onChange={(messageIds) => edit({ messageIds })}
        header={
          <>
            <NewMessage
              disabled={busy}
              people={offerable(catalog.people)}
              preacher={preacher}
              onCreate={async (input, savedId) => {
                const created = await createMessage(input, savedId);
                if ("added" in created)
                  edit({
                    messageIds: [...active.messageIds, created.added.id],
                  });
                return created;
              }}
            />
            <p className="muted">Elegir uno ya cargado</p>
          </>
        }
      />
      {slides && active.messageIds.length > 0 && (
        <ShareSlides
          key={`${active.clientKey}-slides`}
          checked={sharedSlides.has(active.clientKey)}
          saved={slides.savedKeys.includes(active.clientKey)}
          disabled={busy || demo}
          onChange={(next) =>
            changeSlidesShare(
              next,
              (shared) =>
                setMessageSlidesShared({
                  meetingId: slides.meetingId,
                  blockKey: active.clientKey,
                  shared,
                }),
              (shared) =>
                setSharedSlides((set) => {
                  const copy = new Set(set);
                  if (shared) copy.add(active.clientKey);
                  else copy.delete(active.clientKey);
                  return copy;
                }),
            )
          }
        />
      )}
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
        edit={edit}
        editSub={editSub}
      />
      <PartsEditor
        block={active}
        teams={catalog.teams}
        people={catalog.people}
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
