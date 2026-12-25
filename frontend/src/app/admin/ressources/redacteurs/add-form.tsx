"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import { addEditor, type EditorState } from "./actions";

export function AddEditorForm() {
  const [state, action, pending] = useActionState<EditorState, FormData>(addEditor, {
    status: "idle",
  });
  return (
    <form action={action} className="space-y-3">
      <label className="block">
        <span className="text-[12px] font-semibold text-muted">Téléphone du compte</span>
        <input
          name="phone_number"
          type="tel"
          required
          placeholder="+221 77 000 00 00"
          className="mt-1 h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none"
        />
      </label>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Ajout…" : "Ajouter le rédacteur"}
      </Button>
      {state.status === "error" ? <Alert tone="danger">{state.message}</Alert> : null}
      {state.status === "done" ? (
        <p role="status" className="text-[13px] font-semibold text-success">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
