"use client";

import { useState } from "react";

import {
  ChosenPerson,
  type FoundPerson,
  PersonSearch,
} from "@/components/person-search";

import { cn } from "@/lib/utils";

type Role = { key: string; label: string; hint: string };

/**
 * Rôle, personne et employeur d'une affectation. L'e-mail est demandé pour l'agronome et,
 * dans une ONG, pour le gérant (lot 28B : invitation et connexion par e-mail) ; l'employeur
 * ne concerne que l'agent et l'agronome.
 */
export function AssignFields({
  roles,
  initialRole,
  managerByEmail = false,
}: {
  roles: readonly Role[];
  initialRole: string;
  managerByEmail?: boolean;
}) {
  const [role, setRole] = useState(initialRole);
  return (
    <>
      <fieldset>
        <legend className="text-[15px] font-bold">Affecter une personne</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {roles.map((r) => (
            <label
              key={r.key}
              className="cursor-pointer rounded-2xl border border-line-strong p-3 has-checked:border-forest has-checked:bg-brand-50"
            >
              <span className="flex items-center gap-2 font-semibold">
                <input
                  type="radio"
                  name="role"
                  value={r.key}
                  required
                  checked={role === r.key}
                  onChange={() => setRole(r.key)}
                  className="size-4 accent-forest"
                />
                {r.label}
              </span>
              <span className="mt-1 block text-[12.5px] text-muted">
                {r.hint}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <PersonPicker
        withEmail={
          role === "agronomist" || (role === "manager" && managerByEmail)
        }
      />
      {role !== "manager" ? (
        <label className="block max-w-xs">
          <span className="text-[13px] font-semibold">Employeur</span>
          <select
            name="employer"
            defaultValue="pest_ai"
            className="mt-1 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none"
          >
            <option value="pest_ai">PEST AI</option>
            <option value="cooperative">L’organisation</option>
          </select>
        </label>
      ) : null}
    </>
  );
}

export function PersonPicker({ withEmail }: { withEmail: boolean }) {
  const [chosen, setChosen] = useState<FoundPerson | null>(null);
  const [creating, setCreating] = useState(false);

  if (chosen) {
    return (
      <>
        <ChosenPerson person={chosen} onChange={() => setChosen(null)} />
        <input type="hidden" name="phone_number" value={chosen.phone_number} />
        <input type="hidden" name="first_name" value={chosen.first_name} />
        <input type="hidden" name="last_name" value={chosen.last_name} />
        {withEmail ? (
          <input type="hidden" name="email" value={chosen.email} />
        ) : null}
      </>
    );
  }

  if (creating) {
    return (
      <div className="grid gap-3 rounded-[20px] border border-line p-4 sm:grid-cols-2">
        <Field label="Prénom" name="first_name" required />
        <Field label="Nom" name="last_name" required />
        <Field
          label="Téléphone"
          name="phone_number"
          type="tel"
          required
          placeholder="77 412 08 19"
        />
        {withEmail ? (
          <Field
            label="E-mail (invitation et connexion)"
            name="email"
            type="email"
            required
          />
        ) : null}
        <button
          type="button"
          onClick={() => setCreating(false)}
          className="justify-self-start text-[13px] font-bold text-brand-700 hover:underline sm:col-span-2"
        >
          Chercher plutôt une personne inscrite
        </button>
      </div>
    );
  }

  return <PersonSearch onPick={setChosen} onCreate={() => setCreating(true)} />;
}

function Field({
  label,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="text-[13px] font-semibold">{label}</span>
      <input
        {...props}
        className="mt-1 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none"
      />
    </label>
  );
}
