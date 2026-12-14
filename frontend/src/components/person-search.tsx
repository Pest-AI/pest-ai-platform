"use client";

import { Loader2, Search, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";

import { formatPhone } from "@/lib/phone";

/**
 * Recherche d'une personne déjà inscrite (nom, téléphone ou e-mail) pour l'affecter sans la
 * ressaisir (lots 24B et 24C). La route du Web OS relaie `GET /platform/people/` ; l'API revérifie
 * le rôle plateforme.
 */

export type FoundPerson = {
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

const SEARCH_URL = "/admin/organisations/ouvrir/personnes";

const ROLE_LABELS: Record<string, string> = {
  organization_admin: "administrateur",
  cooperative_manager: "gérant",
  agronomist: "agronome",
  field_agent: "agent terrain",
};

export function personSummary(p: FoundPerson) {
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

export function personInitials(p: { first_name: string; last_name: string }) {
  return `${p.first_name.charAt(0)}${p.last_name.charAt(0)}`.toUpperCase();
}

export function PersonSearch({
  onPick,
  onCreate,
  autoFocus = false,
}: {
  onPick: (person: FoundPerson) => void;
  onCreate: () => void;
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{
    q: string;
    people: FoundPerson[];
  } | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`${SEARCH_URL}?q=${encodeURIComponent(term)}`, {
        signal: controller.signal,
      })
        .then((r) => (r.ok ? (r.json() as Promise<FoundPerson[]>) : []))
        .then((people) => setResults({ q: term, people }))
        .catch(() => undefined);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  const term = q.trim();
  const loading = term.length >= 2 && results?.q !== term;
  const people = term.length >= 2 && results?.q === term ? results.people : [];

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
          autoFocus={autoFocus}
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
                onClick={() => onPick(p)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-[13px] font-bold text-forest">
                  {personInitials(p)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {p.first_name} {p.last_name}
                  </span>
                  <span className="block truncate text-[12.5px] text-muted">
                    {personSummary(p)}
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
              onClick={onCreate}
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

/** La personne choisie, avec « Changer ». */
export function ChosenPerson({
  person,
  onChange,
}: {
  person: FoundPerson;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-[20px] border border-brand-300 bg-brand-50 px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-[13px] font-bold text-forest">
        {personInitials(person)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          {person.first_name} {person.last_name}
        </span>
        <span className="block truncate text-[12.5px] text-muted">
          {personSummary(person)}
        </span>
      </span>
      <button
        type="button"
        onClick={onChange}
        className="text-[13px] font-bold text-brand-700 hover:underline"
      >
        Changer
      </button>
    </div>
  );
}
