"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import { retireOffer } from "./actions";

/** Retirer une offre : plus proposée aux nouveaux contrats, les contrats signés restent. */
export function RetireButton({ id }: { id: string }) {
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  return sure ? (
    <Button
      size="sm"
      variant="danger"
      disabled={pending}
      onClick={() => start(async () => void (await retireOffer(id)))}
    >
      Confirmer le retrait
    </Button>
  ) : (
    <Button size="sm" variant="ghost" onClick={() => setSure(true)}>
      Retirer
    </Button>
  );
}
