"use client";

import { Loader2, Search, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";

import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

/**
 * Choisir une personne déjà inscrite (recherche par nom, téléphone ou e-mail, liste déroulante)
 * ou en créer une nouvelle, puis l'affecter (lot 24B, maquette « Assistant, étape Équipe »).
 * Le formulaire parent reçoit les champs téléphone, prénom, nom (et e-mail pour l'agronome).
 */

type Person = {
  id: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  email: string;
  account_activated: boolean;
  assignments: {
    organization: { name: string; short_name: string };
    roles: string[];
    status: string;
  }[];
};

const ROLE_LABELS: Record<string, string> = {
  organization_admin: "administrateur",
  cooperative_manager: "gérant",
  agronomist: "agronome",
  field_agent: "agent terrain",
};

function summary(p: Person) {
  const where = p.assignments
    .slice(0, 2)
    .map(
      (a) =>
        `${a.roles.map((r) => ROLE_LABELS[r] ?? r).join(", ") || "membre"}, ${a.organization.short_name || a.organization.name}`,
    )
    .join(" ; ");
  return [formatPhone(p.phone_number), p.email, where]
    .filter(Boolean)
    .join(" · ");
}

type Role = { key: string; label: string; hint: string };

/**
 * Rôle, personne et employeur d'une affectation. L'e-mail n'est demandé que pour l'agronome
 * (il s'en sert pour se connecter) ; l'employeur ne concerne que l'agent et l'agronome.
 */
export function AssignFields({
  roles,
  initialRole,
}: {
  roles: readonly Role[];
  initialRole: string;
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
      <PersonPicker withEmail={role === "agronomist"} />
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
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{
    q: string;
    people: Person[];
  } | null>(null);
  const [chosen, setChosen] = useState<Person | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || chosen) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(
        `/admin/organisations/ouvrir/personnes?q=${encodeURIComponent(term)}`,
        { signal: controller.signal },
      )
        .then((r) => (r.ok ? (r.json() as Promise<Person[]>) : []))
        .then((people) => setResults({ q: term, people }))
        .catch(() => undefined);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, chosen]);

  const term = q.trim();
  const loading = term.length >= 2 && !chosen && results?.q !== term;
  const people = term.length >= 2 && results?.q === term ? results.people : [];

  if (chosen) {
    return (
      <div className="flex items-center gap-3 rounded-[20px] border border-brand-300 bg-brand-50 px-4 py-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-[13px] font-bold text-forest">
          {`${chosen.first_name.charAt(0)}${chosen.last_name.charAt(0)}`.toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">
            {chosen.first_name} {chosen.last_name}
          </span>
          <span className="block truncate text-[12.5px] text-muted">
            {summary(chosen)}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setChosen(null)}
          className="text-[13px] font-bold text-brand-700 hover:underline"
        >
          Changer
        </button>
        <input type="hidden" name="phone_number" value={chosen.phone_number} />
        <input type="hidden" name="first_name" value={chosen.first_name} />
        <input type="hidden" name="last_name" value={chosen.last_name} />
        {withEmail ? (
          <input type="hidden" name="email" value={chosen.email} />
        ) : null}
      </div>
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
            label="E-mail (connexion de l'agronome)"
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

  return (
    <div className="space-y-2">
      <label className="relative block">
        <span className="sr-only">Rechercher une personne</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-brand-700"
          aria-hidden
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nom, téléphone ou e-mail"
          autoComplete="off"
          className="h-12 w-full rounded-[20px] border-2 border-line-strong bg-canvas pr-10 pl-11 text-[14px] focus:border-brand-600 focus:outline-none"
        />
        {loading ? (
          <Loader2
            className="absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin text-muted"
            aria-hidden
          />
        ) : null}
      </label>
      {term.length >= 2 && !loading ? (
        <ul
          className="overflow-hidden rounded-[20px] bg-canvas shadow-pop"
          role="listbox"
          aria-label="Personnes trouvées"
        >
          {people.map((p) => (
            <li key={p.id} role="option" aria-selected="false">
              <button
                type="button"
                onClick={() => setChosen(p)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-[13px] font-bold text-forest">
                  {`${p.first_name.charAt(0)}${p.last_name.charAt(0)}`.toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {p.first_name} {p.last_name}
                  </span>
                  <span className="block truncate text-[12.5px] text-muted">
                    {summary(p)}
                  </span>
                </span>
                <span className="rounded-full bg-forest px-3 py-1.5 text-[12px] font-bold text-white">
                  Choisir
                </span>
              </button>
            </li>
          ))}
          {people.length === 0 ? (
            <li className="px-4 py-3 text-[13px] text-muted">
              Personne ne correspond.
            </li>
          ) : null}
          <li className="border-t border-line">
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex w-full items-center gap-2 px-4 py-3 text-[14px] font-bold text-brand-700 hover:bg-surface"
            >
              <UserPlus className="size-4" aria-hidden />
              Créer une nouvelle personne
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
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
