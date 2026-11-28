import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";

export type CierreRead<T> =
  { kind: "loaded"; data: T } | { kind: "forbidden" | "failure" };

export async function readCierreSection<T>(
  read: () => PromiseLike<{ data: unknown; error: { message: string } | null }>,
  schema: z.ZodType<T>,
): Promise<CierreRead<T>> {
  try {
    const { data, error } = await read();
    if (error)
      return {
        kind: error.message.includes("Forbidden") ? "forbidden" : "failure",
      };
    return { kind: "loaded", data: schema.parse(data) };
  } catch (error) {
    unstable_rethrow(error);
    return { kind: "failure" };
  }
}
