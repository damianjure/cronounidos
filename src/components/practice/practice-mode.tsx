"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AgendaView } from "@/components/agenda/agenda-view";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { PracticeLive } from "@/components/practice/practice-live";
import { Button } from "@/components/ui/button";
import { editorAgenda } from "@/lib/agenda/model";
import { examplePractice } from "@/lib/practice";
import { markPracticeSeen } from "@/lib/practice-seen";

/** Draft, publish and live of an example meeting, all in the browser. */
export function PracticeMode({ today }: { today: string }) {
  const [example] = useState(() => examplePractice(today));
  const [snapshot, setSnapshot] = useState(example.snapshot);
  const [step, setStep] = useState<"draft" | "published" | "live">("draft");
  useEffect(() => markPracticeSeen(window.localStorage), []);
  if (step === "live")
    return (
      <PracticeLive
        blocks={snapshot.blocks}
        onExit={() => setStep("published")}
      />
    );
  if (step === "published")
    return (
      <div className="practice-screen">
        <div className="page-heading">
          <h1>{snapshot.metadata.title}</h1>
        </div>
        <p className="notice">
          Publicada de práctica: así la vería el equipo. Nadie recibió avisos.
        </p>
        <div className="meeting-row-actions">
          <Button onClick={() => setStep("live")}>Iniciar en vivo</Button>
          <Button variant="outline" onClick={() => setStep("draft")}>
            Volver al borrador
          </Button>
          <Link className="button button-ghost" href="/cronograma">
            Salir de la práctica
          </Link>
        </div>
        <section className="panel">
          <AgendaView blocks={editorAgenda(snapshot, example.catalog)} />
        </section>
      </div>
    );
  return (
    <MeetingEditor
      initial={snapshot}
      catalog={example.catalog}
      demo
      statusLine={
        <p className="notice">
          Modo práctica: probá lo que quieras, no se guarda ni se avisa a nadie.
        </p>
      }
      practice={{
        onPublished: (published) => {
          setSnapshot(published);
          setStep("published");
        },
      }}
    />
  );
}
