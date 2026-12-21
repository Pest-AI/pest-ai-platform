"use client";

import { MailCheck } from "lucide-react";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { type ForgotState, requestReset } from "./actions";

const LABEL = "leading-[24px] font-medium text-ink text-[16px] sm:text-[18px] sm:leading-[24px]";

/** Lot 28C : lien de réinitialisation par e-mail (agronomes, ONG). */
export function ForgotForm({ email = "" }: { email?: string }) {
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestReset, { status: "idle", email });
  if (state.status === "sent")
    return (
      <div className="mt-7 space-y-4" role="status">
        <div className="flex gap-3.5 rounded-xl bg-brand-50 px-4 py-4">
          <MailCheck className="mt-0.5 size-6 shrink-0 text-brand-700" aria-hidden />
          <div className="space-y-1.5 text-[14px] leading-5 sm:text-[15px]">
            <p className="font-semibold text-ink">Regardez votre boîte e-mail</p>
            <p className="text-muted">
              Si un compte PEST AI OS correspond à <span className="font-semibold text-ink">{state.email}</span>, un e-mail vient de partir avec un lien
              pour choisir un nouveau mot de passe. Le lien est valable 1 heure.
            </p>
            <p className="text-muted">Rien reçu après quelques minutes ? Regardez dans vos spams, puis refaites la demande.</p>
          </div>
        </div>
      </div>
    );
  return (
    <form action={action} className="mt-7 space-y-5">
      {state.status === "error" && state.message ? <Alert className="text-[14px] leading-snug sm:text-[15px]">{state.message}</Alert> : null}
      <div className="space-y-1.5">
        <Label htmlFor="email" className={LABEL}>
          E-mail de connexion
        </Label>
        <div className="mt-2.5">
          <Input variant="auth" id="email" name="email" type="email" defaultValue={state.email} placeholder="exemple@email.com" autoComplete="username" required />
        </div>
      </div>
      <Button type="submit" size="lg" className="h-[52px] w-full rounded-xl text-[15px] font-medium sm:text-[16px]" disabled={pending}>
        {pending ? "Envoi…" : "Recevoir un lien par e-mail"}
      </Button>
    </form>
  );
}
