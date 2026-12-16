// Sin `server-only`: no guarda nada secreto y fuera del servidor `cache` no
// memoriza, así que importarlo desde el cliente no rompe nada (y los tests de
// páginas no necesitan simular ese módulo).
import { cache } from "react";

// Preguntas de permiso que una misma carga de página hacía varias veces con los
// mismos argumentos (medido 16/12/2026: «administer» hasta 5 veces por página,
// can_edit_meetings 3, can_share_program 3). Se responden una vez por pedido.
//
// Solo preguntas de permiso de la persona que navega, nunca datos: la memoria
// dura todo el pedido, también la acción que escribe y el render que le sigue,
// y un dato leído antes de la escritura quedaría viejo. Un permiso que cambia
// en esa misma acción (alguien que se quita su propio rol) se ve en la próxima
// carga.
export const PERMISSION_RPCS = [
  "has_permission",
  "can_edit_meetings",
  "can_share_program",
  "can_staff_meeting",
  "team_note_editor_teams",
] as const;
export type PermissionRpc = (typeof PERMISSION_RPCS)[number];

type RpcClient = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: unknown }>;
};
type RpcResult = { data: unknown; error: unknown };

// El cliente es parte de la clave: otro cliente (otra sesión, o uno de
// servicio) nunca recibe una respuesta guardada para este.
const ask = cache(
  async (client: RpcClient, fn: PermissionRpc, key: string) =>
    (await client.rpc(fn, JSON.parse(key))) as RpcResult,
);

/** `client.rpc(fn, args)` para una pregunta de permiso, una vez por pedido. */
export async function permissionRpc<C extends RpcClient>(
  client: C,
  fn: PermissionRpc,
  args: Record<string, unknown>,
): Promise<Awaited<ReturnType<C["rpc"]>>> {
  const result = await ask(client, fn, JSON.stringify(args));
  // Cada llamador recibe su copia: nadie puede cambiarle la respuesta a otro.
  return structuredClone(result) as Awaited<ReturnType<C["rpc"]>>;
}

/** Para `loadNavContext` y otros módulos compartidos con el navegador. */
export function permissionAsker<C extends RpcClient>(client: C) {
  return (fn: PermissionRpc, args: Record<string, unknown>) =>
    permissionRpc(client, fn, args);
}
