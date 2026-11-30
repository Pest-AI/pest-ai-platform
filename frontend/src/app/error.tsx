"use client";

/**
 * Erreur d'une page du Web OS. Cas le plus fréquent : l'API démarre ou ne répond pas.
 * La session n'est pas touchée ; la page réessaie seule toutes les 8 secondes.
 */
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

export default function PageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  // Erreur d'un composant serveur : il faut redemander la page au serveur, puis réafficher.
  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
    startTransition(() => {
      router.refresh();
      reset();
    });
  }, [router, reset]);
  useEffect(() => {
    const timer = window.setTimeout(retry, 8000);
    return () => window.clearTimeout(timer);
  }, [attempt, retry]);

  return (
    <div className="mx-auto mt-16 max-w-md rounded-3xl bg-canvas p-8 text-center shadow-card" role="alert">
      <span className="mx-auto mb-5 block size-3.5 animate-pulse rounded-full bg-gold" aria-hidden />
      <h1 className="text-[22px] leading-7">Connexion au serveur…</h1>
      <p className="mt-2 text-[14.5px] leading-6 text-muted">
        Le serveur démarre ou ne répond pas pour l&apos;instant. Vous restez connecté : la page réessaie toute seule.
      </p>
      <Button
        variant="secondary"
        className="mt-6"
        onClick={retry}
      >
        <RefreshCw aria-hidden />
        Réessayer maintenant
      </Button>
    </div>
  );
}
