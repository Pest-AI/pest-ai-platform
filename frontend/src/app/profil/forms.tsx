"use client";

import { useActionState, useEffect, useRef } from "react";

import { PasswordInput } from "@/components/password-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import { type ProfileState, changePassword, saveProfile } from "./actions";

const field =
  "mt-1.5 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none";

export function ProfileForm({
  firstName,
  lastName,
  language,
}: {
  firstName: string;
  lastName: string;
  language: string;
}) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, { status: "idle" });
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="text-[13px] font-semibold">Prénom</span>
        <input name="first_name" required defaultValue={firstName} autoComplete="given-name" className={field} />
      </label>
      <label className="block">
        <span className="text-[13px] font-semibold">Nom</span>
        <input name="last_name" required defaultValue={lastName} autoComplete="family-name" className={field} />
      </label>
      <label className="block sm:col-span-2">
        <span className="text-[13px] font-semibold">Langue des messages</span>
        <select name="preferred_language" defaultValue={language} className={field}>
          <option value="fr">Français</option>
          <option value="wo">Wolof</option>
          <option value="ff">Pulaar</option>
        </select>
      </label>
      <div className="flex items-center justify-between gap-3 sm:col-span-2">
        <p role="status" className="text-[13px] font-semibold text-success">
          {state.status === "done" ? state.message : ""}
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
      {state.status === "error" ? (
        <Alert tone="danger" className="sm:col-span-2">
          {state.message}
        </Alert>
      ) : null}
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<ProfileState, FormData>(changePassword, { status: "idle" });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === "done") form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="grid gap-4">
      <label className="block">
        <span className="text-[13px] font-semibold">Mot de passe actuel</span>
        <PasswordInput name="current_password" autoComplete="current-password" required className="mt-1.5" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-[13px] font-semibold">Nouveau mot de passe</span>
          <PasswordInput name="new_password" autoComplete="new-password" required minLength={8} className="mt-1.5" />
        </label>
        <label className="block">
          <span className="text-[13px] font-semibold">Confirmer</span>
          <PasswordInput name="confirm_password" autoComplete="new-password" required minLength={8} className="mt-1.5" />
        </label>
      </div>
      <p className="text-[12px] text-muted">
        8 caractères au moins. Évitez votre nom, votre numéro ou un mot trop courant.
      </p>
      {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
      {state.status === "done" ? (
        <p role="status" className="rounded-xl bg-brand-50 px-4 py-3 text-[13px] font-semibold text-forest">
          {state.message}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" variant="gold" disabled={pending}>
          {pending ? "Changement…" : "Changer le mot de passe"}
        </Button>
      </div>
    </form>
  );
}
