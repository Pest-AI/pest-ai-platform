"use client";

import { KeyRound, LoaderCircle } from "lucide-react";
import { useState, useTransition } from "react";

import { ActivationCodePanel } from "@/app/equipe/activation-code";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

import { type AccountResult, openProducerAccount } from "./account-actions";

/** Ouvre le compte du producteur (app PEST AI : conseils, voix en wolof, aide) et donne le code. */
export function OpenAccountButton({
  producerId,
  firstName,
  organization,
  hasAccount,
}: {
  producerId: string;
  firstName: string;
  organization: string;
  hasAccount: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<AccountResult | null>(null);
  const [pending, start] = useTransition();
  const origin = "https://terrain.pestai.africa";

  const run = () =>
    start(async () => {
      setResult(await openProducerAccount(producerId));
    });

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setResult(null);
          setOpen(true);
        }}
      >
        <KeyRound aria-hidden />
        {hasAccount ? "Code d'activation" : "Ouvrir son compte"}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={
          hasAccount
            ? "Code d'activation du producteur"
            : "Ouvrir le compte du producteur"
        }
        description="Le producteur active son compte dans l'app PEST AI avec son numéro et ce code : conseils du jour, lecture en wolof, diagnostic et contact de son agent."
      >
        <div className="space-y-4 px-6 py-5">
          {!result ? (
            <p className="text-[14px] text-muted">
              Le compte est créé sur le numéro principal de la fiche. Un nouveau
              code annule le précédent.
            </p>
          ) : result.status === "error" ? (
            <Alert tone="danger">{result.message}</Alert>
          ) : (
            <>
              {result.code ? (
                <ActivationCodePanel
                  code={result.code}
                  firstName={firstName}
                  phone={result.phone}
                  organization={organization}
                  message={
                    `Bonjour ${firstName}, ${organization} vous ouvre l'app PEST AI : conseils pour vos cultures, ` +
                    `lecture en wolof et contact de votre agent. Ouvrez ${origin}/activer, saisissez votre numéro ` +
                    `et le code ${result.code} (valable 7 jours).`
                  }
                />
              ) : (
                <Alert tone="info">
                  Ce compte est déjà activé : le producteur se connecte avec son
                  numéro et son mot de passe.
                </Alert>
              )}
              {result.granted.length ? (
                <p className="text-[13.5px]">
                  Parcelles ouvertes dans son app : {result.granted.join(", ")}.
                </p>
              ) : null}
              {result.pending.length ? (
                <Alert tone="warning">
                  À ouvrir par l&apos;administrateur ou le gérant (fiche
                  parcelle → accès du producteur) : {result.pending.join(", ")}.
                  Ses conseils du jour fonctionnent déjà pour les cycles dont il
                  est l&apos;exploitant.
                </Alert>
              ) : null}
            </>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Fermer
          </Button>
          {!result || result.status === "error" ? (
            <Button onClick={run} disabled={pending}>
              {pending ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : null}
              {hasAccount ? "Générer un code" : "Ouvrir le compte"}
            </Button>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
