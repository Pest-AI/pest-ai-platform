"use client";

import { useActionState } from "react";

import { PasswordInput } from "@/components/password-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PhoneField } from "@/components/phone-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { type ActivationState, activateAccount } from "./actions";

const LABEL = "leading-[24px] font-medium text-ink text-[16px] sm:text-[18px] sm:leading-[24px]";

/** `byEmail` : agronome ou membre d'une ONG, qui active son compte avec son e-mail (lot 28B :
 * le lien de l'e-mail d'invitation remplit l'adresse et le code). */
export function ActivationForm({ byEmail = false, email = "", code = "" }: { byEmail?: boolean; email?: string; code?: string }) {
  const [state, action, pending] = useActionState<ActivationState, FormData>(activateAccount, { message: null, email, code });
  return (
    <form action={action} className="mt-7 space-y-5" key={`${state.phone}-${state.code}-${state.message}`}>
      {state.message ? <Alert className="text-[14px] leading-snug sm:text-[15px]">{state.message}</Alert> : null}
      {byEmail ? (
        <div className="space-y-1.5">
          <Label htmlFor="email" className={LABEL}>E-mail</Label>
          <div className="mt-2.5">
            <Input variant="auth" id="email" name="email" type="email" defaultValue={state.email} placeholder="exemple@email.com" autoComplete="username" required />
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor="phone_number" className={LABEL}>Numéro de téléphone</Label>
          <div className="mt-2.5">
            <PhoneField id="phone_number" defaultValue={state.phone} autoComplete="username" large required />
          </div>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="code" className={LABEL}>Code d&apos;activation</Label>
        <div className="mt-2.5">
          <Input
            variant="auth"
            id="code"
            name="code"
            defaultValue={state.code}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ABCD-EF12"
            className="font-mono tracking-[0.12em] uppercase"
            aria-describedby="code-hint"
            required
          />
        </div>
        <p id="code-hint" className="text-[12px] leading-relaxed text-muted sm:text-[13px]">
          {byEmail ? "Code reçu par e-mail ou de PEST AI, valable 7 jours." : "Reçu de votre organisation, valable 7 jours."}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password" className={LABEL}>Choisissez un mot de passe</Label>
        <div className="mt-2.5">
          <PasswordInput variant="auth" id="password" name="password" autoComplete="new-password" aria-describedby="password-hint" required />
        </div>
        <p id="password-hint" className="text-[12px] leading-relaxed text-muted sm:text-[13px]">
          8 caractères minimum, pas uniquement des chiffres.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password_confirm" className={LABEL}>Confirmez le mot de passe</Label>
        <div className="mt-2.5">
          <PasswordInput variant="auth" id="password_confirm" name="password_confirm" autoComplete="new-password" required />
        </div>
      </div>
      <Button type="submit" size="lg" className="h-[52px] rounded-xl w-full text-[15px] font-medium sm:text-[16px]" disabled={pending}>
        {pending ? "Activation…" : "Activer mon compte"}
      </Button>
    </form>
  );
}
