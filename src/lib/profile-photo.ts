import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AVATAR_BUCKET,
  AVATAR_MAX_BYTES,
  avatarPath,
  sniffImage,
  type AvatarType,
} from "./avatar";

export type PhotoBytes = { bytes: Uint8Array; type: AvatarType };

// Copies the picture Google supplied. Any failure returns null: the photo is a
// convenience and never stops the profile from being saved.
export async function fetchGooglePhoto(
  url: string,
): Promise<PhotoBytes | null> {
  try {
    const res = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: { accept: "image/jpeg,image/png,image/webp" },
    });
    if (!res.ok) return null;
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > AVATAR_MAX_BYTES) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > AVATAR_MAX_BYTES) return null;
    const type = sniffImage(bytes);
    return type ? { bytes, type } : null;
  } catch {
    return null;
  }
}

export type UploadCheck =
  { ok: true; photo: PhotoBytes } | { ok: false; message: string };

export async function readUploadedPhoto(file: File): Promise<UploadCheck> {
  const invalid = {
    ok: false as const,
    message: "La foto debe ser JPG, PNG o WebP de hasta 1 MB.",
  };
  if (file.size === 0 || file.size > AVATAR_MAX_BYTES) return invalid;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  return type ? { ok: true, photo: { bytes, type } } : invalid;
}

// Written with the caller's own session: the bucket policy only lets a person
// write inside their own folder.
export async function storeAvatar(
  client: SupabaseClient,
  userId: string,
  photo: PhotoBytes,
) {
  const path = avatarPath(userId, photo.type);
  const { error } = await client.storage
    .from(AVATAR_BUCKET)
    .upload(path, photo.bytes, { contentType: photo.type, upsert: true });
  return error ? null : path;
}

export async function removeAvatarFile(client: SupabaseClient, path: string) {
  await client.storage
    .from(AVATAR_BUCKET)
    .remove([path])
    .catch(() => undefined);
}

// Short-lived links, never stored. A failure just means no photo is shown.
export async function avatarUrls(
  client: SupabaseClient,
  paths: (string | null | undefined)[],
) {
  const wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const urls = new Map<string, string>();
  if (wanted.length === 0) return urls;
  try {
    const { data } = await client.storage
      .from(AVATAR_BUCKET)
      .createSignedUrls(wanted, 3600);
    for (const row of data ?? [])
      if (row.path && row.signedUrl) urls.set(row.path, row.signedUrl);
  } catch {
    /* decoration only */
  }
  return urls;
}
