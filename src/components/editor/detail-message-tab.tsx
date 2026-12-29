"use client";
import type { Dispatch, SetStateAction } from "react";
import { setMessageSlidesShared } from "@/app/(interno)/cronograma/actions";
import { offerable, type Catalog, type EditorBlock } from "@/lib/editor/model";
import { preacherText } from "@/lib/preacher";
import { CatalogChoices as Choices } from "./catalog-choices";
import {
  NewMessage,
  type MessageInput,
  type NewMessageResult,
  type Preacher,
} from "./new-message";
import { NoNotice, type Conduct } from "./no-notice";
import { ShareSlides, changeSlidesShare } from "./share-slides";

export type SlidesShare = {
  meetingId: string;
  marked: string[];
  savedKeys: string[];
};

/** «Mensaje»: a new one or one already loaded, its preacher and its slides. */
export function DetailMessageTab({
  active,
  busy,
  catalog,
  conduct,
  createMessage,
  demo,
  edit,
  hidden,
  preacher,
  setSharedSlides,
  sharedSlides,
  slides,
}: {
  active: EditorBlock;
  busy: boolean;
  catalog: Catalog;
  conduct: Conduct;
  createMessage: (
    input: MessageInput,
    savedId: string | undefined,
  ) => Promise<NewMessageResult>;
  demo: boolean;
  edit: (patch: Partial<EditorBlock>) => void;
  hidden: boolean;
  preacher: Preacher;
  setSharedSlides: Dispatch<SetStateAction<Set<string>>>;
  sharedSlides: Set<string>;
  slides: SlidesShare | null;
}) {
  const preached = active.messageIds.flatMap(
    (id) => catalog.messages.find((m) => m.id === id)?.preacher ?? [],
  );
  return (
    <div data-detail-tab="mensaje" hidden={hidden}>
      <Choices
        key={`${active.clientKey}-messages`}
        label="Mensaje"
        section="messages"
        suggested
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
              notice={(personId, nameHidden) => (
                <NoNotice
                  personId={personId}
                  by="predicar"
                  people={catalog.people}
                  conduct={conduct}
                  disabled={busy}
                  canAdd={!nameHidden}
                />
              )}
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
      {preached.map((entry) => (
        <div className="stack-compact" key={entry.messageId}>
          <p>{preacherText(entry)}</p>
          <NoNotice
            personId={entry.personId}
            by="predicar"
            people={catalog.people}
            conduct={conduct}
            disabled={busy}
            canAdd={!entry.hidden}
          />
        </div>
      ))}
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
    </div>
  );
}
