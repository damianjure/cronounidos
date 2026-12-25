"use client";
import { useEffect, useState } from "react";
import { baseAnswerSummary } from "@/app/(interno)/cronograma/actions";

/** The answers that the usual meeting would link for the chosen date. */
export function useBaseAnswers(values: Record<string, string>) {
  // Answers asked from the base for the chosen date: only when complete and
  // authorized; a failed load says so and offers to retry.
  const [answers, setAnswers] = useState<
    | { state: "idle" }
    | { state: "loading" }
    | { state: "failed" }
    | { state: "none" }
    | { state: "ready"; total: number; can: number; pending: number }
  >({ state: "idle" });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!values.baseId || !values.date) return;
    let current = true;
    void Promise.resolve().then(
      () => current && setAnswers({ state: "loading" }),
    );
    baseAnswerSummary(values.baseId, values.date).then(
      (r) => {
        if (!current) return;
        if (!r.ok) setAnswers({ state: "failed" });
        else if (!r.summary) setAnswers({ state: "none" });
        else setAnswers({ state: "ready", ...r.summary });
      },
      () => current && setAnswers({ state: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [values.baseId, values.date, reload]);
  return { answers, setReload };
}

/** What `useBaseAnswers` found, said under the date. */
export function BaseAnswersNote({
  answers,
  setReload,
}: ReturnType<typeof useBaseAnswers>) {
  return (
    <>
      {answers.state === "ready" && (
        <small role="status">
          Se vincularán {answers.total} respuestas ({answers.can} disponibles,{" "}
          {answers.pending} sin responder).
        </small>
      )}
      {answers.state === "none" && (
        <small role="status">
          Al crear se suman quienes ya dijeron «puedo» ese día.
        </small>
      )}
      {answers.state === "failed" && (
        <small role="alert">
          No se pudieron cargar las respuestas.{" "}
          <button
            type="button"
            className="link-button"
            onClick={() => setReload((n) => n + 1)}
          >
            Reintentar
          </button>
        </small>
      )}
    </>
  );
}
