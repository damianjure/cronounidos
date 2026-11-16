import { requireAccess } from "@/lib/auth";

type Access = Awaited<ReturnType<typeof requireAccess>>;
export type ApprovedAccess = Extract<Access, { state: "approved" }>;

/** Acceso aprobado o `null` (la acción responde «Volvé a ingresar…»). */
export async function requireApprovedAccess(): Promise<ApprovedAccess | null> {
  const a = await requireAccess();
  return a.state === "approved" ? a : null;
}

/** Espera una consulta y, si lanza, devuelve `fallback` en vez de propagar. */
export function settle<T, F>(
  promise: PromiseLike<T>,
  fallback: F,
): Promise<T | F> {
  return Promise.resolve(promise).then(
    (value) => value,
    () => fallback,
  );
}
