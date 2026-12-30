import { unstable_rethrow } from "next/navigation";

const NO_CONNECTION =
  "No se guardó. Revisá tu conexión: lo que escribiste sigue acá.";
const SERVER_PROBLEM =
  "No se guardó por un problema nuestro. Lo que escribiste sigue acá. Reintentá en un momento.";

/** A dropped connection says so; any other error does not blame the network. */
export function saveFailureMessage(error: unknown, onLine: boolean) {
  return !onLine || error instanceof TypeError ? NO_CONNECTION : SERVER_PROBLEM;
}

type Failed<S> = (message: string, previous: S, form: FormData) => S;

const refused = <S>(message: string, previous: S) =>
  ({ ...previous, ok: false, message, fieldErrors: undefined }) as S;

/**
 * For the action of `useActionState`: a send that fails (no connection, server
 * down) becomes an answer to the form. Thrown, it would replace the whole
 * screen and what was typed would be lost. `failed` is for a state that does
 * not speak through `message`.
 */
export function keepOnFailure<S>(
  action: (previous: S, form: FormData) => S | Promise<S>,
  failed: Failed<S> = refused,
) {
  return async (previous: S, form: FormData): Promise<S> => {
    try {
      return await action(previous, form);
    } catch (error) {
      // Redirects and «not found» travel as thrown errors.
      unstable_rethrow(error);
      return failed(
        saveFailureMessage(error, navigator.onLine),
        previous,
        form,
      );
    }
  };
}
