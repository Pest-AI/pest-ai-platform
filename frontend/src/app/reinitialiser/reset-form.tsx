"use client";

import Link from "next/link";
import { useActionState } from "react";

import { PasswordInput } from "@/components/password-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import { type ResetState, confirmReset } from "./actions";

const LABEL = "leading-[24px] font-medium text-ink text-[16px] sm:text-[18px] sm:leading-[24px]";

/** Lot 28C : nouveau mot de passe, à partir du lien « mot de passe oublié ». */
export function ResetForm({ uid, token }: { uid: string; token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(confirmReset, { message: null });
  return (
    <form action={action} className="mt-7 space-y-5">
      <input type="hidden" name="uid" value={uid} />
      <input type="hidden" name="token" value={token} />
      {state.message ? (
        <Alert className="text-[14px] leading-snug sm:text-[15px]">
          {state.message}{" "}
          {state.expired ? (
            <Link href="/mot-de-passe-oublie?mode=email" className="font-semibold underline">
              Demander un nouveau lien
            </Link>
          ) : null}
        </Alert>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="password" className={LABEL}>
          Nouveau mot de passe
        </Label>
        <div className="mt-2.5">
          <PasswordInput variant="auth" id="password" name="password" autoComplete="new-password" aria-describedby="password-hint" required />
        </div>
        <p id="password-hint" className="text-[12px] leading-relaxed text-muted sm:text-[13px]">
          8 caractères minimum, pas uniquement des chiffres.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password_confirm" className={LABEL}>
          Confirmez le mot de passe
        </Label>
        <div className="mt-2.5">
          <PasswordInput variant="auth" id="password_confirm" name="password_confirm" autoComplete="new-password" required />
        </div>
      </div>
      <Button type="submit" size="lg" className="h-[52px] w-full rounded-xl text-[15px] font-medium sm:text-[16px]" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer le nouveau mot de passe"}
      </Button>
    </form>
  );
}
