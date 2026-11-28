import { unstable_rethrow } from "next/navigation";

export type LoadProblem = { kind: "not-found" | "forbidden" | "failure" };
export type LoadOutcome<T> = { kind: "loaded"; data: T } | LoadProblem;

/** A null read means no visible row; a failed read says nothing about access. */
export async function loadOutcome<T>(
  read: () => Promise<T | null>,
): Promise<LoadOutcome<T>> {
  try {
    const data = await read();
    return data === null ? { kind: "not-found" } : { kind: "loaded", data };
  } catch (error) {
    unstable_rethrow(error);
    return { kind: "failure" };
  }
}

/** Only apply screen permissions after reading the resource in its scope. */
export function withLoadPermission<T>(
  outcome: LoadOutcome<T>,
  allowed: (data: T) => boolean,
): LoadOutcome<T> {
  return outcome.kind === "loaded" && !allowed(outcome.data)
    ? { kind: "forbidden" }
    : outcome;
}
