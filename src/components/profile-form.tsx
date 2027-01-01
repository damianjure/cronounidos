"use client";

import { keepOnFailure } from "@/lib/keep-on-failure";
import { UnsavedFields } from "@/components/ui/unsaved-fields";
import { useActionState, useEffect, useRef, useState } from "react";
import { completeProfile } from "@/app/completar-perfil/actions";
import { Avatar } from "@/components/avatar";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { SubmitButton } from "@/components/submit-button";
import { useFormFeedback } from "@/components/form-feedback";
import { shrinkPhoto } from "@/lib/avatar-client";
import { thenForgetOwnAvatar } from "@/lib/own-avatar";
import type { ProfileFieldKey, ProfilePrefill } from "@/lib/profile";

const FIELD: Record<
  ProfileFieldKey,
  {
    label: string;
    required: boolean;
    autoComplete: string;
    type?: string;
    inputMode?: "tel";
    hint?: string;
  }
> = {
  firstName: { label: "Nombre", required: true, autoComplete: "given-name" },
  lastName: { label: "Apellido", required: true, autoComplete: "family-name" },
  phone: {
    label: "Teléfono",
    required: false,
    autoComplete: "tel",
    type: "tel",
    inputMode: "tel",
    hint: "Opcional. Solo lo ve Admin.",
  },
  birthDate: {
    label: "Fecha de cumpleaños",
    required: false,
    autoComplete: "bday",
    type: "date",
    hint: "Opcional. Admin ve la fecha; el Coordinador de reunión y el Responsable de tu equipo, solo el día y el mes.",
  },
};

const save = keepOnFailure(thenForgetOwnAvatar(completeProfile));

