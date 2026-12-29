"use client";
import { useMemo, useRef, useState } from "react";
import {
  quickCreatePerson,
  createBlockLink,
} from "@/app/(interno)/cronograma/actions";
import { saveCatalogItem } from "@/app/(interno)/cronograma/contenidos/actions";
import { submitMessage, type MessageInput, type Preacher } from "./new-message";
import type { Catalog } from "@/lib/editor/model";

/**
 * The catalog plus what was created from the editor (people, links and
 * messages), and how each one is created.
 */
export function useCatalogAdditions({
  baseCatalog,
  demo,
  preacher,
  setError,
}: {
  baseCatalog: Catalog;
  demo: boolean;
  preacher: Preacher;
  setError: (message: string) => void;
}) {
  // People created from the editor join the catalog without a reload.
  const [createdPeople, setCreatedPeople] = useState<Catalog["people"]>([]);
  // Links pasted into a block join the catalog without a reload.
  const [createdLinks, setCreatedLinks] = useState<Catalog["resources"]>([]);
  // Messages created in an activity join the catalog the same way.
  const [createdMessages, setCreatedMessages] = useState<Catalog["messages"]>(
    [],
  );
  const catalog = useMemo(
    () => ({
      ...baseCatalog,
      people: [...baseCatalog.people, ...createdPeople],
      resources: [...baseCatalog.resources, ...createdLinks],
      messages: [...baseCatalog.messages, ...createdMessages],
    }),
    [baseCatalog, createdPeople, createdLinks, createdMessages],
  );
  // EDIT-5: a retry of the same person after a network failure reuses the same
  // requestId, so the server's idempotency prevents creating them twice.
  const createRequest = useRef<{ key: string; id: string } | null>(null);
  function createRequestId(
    firstName: string,
    lastName: string,
    teamId: string | null,
  ) {
    const key = `${firstName}\u0000${lastName}\u0000${teamId ?? ""}`;
    if (createRequest.current?.key !== key)
      createRequest.current = { key, id: crypto.randomUUID() };
    return createRequest.current.id;
  }
  async function createLink(input: {
    url: string;
    title: string;
    note: string;
  }) {
    const created = demo
      ? {
          ok: true as const,
          id: crypto.randomUUID(),
          name: input.title,
          url: input.url,
        }
      : await createBlockLink(input).catch(() => ({
          ok: false as const,
          message:
            "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
        }));
    if (!created.ok) return { message: created.message };
    setCreatedLinks((list) => [
      ...list,
      {
        id: created.id,
        name: created.name,
        url: created.url,
        storagePath: null,
      },
    ]);
    return { id: created.id, name: created.name, url: created.url };
  }
  async function createMessage(
    input: MessageInput,
    savedId: string | undefined,
  ) {
    const result = await submitMessage(
      input,
      preacher,
      demo ? undefined : savedId,
      demo
        ? async () => ({
            ok: true,
            message: "",
            savedId: crypto.randomUUID(),
          })
        : (form) =>
            saveCatalogItem({ message: "" }, form).catch(() => ({
              message:
                "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
              savedId,
            })),
    );
    if ("added" in result)
      setCreatedMessages((list) => [
        ...list,
        {
          id: result.added.id,
          name: result.added.name,
          ...(input.preacherId && {
            preacher: {
              messageId: result.added.id,
              hidden: input.hidden,
              personId: input.preacherId,
              name:
                catalog.people.find((p) => p.id === input.preacherId)?.name ??
                null,
            },
          }),
        },
      ]);
    return result;
  }
  // Directory add from the editor; the new person joins the catalog.
  async function createPerson(
    firstName: string,
    lastName: string,
    teamId: string | null,
  ) {
    const created = demo
      ? {
          ok: true as const,
          personId: crypto.randomUUID(),
          name: `${firstName} ${lastName}`,
        }
      : await quickCreatePerson({
          requestId: createRequestId(firstName, lastName, teamId),
          firstName,
          lastName,
          teamId,
        }).catch(() => ({
          ok: false as const,
          message:
            "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
        }));
    if (created.ok) createRequest.current = null;
    if (!created.ok) {
      setError(created.message);
      return null;
    }
    setCreatedPeople((list) => [
      ...list,
      { id: created.personId, name: created.name, noAccount: true },
    ]);
    return created;
  }
  return { catalog, createLink, createMessage, createPerson };
}
