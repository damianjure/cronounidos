"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  LINK_CONSENT_COOKIE,
  LINK_COOKIE,
  isLinkToken,
} from "@/lib/invitations";
import { accessRequestOrgSlug, savingAsksAccess } from "@/lib/access-request";
import { accessContext } from "@/lib/auth";
import { linkCookieOptions, redeemLinkAndRedirect } from "@/app/unirse/redeem";
import { googlePictureUrl } from "@/lib/avatar";
import { profileInput } from "@/lib/profile";
import {
  fetchGooglePhoto,
  readUploadedPhoto,
  removeAvatarFile,
  storeAvatar,
  type PhotoBytes,
} from "@/lib/profile-photo";
import { afterLoginPath } from "@/lib/session-expired";
import { serverClient } from "@/lib/supabase/server";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";

// The account is always the caller's own: it comes from the session, never from
// the form. Saving data does not approve the account or grant any access; an
// account with no membership also asks for it here (the button says so).
export async function completeProfile(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const access = await accessContext();
  if (access.state === "unconfigured")
    return {
      message: "El servicio no está disponible por ahora. Avisá a Admin.",
    };
  if (access.state === "anonymous") redirect("/ingresar");
  const parsed = profileInput.safeParse({
    firstName: form.get("firstName") ?? "",
    lastName: form.get("lastName") ?? "",
    phone: form.get("phone") ?? "",
    birthDate: form.get("birthDate") ?? "",
  });
  if (!parsed.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: fieldErrors(parsed.error.issues, {
        firstName: { name: "firstName", message: "Ingresá tu nombre." },
        lastName: { name: "lastName", message: "Ingresá tu apellido." },
        phone: {
          name: "phone",
          message: "Usá entre 7 y 15 dígitos, con + o espacios si querés.",
        },
        birthDate: {
          name: "birthDate",
          message: "Elegí una fecha válida que no sea futura.",
        },
      }),
    };
  const client = await serverClient();
  const { data: current } = await client
    .from("profiles")
    .select("avatar_path")
    .eq("user_id", access.user.id)
    .maybeSingle();
  const previous: string | null = current?.avatar_path ?? null;

  // Photo: an uploaded file wins; otherwise Google's picture if asked for;
  // «quitar» clears it. Google's copy failing never blocks the save.
  const file = form.get("photo");
  let photo: PhotoBytes | null = null;
  let photoFailed = false;
  if (file instanceof File && file.size > 0) {
    const checked = await readUploadedPhoto(file);
    if (!checked.ok)
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: { photo: checked.message },
      };
    photo = checked.photo;
  } else if (form.get("useGooglePhoto") === "on") {
    const url = googlePictureUrl(access.user);
    photo = url ? await fetchGooglePhoto(url) : null;
    photoFailed = !photo;
  }
  const remove = !photo && form.get("removePhoto") === "on";
  let path: string | null = null;
  if (photo) {
    path = await storeAvatar(client, access.user.id, photo);
    if (!path) {
      if (file instanceof File && file.size > 0)
        return {
          message:
            "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
        };
      photoFailed = true;
    }
  }

  const { error } = await client.rpc("complete_my_profile", {
    p_first: parsed.data.firstName,
    p_last: parsed.data.lastName,
    p_phone: parsed.data.phone,
    p_birth: parsed.data.birthDate,
    p_avatar_path: path,
    p_clear_avatar: remove,
    p_photo_shared: form.get("sharePhoto") === "on",
  });
  if (error)
    return {
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    };
  // The browser prefetched pages while the profile was incomplete, and those
  // prefetches say «go complete your data». Drop them, or saving loops back here.
  revalidatePath("/", "layout");
  // A different extension leaves the old file behind: delete it.
  if (previous && ((path && path !== previous) || remove))
    await removeAvatarFile(client, previous);
  // Editing from «Mi cuenta» (approved accounts only) stays there.
  if (form.get("from") === "cuenta" && access.state === "approved")
    redirect("/cuenta?ok=datos");
  // A person sent here by a team link already said «Unirme al equipo»: with the
  // name filled in the join completes now, without asking again.
  const jar = await cookies();
  const consent = jar.get(LINK_CONSENT_COOKIE)?.value;
  const prefix = `${access.user.id}:`;
  const kept = consent?.startsWith(prefix)
    ? consent.slice(prefix.length)
    : null;
  if (consent)
    jar.set(LINK_CONSENT_COOKIE, "", { ...linkCookieOptions(), maxAge: 0 });
  if (isLinkToken(kept) && jar.get(LINK_COOKIE)?.value === kept)
    await redeemLinkAndRedirect(kept);
  // The data is already saved: a request that fails says so on /pendiente, which
  // keeps its own button to try again.
  let asking = "";
  if (savingAsksAccess(access, jar.get(LINK_COOKIE)?.value)) {
    const asked = await client.rpc("request_access", {
      p_slug: accessRequestOrgSlug(),
    });
    if (asked.error) asking = "&error=solicitud";
  }
  // The page that asked for the data gets the person back, within this app.
  const back = form.get("volver");
  redirect(
    access.state === "approved"
      ? afterLoginPath(back)
      : `/pendiente?perfil=1${photoFailed ? "&foto=error" : ""}${asking}`,
  );
}