function PhotoField({
  avatarUrl,
  initials,
  googlePhoto,
  shared,
  inReview,
  error,
}: {
  avatarUrl: string | null;
  initials: string;
  googlePhoto: boolean;
  shared: boolean;
  inReview: boolean;
  error: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  async function choose(file: File | undefined) {
    setProblem("");
    setPreview(null);
    if (!file || !input.current) return;
    try {
      const small = await shrinkPhoto(file);
      const transfer = new DataTransfer();
      transfer.items.add(small);
      input.current.files = transfer.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      input.current.value = "";
      setProblem(
        "No pudimos leer esa imagen. Probá con otra (JPG, PNG o WebP).",
      );
    }
  }
  return (
    <div className="photo-field">
      <div className="photo-field-row">
        <Avatar url={preview ?? avatarUrl} initials={initials} size="lg" />
        <div className="stack-compact">
          <span className="field-label">
            Foto{!googlePhoto ? " (opcional)" : ""}
          </span>
          <label className="button button-outline" htmlFor="profile-photo">
            {avatarUrl || preview ? "Cambiar foto" : "Elegir una foto"}
          </label>
        </div>
      </div>
      <input
        ref={input}
        id="profile-photo"
        name="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="visually-hidden"
        aria-describedby="profile-photo-hint"
        onChange={(e) => void choose(e.target.files?.[0])}
      />
      {googlePhoto && (
        <label className="check">
          <input type="checkbox" name="useGooglePhoto" defaultChecked />
          Usar mi foto de Google
        </label>
      )}
      {avatarUrl && (
        <label className="check">
          <input type="checkbox" name="removePhoto" />
          Quitar mi foto
        </label>
      )}
      <label className="check">
        <input type="checkbox" name="sharePhoto" defaultChecked={shared} />
        Que mis compañeros vean mi foto
      </label>
      <span id="profile-photo-hint" className="muted">
        JPG, PNG o WebP. Sin marcar, la ve solo Admin
        {inReview && ", que revisa tu cuenta"}; marcada, toda la organización.
      </span>
      {problem && (
        <span className="field-error" role="alert">
          {problem}
        </span>
      )}
      {error}
    </div>
  );
}

export function ProfileForm({
  email,
  prefill,
  provider,
  avatarUrl,
  googlePhoto,
  photoShared = false,
  returnTo,
  volver,
  omitBirthDate = false,
  inReview = false,
  asksAccess = false,
}: {
  email: string | null;
  prefill: ProfilePrefill;
  provider: "google" | "email";
  avatarUrl: string | null;
  // Google supplied a picture and there is no saved photo yet.
  googlePhoto: boolean;
  // The person allowed the team to see their photo (profiles.photo_shared).
  photoShared?: boolean;
  // «cuenta»: edited from «Mi cuenta» (saves and stays there).
  returnTo?: "cuenta";
  // The internal page that asked for the data: saving comes back to it.
  volver?: string;
  // First entry (Fase 7): the birthday is asked in «Mi cuenta», not here.
  omitBirthDate?: boolean;
  // The account is still waiting for Admin: say who looks at the data.
  inReview?: boolean;
  // Saving also asks Admin for access, so the button says it.
  asksAccess?: boolean;
}) {
  const [state, action] = useActionState(save, {
    message: "",
  });
  const { ref, attrs, error } = useFormFeedback(state);
  const initials =
    [prefill.values.firstName, prefill.values.lastName]
      .map((p) => p.trim()[0])
      .filter(Boolean)
      .join("")
      .toUpperCase() || "?";
  const photo = (
    <PhotoField
      avatarUrl={avatarUrl}
      initials={initials}
      googlePhoto={googlePhoto}
      shared={photoShared}
      inReview={inReview}
      error={error("photo")}
    />
  );
  // «Mi cuenta» keeps its own order; the first-entry screen puts the photo on
  // top and the account line at the end (Fase 7, Registro).
  const firstEntry = !returnTo;
  const account = email && (
    <p className="muted">
      Cuenta: <strong>{email}</strong>
      {provider === "google" && " (de tu cuenta de Google)"}
    </p>
  );
  return (
    <form
      action={action}
      ref={ref}
      // React resets a form after its action: a refused save lost the text, and
      // the next one saved the old values.
      onReset={(event) => event.preventDefault()}
    >
      <UnsavedFields description="Lo que cargaste se pierde si salís ahora." />
      {!firstEntry && photo}
      {!firstEntry && <RequiredLegend />}
      {returnTo && <input type="hidden" name="from" value={returnTo} />}
      {volver && <input type="hidden" name="volver" value={volver} />}
      {!firstEntry && account}
      {firstEntry && photo}
      {prefill.order
        .filter((key) => !(omitBirthDate && key === "birthDate"))
        .map((key) => {
          const f = FIELD[key];
          const hintId = `profile-${key}-hint`;
          const fromProvider = prefill.fromProvider.includes(key);
          const note = fromProvider
            ? "Tomado de tu cuenta de Google."
            : key === "phone" && inReview
              ? "Opcional. Solo lo ve Admin, que revisa tu cuenta."
              : f.hint;
          return (
            <label className="field" key={key}>
              {f.required ? (
                <RequiredLabel>{f.label}</RequiredLabel>
              ) : (
                <span className="field-label">{f.label}</span>
              )}
              <input
                name={key}
                type={f.type ?? "text"}
                inputMode={f.inputMode}
                autoComplete={f.autoComplete}
                defaultValue={prefill.values[key]}
                required={f.required}
                maxLength={key === "phone" ? 30 : key === "birthDate" ? 10 : 60}
                min={key === "birthDate" ? "1900-01-01" : undefined}
                {...attrs(key)}
                aria-describedby={
                  [attrs(key)["aria-describedby"], note ? hintId : undefined]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
              />
              {note && (
                <span id={hintId} className="muted">
                  {note}
                </span>
              )}
              {error(key)}
            </label>
          );
        })}
      {firstEntry && account}
      {state.message && (
        <p
          className={`form-message ${state.ok ? "" : "error"}`}
          tabIndex={-1}
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}
      <SubmitButton>
        {returnTo
          ? "Guardar"
          : asksAccess
            ? "Guardar y pedir acceso"
            : "Guardar y continuar"}
      </SubmitButton>
    </form>
  );
}
