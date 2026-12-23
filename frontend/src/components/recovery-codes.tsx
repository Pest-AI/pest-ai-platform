import { Download } from "lucide-react";

/** Codes de secours de la double authentification : liste, et fichier texte à garder. */
export function RecoveryCodes({ codes }: { codes: string[] }) {
  const text = [
    "PEST AI · codes de secours de la double authentification",
    "Chaque code ne sert qu'une fois. Gardez ce fichier en lieu sûr, hors de votre téléphone.",
    "",
    ...codes,
    "",
  ].join("\n");
  return (
    <div>
      <ul className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-4 font-mono text-[15px] tracking-wide text-ink sm:text-[16px]">
        {codes.map((c) => (
          <li key={c} className="select-all">
            {c}
          </li>
        ))}
      </ul>
      <a
        href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
        download="pest-ai-codes-de-secours.txt"
        className="mt-3 inline-flex items-center gap-2 text-[14px] font-semibold text-brand-700 hover:underline"
      >
        <Download className="size-4" aria-hidden />
        Télécharger les codes (.txt)
      </a>
    </div>
  );
}
