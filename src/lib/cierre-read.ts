import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { isDbError } from "@/lib/db-errors";

export type CierreRead<T> =
  { kind: "loaded"; data: T } | { kind: "forbidden" | "failure" };

export async function readCierreSection<T>(
  read: () => PromiseLike<{
    data: unknown;
    error: { code?: string; message: string } | null;
  }>,
  schema: z.ZodType<T>,
): Promise<CierreRead<T>> {
  try {
    const { data, error } = await read();
    if (error)
      return {
        kind: isDbError(error, "forbidden") ? "forbidden" : "failure",
      };
    return { kind: "loaded", data: schema.parse(data) };
  } catch (error) {
    unstable_rethrow(error);
    return { kind: "failure" };
  }
}
