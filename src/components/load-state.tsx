import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/access-denied";
import { ErrorState } from "@/components/error-state";
import type { LoadProblem } from "@/lib/load-outcome";

export function renderLoadProblem(problem: LoadProblem, page = true) {
  switch (problem.kind) {
    case "not-found":
      return notFound();
    case "forbidden":
      return <AccessDenied />;
    case "failure":
      return <ErrorState page={page} title="No se pudo cargar" />;
  }
}
