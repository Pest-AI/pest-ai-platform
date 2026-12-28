import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Paperclip, Pencil, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AGRO_ZONES,
  CROPS,
  DOCUMENT_TYPES,
  FILE_GROUPS,
  LEGAL_FORMS,
  REGIONS,
  PRODUCT_CATEGORIES,
  REFERENCE_COUNTS,
  SUPPLIER_TYPES,
  fileError,
  step1Schema,
  step2Schema,
  step3Schema,
  step4Schema,
  type FileGroupKey,
} from "@/lib/suppliers";
import { submitSupplierApplication } from "@/lib/submissions";
import { useDict, useI18n } from "@/i18n";

const STEP_LABELS = ["Entreprise", "Activités", "Produits", "Récapitulatif"];

type Values = {
  companyName: string;
  legalForm: string;
  agroZone: string;
  region: string;
  representativeName: string;
  representativeRole: string;
  email: string;
  phone: string;
  website: string;
  supplierType: string;
  productCategories: string[];
  brands: string;
  targetCrops: string[];
  coverageZones: string[];
  activityDescription: string;
  referenceCount: string;
  productsDescription: string;
  availableDocuments: string[];
  accuracyDeclared: boolean;
  privacyAccepted: boolean;
};

const INITIAL: Values = {
  companyName: "",
  legalForm: "",
  agroZone: "",
  region: "",
  representativeName: "",
  representativeRole: "",
  email: "",
  phone: "",
  website: "",
  supplierType: "",
  productCategories: [],
  brands: "",
  targetCrops: [],
  coverageZones: [],
  activityDescription: "",
  referenceCount: "",
  productsDescription: "",
  availableDocuments: [],
  accuracyDeclared: false,
  privacyAccepted: false,
};

const fieldClass =
  "block w-full rounded-2xl border border-border bg-paper px-4 py-3.5 text-base text-ink outline-none transition-colors placeholder:text-ink-soft/60 focus:border-leaf focus:ring-2 focus:ring-leaf/25 aria-[invalid=true]:border-destructive";

const SCHEMAS = [step1Schema, step2Schema, step3Schema, step4Schema] as const;

const SUPPLIER_EN: Record<string, string> = {
  Entreprise: "Company",
  Activités: "Activities",
  Produits: "Products",
  Récapitulatif: "Summary",
  "Le catalogue doit être un PDF.": "The catalogue must be a PDF.",
  "Envoi impossible pour le moment.": "Unable to send right now.",
  "Votre dossier a bien été reçu.": "Your application has been received.",
  "Retour à l'accueil": "Back to home",
  "Étapes de la candidature": "Application steps",
  "Informations sur l'entreprise": "Company information",
  "Activités et distribution": "Activities and distribution",
  "Produits et documents": "Products and documents",
  "Récapitulatif et soumission": "Summary and submission",
  "Nom de l'entreprise": "Company name",
  "Type de société": "Legal form",
  "Zone agroécologique": "Agro-ecological zone",
  "Région d'implantation": "Region",
  "Nom et prénom du représentant": "Representative's full name",
  "Fonction du représentant": "Representative's position",
  "Adresse e-mail professionnelle": "Business email address",
  "Téléphone / WhatsApp": "Phone / WhatsApp",
  "Site web": "Website",
  "Type de fournisseur": "Supplier type",
  "Catégories de produits": "Product categories",
  "Marques distribuées": "Brands distributed",
  "Principales cultures ciblées": "Main target crops",
  "Zones agroécologiques couvertes": "Agro-ecological zones covered",
  "Présentation de votre activité": "Description of your business",
  "Nombre approximatif de références": "Approximate number of products",
  "Description de vos principaux produits": "Description of your main products",
  "Documents disponibles": "Documents available",
  Sélectionnez: "Select",
  Facultatif: "Optional",
  "· Facultatif": "· Optional",
  Ajouter: "Add",
  Retirer: "Remove",
  Région: "Region",
  Représentant: "Representative",
  "E-mail": "Email",
  Téléphone: "Phone",
  Type: "Type",
  Catégories: "Categories",
  Marques: "Brands",
  Cultures: "Crops",
  "Zones couvertes": "Zones covered",
  Activité: "Business",
  Références: "Products listed",
  "Fichiers joints": "Attached files",
  Aucun: "None",
  Modifier: "Edit",
  Précédent: "Back",
  Continuer: "Continue",
  "Envoi en cours…": "Sending…",
  "Soumettre ma candidature": "Submit my application",
  "Je certifie l'exactitude des informations transmises.":
    "I certify that the information provided is accurate.",
  "J'accepte que PEST AI traite ces informations et documents de manière confidentielle, dans le seul but d'examiner ma candidature.":
    "I agree that PEST AI may process this information and these documents confidentially, solely to review my application.",
  Fabricant: "Manufacturer",
  Importateur: "Importer",
  "Distributeur grossiste": "Wholesale distributor",
  "Distributeur détaillant": "Retail distributor",
  Autre: "Other",
  "Engrais et amendements": "Fertilisers and soil amendments",
  Semences: "Seeds",
  "Produits phytosanitaires": "Crop protection products",
  "Biocontrôle et protection des cultures": "Biocontrol and crop protection",
  "Autres intrants et solutions agricoles": "Other inputs and agricultural solutions",
  "Entreprise individuelle": "Sole proprietorship",
  Coopérative: "Cooperative",
  "Vallée du fleuve Sénégal": "Senegal River Valley",
  "Bassin arachidier": "Groundnut Basin",
  "Zone sylvopastorale": "Sylvopastoral Zone",
  "Sénégal oriental": "Eastern Senegal",
  Riz: "Rice",
  Oignon: "Onion",
  Arachide: "Groundnut",
  Maïs: "Maize",
  Mil: "Millet",
  Sorgho: "Sorghum",
  Tomate: "Tomato",
  "Pomme de terre": "Potato",
  Niébé: "Cowpea",
  Coton: "Cotton",
  "Horticulture (autres légumes)": "Horticulture (other vegetables)",
  "Arboriculture (mangue, agrumes…)": "Fruit trees (mango, citrus…)",
  "1 à 10": "1 to 10",
  "11 à 50": "11 to 50",
  "51 à 200": "51 to 200",
  "Plus de 200": "More than 200",
  "Catalogue produits": "Product catalogue",
  "Fiches techniques": "Technical data sheets",
  "Fiches de données de sécurité": "Safety data sheets",
  "Justificatifs d'homologation / autorisation": "Proof of registration / authorisation",
  "Registre de commerce (RCCM / NINEA)": "Trade register (RCCM / NINEA)",
  "Catalogue (PDF)": "Catalogue (PDF)",
  "PDF, 10 Mo maximum.": "PDF, 10 MB maximum.",
  "PDF, JPG ou PNG · 3 fichiers maximum · 10 Mo par fichier.":
    "PDF, JPG or PNG · 3 files maximum · 10 MB per file.",
  "Documents réglementaires et justificatifs d'homologation":
    "Regulatory documents and proof of registration",
  "3000 caractères maximum.": "3,000 characters maximum.",
  "Cette adresse e-mail ne semble pas valide.": "This email address does not look valid.",
  "Choisissez au moins une catégorie.": "Choose at least one category.",
  "Choisissez au moins une culture.": "Choose at least one crop.",
  "Choisissez au moins une zone couverte.": "Choose at least one zone covered.",
  "Choisissez le type de fournisseur.": "Choose the supplier type.",
  "Choisissez le type de société.": "Choose the legal form.",
  "Choisissez un nombre approximatif.": "Choose an approximate number.",
  "Choisissez votre région.": "Choose your region.",
  "Choisissez votre zone agroécologique.": "Choose your agro-ecological zone.",
  "Décrivez vos produits (30 caractères minimum).":
    "Describe your products (30 characters minimum).",
  "Fichier trop lourd (10 Mo maximum).": "File too large (10 MB maximum).",
  "Format non accepté (PDF, JPG ou PNG uniquement).": "Format not accepted (PDF, JPG or PNG only).",
  "Indiquez la fonction du représentant.": "Enter the representative's position.",
  "Indiquez le nom de l'entreprise.": "Enter the company name.",
  "Indiquez le nom et prénom du représentant.": "Enter the representative's full name.",
  "Indiquez les marques distribuées.": "Enter the brands you distribute.",
  "Indiquez un numéro valide, par ex. +221 77 000 00 00.":
    "Enter a valid number, e.g. +221 77 000 00 00.",
  "Indiquez une adresse complète, par ex. https://exemple.sn":
    "Enter a full address, e.g. https://example.sn",
  "Présentez votre activité en quelques phrases (30 caractères minimum).":
    "Describe your business in a few sentences (30 characters minimum).",
  "Vous devez accepter la politique de confidentialité.": "You must accept the privacy policy.",
  "Vous devez certifier l'exactitude des informations.":
    "You must certify that the information is accurate.",
};

export function SupplierForm() {
  const L = useDict(SUPPLIER_EN);
  const { locale, lp } = useI18n();
  const [step, setStep] = useState(0);
  const [v, setV] = useState<Values>(INITIAL);
  const [files, setFiles] = useState<Record<FileGroupKey, File[]>>({
    catalogue: [],
    fiches: [],
    reglementaire: [],
  });
  const [fileMsg, setFileMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [serverError, setServerError] = useState("");

  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((p) => ({ ...p, [k]: val }));
  const toggle = (
    k: "productCategories" | "availableDocuments" | "targetCrops" | "coverageZones",
    item: string,
  ) =>
    setV((p) => ({
      ...p,
      [k]: p[k].includes(item) ? p[k].filter((x) => x !== item) : [...p[k], item],
    }));

  function validate(i: number) {
    const r = SCHEMAS[i]!.safeParse(v);
    if (r.success) {
      setErrors({});
      return true;
    }
    const next: Record<string, string> = {};
    for (const issue of r.error.issues) {
      const k = String(issue.path[0]);
      if (!next[k]) next[k] = issue.message;
    }
    setErrors(next);
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(),
    );
    return false;
  }

  function go(i: number) {
    setStep(i);
    document.getElementById("candidature")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function next() {
    if (validate(step)) go(step + 1);
  }

  function addFiles(key: FileGroupKey, max: number, list: FileList | null) {
    if (!list) return;
    setFileMsg(null);
    const incoming = Array.from(list);
    for (const f of incoming) {
      const err =
        fileError(f) ??
        (key === "catalogue" && f.type !== "application/pdf"
          ? L("Le catalogue doit être un PDF.")
          : null);
      if (err) {
        setFileMsg(`${f.name} : ${L(err)}`);
        return;
      }
    }
    setFiles((p) => {
      const merged = [...p[key], ...incoming];
      if (merged.length > max)
        setFileMsg(
          locale === "en"
            ? `${max} file${max > 1 ? "s" : ""} maximum for this section.`
            : `${max} fichier${max > 1 ? "s" : ""} maximum pour cette rubrique.`,
        );
      return { ...p, [key]: merged.slice(0, max) };
    });
  }

  async function submit() {
    if (!validate(0) || !validate(1) || !validate(2)) return;
    if (!validate(3)) return;
    setStatus("sending");
    setServerError("");
    const fd = new FormData();
    fd.append("payload", JSON.stringify(v));
    for (const g of FILE_GROUPS) for (const f of files[g.key]) fd.append(g.key, f);
    try {
      await submitSupplierApplication({ data: fd });
      setStatus("sent");
      document
        .getElementById("candidature")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      setServerError(L(e instanceof Error ? e.message : "Envoi impossible pour le moment."));
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="flex flex-col items-center px-4 py-14 text-center">
        <CheckCircle2 className="h-14 w-14 text-leaf" />
        <h2 className="mt-6 text-3xl text-forest md:text-4xl">
          {L("Votre dossier a bien été reçu.")}
        </h2>
        <p className="mt-4 max-w-lg leading-relaxed text-ink-soft">
          {locale === "en"
            ? `Thank you for your application. It will be reviewed by the PEST AI team, who will get back to you at ${v.email}. Submitting an application does not mean it has been accepted.`
            : `Merci pour votre candidature. Elle sera examinée par l'équipe PEST AI, qui reviendra vers vous à l'adresse ${v.email}. Le dépôt d'une candidature ne vaut pas acceptation.`}
        </p>
        <Link
          to={lp("/")}
          className="mt-8 font-semibold text-leaf underline-offset-4 hover:underline"
        >
          {L("Retour à l'accueil")}
        </Link>
      </div>
    );
  }

  const err = (k: string) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `sf-${k}-error` : undefined,
  });
  const pick = (
    k: "legalForm" | "agroZone" | "region",
    label: string,
    items: readonly string[],
  ) => (
    <Field id={k} label={label} error={errors[k]}>
      <select
        id={`sf-${k}`}
        value={v[k]}
        onChange={(e) => set(k, e.target.value)}
        className={fieldClass}
        {...err(k)}
      >
        <option value="">{L("Sélectionnez")}</option>
        {items.map((t) => (
          <option key={t} value={t}>
            {L(t)}
          </option>
        ))}
      </select>
    </Field>
  );
  const text = (
    k: keyof Values,
    label: string,
    opts: {
      type?: string;
      optional?: boolean;
      area?: boolean;
      placeholder?: string;
      auto?: string;
    } = {},
  ) => (
    <Field id={k} label={label} optional={opts.optional} error={errors[k]}>
      {opts.area ? (
        <textarea
          id={`sf-${k}`}
          rows={4}
          value={v[k] as string}
          placeholder={opts.placeholder}
          onChange={(e) => set(k, e.target.value as never)}
          className={cn(fieldClass, "resize-y")}
          {...err(k)}
        />
      ) : (
        <input
          id={`sf-${k}`}
          type={opts.type ?? "text"}
          autoComplete={opts.auto}
          value={v[k] as string}
          placeholder={opts.placeholder}
          onChange={(e) => set(k, e.target.value as never)}
          className={fieldClass}
          {...err(k)}
        />
      )}
    </Field>
  );

  return (
    <div>
      {/* Progress */}
      <ol
        className="relative grid grid-cols-4 rounded-[1.5rem] bg-mist p-2"
        aria-label={L("Étapes de la candidature")}
      >
        {STEP_LABELS.map((l, i) => (
          <li
            key={l}
            aria-current={i === step ? "step" : undefined}
            className={cn(
              "flex min-w-0 flex-col items-center gap-2 rounded-2xl px-1 py-3 text-center transition-colors duration-500 sm:flex-row sm:px-3 sm:text-left",
              i === step && "bg-paper shadow-[0_12px_30px_-20px_var(--forest-deep)]",
            )}
          >
            <span
              className={cn(
                "grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors duration-500",
                i < step
                  ? "bg-leaf text-on-dark"
                  : i === step
                    ? "bg-forest text-on-dark"
                    : "bg-paper text-ink-soft",
              )}
            >
              {i < step ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
            </span>
            <span
              className={cn(
                "hidden min-w-0 truncate text-sm font-semibold sm:block",
                i === step ? "text-forest" : "text-ink-soft",
              )}
            >
              {L(l)}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 h-1 overflow-hidden rounded-full bg-border">
        <span
          className="block h-full rounded-full bg-linear-to-r from-leaf to-sun transition-all duration-700"
          style={{ width: `${((step + 1) / 4) * 100}%` }}
        />
      </div>
      <p className="mt-6 text-sm text-ink-soft">
        {locale === "en" ? `Step ${step + 1} of 4` : `Étape ${step + 1} sur 4`}
      </p>
      <h2 className="mt-1 text-2xl text-forest md:text-3xl">
        {L(
          [
            "Informations sur l'entreprise",
            "Activités et distribution",
            "Produits et documents",
            "Récapitulatif et soumission",
          ][step],
        )}
      </h2>

      <div className="mt-8 grid gap-5">
        {step === 0 && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              {text("companyName", L("Nom de l'entreprise"), { auto: "organization" })}
              {pick("legalForm", L("Type de société"), LEGAL_FORMS)}
              {pick("agroZone", L("Zone agroécologique"), AGRO_ZONES)}
              {pick("region", L("Région d'implantation"), REGIONS)}
              {text("representativeName", L("Nom et prénom du représentant"), { auto: "name" })}
              {text("representativeRole", L("Fonction du représentant"), {
                auto: "organization-title",
              })}
              {text("email", L("Adresse e-mail professionnelle"), { type: "email", auto: "email" })}
              {text("phone", L("Téléphone / WhatsApp"), {
                type: "tel",
                auto: "tel",
                placeholder: "+221 77 000 00 00",
              })}
            </div>
            {text("website", L("Site web"), {
              type: "url",
              optional: true,
              placeholder: "https://",
            })}
          </>
        )}

        {step === 1 && (
          <>
            <Field
              id="supplierType"
              label={L("Type de fournisseur")}
              error={errors["supplierType"]}
            >
              <select
                id="sf-supplierType"
                value={v.supplierType}
                onChange={(e) => set("supplierType", e.target.value)}
                className={fieldClass}
                {...err("supplierType")}
              >
                <option value="">{L("Sélectionnez")}</option>
                {SUPPLIER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {L(t)}
                  </option>
                ))}
              </select>
            </Field>
            <Choices
              id="productCategories"
              label={L("Catégories de produits")}
              items={PRODUCT_CATEGORIES}
              selected={v.productCategories}
              onToggle={(i) => toggle("productCategories", i)}
              error={errors["productCategories"]}
            />
            {text("brands", L("Marques distribuées"), { area: true })}
            <Choices
              id="targetCrops"
              label={L("Principales cultures ciblées")}
              items={CROPS}
              selected={v.targetCrops}
              onToggle={(i) => toggle("targetCrops", i)}
              error={errors["targetCrops"]}
            />
            <Choices
              id="coverageZones"
              label={L("Zones agroécologiques couvertes")}
              items={AGRO_ZONES}
              selected={v.coverageZones}
              onToggle={(i) => toggle("coverageZones", i)}
              error={errors["coverageZones"]}
            />
            {text("activityDescription", L("Présentation de votre activité"), { area: true })}
          </>
        )}

        {step === 2 && (
          <>
            <Field
              id="referenceCount"
              label={L("Nombre approximatif de références")}
              error={errors["referenceCount"]}
            >
              <select
                id="sf-referenceCount"
                value={v.referenceCount}
                onChange={(e) => set("referenceCount", e.target.value)}
                className={fieldClass}
                {...err("referenceCount")}
              >
                <option value="">{L("Sélectionnez")}</option>
                {REFERENCE_COUNTS.map((t) => (
                  <option key={t} value={t}>
                    {L(t)}
                  </option>
                ))}
              </select>
            </Field>
            {text("productsDescription", L("Description de vos principaux produits"), {
              area: true,
            })}
            <Choices
              id="availableDocuments"
              label={L("Documents disponibles")}
              optional
              items={DOCUMENT_TYPES}
              selected={v.availableDocuments}
              onToggle={(i) => toggle("availableDocuments", i)}
            />
            <div className="grid gap-4">
              {FILE_GROUPS.map((g) => (
                <div
                  key={g.key}
                  className="rounded-2xl border border-dashed border-border p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-forest">
                        {L(g.label)}{" "}
                        <span className="text-xs font-normal text-ink-soft">
                          {L("· Facultatif")}
                        </span>
                      </p>
                      <p className="text-sm text-ink-soft">{L(g.hint)}</p>
                    </div>
                    <label
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-2 rounded-full bg-mist px-4 py-2 text-sm font-semibold text-forest hover:bg-leaf/15",
                        files[g.key].length >= g.max && "pointer-events-none opacity-50",
                      )}
                    >
                      <Paperclip className="h-4 w-4" /> {L("Ajouter")}
                      <input
                        type="file"
                        className="sr-only"
                        accept={g.accept}
                        multiple={g.max > 1}
                        onChange={(e) => {
                          addFiles(g.key, g.max, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  {files[g.key].length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {files[g.key].map((f, i) => (
                        <li
                          key={f.name + i}
                          className="flex items-center justify-between gap-3 rounded-xl bg-mist px-3 py-2 text-sm"
                        >
                          <span className="min-w-0 truncate text-ink">{f.name}</span>
                          <button
                            type="button"
                            aria-label={`${L("Retirer")} ${f.name}`}
                            onClick={() =>
                              setFiles((p) => ({
                                ...p,
                                [g.key]: p[g.key].filter((_, j) => j !== i),
                              }))
                            }
                            className="text-ink-soft hover:text-destructive"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              {fileMsg && (
                <p role="alert" className="text-sm text-destructive">
                  {fileMsg}
                </p>
              )}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <Recap
              title={L("Entreprise")}
              onEdit={() => go(0)}
              rows={[
                [L("Entreprise"), v.companyName],
                [L("Type de société"), v.legalForm],
                [L("Zone agroécologique"), v.agroZone],
                [L("Région"), v.region],
                [L("Représentant"), `${v.representativeName} — ${v.representativeRole}`],
                [L("E-mail"), v.email],
                [L("Téléphone"), v.phone],
                [L("Site web"), v.website || "—"],
              ]}
            />
            <Recap
              title={L("Activités")}
              onEdit={() => go(1)}
              rows={[
                [L("Type"), v.supplierType],
                [L("Catégories"), v.productCategories.join(", ")],
                [L("Marques"), v.brands],
                [L("Cultures"), v.targetCrops.join(", ")],
                [L("Zones couvertes"), v.coverageZones.join(", ")],
                [L("Activité"), v.activityDescription],
              ]}
            />
            <Recap
              title={L("Produits et documents")}
              onEdit={() => go(2)}
              rows={[
                [L("Références"), v.referenceCount],
                [L("Produits"), v.productsDescription],
                [L("Documents disponibles"), v.availableDocuments.join(", ") || "—"],
                [
                  L("Fichiers joints"),
                  FILE_GROUPS.flatMap((g) => files[g.key].map((f) => f.name)).join(", ") ||
                    L("Aucun"),
                ],
              ]}
            />
            <div className="grid gap-3 rounded-2xl bg-mist p-5">
              <Check
                id="accuracyDeclared"
                checked={v.accuracyDeclared}
                onChange={(c) => set("accuracyDeclared", c)}
                error={errors["accuracyDeclared"]}
              >
                {L("Je certifie l'exactitude des informations transmises.")}
              </Check>
              <Check
                id="privacyAccepted"
                checked={v.privacyAccepted}
                onChange={(c) => set("privacyAccepted", c)}
                error={errors["privacyAccepted"]}
              >
                {L(
                  "J'accepte que PEST AI traite ces informations et documents de manière confidentielle, dans le seul but d'examiner ma candidature.",
                )}
              </Check>
            </div>
            {status === "error" && (
              <p role="alert" className="text-sm text-destructive">
                {serverError}
              </p>
            )}
          </>
        )}
      </div>

      <div className="mt-10 flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => go(step - 1)}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-forest/25 px-6 font-semibold text-forest hover:bg-mist"
          >
            <ArrowLeft className="h-4 w-4" /> {L("Précédent")}
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={status === "sending"}
          onClick={step < 3 ? next : submit}
          className="group inline-flex h-[3.6rem] items-center justify-between gap-5 rounded-full bg-forest py-1.5 pr-1.5 pl-6 text-[0.95rem] font-semibold text-on-dark shadow-pill transition-transform duration-300 hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-80"
        >
          <span>
            {step < 3
              ? L("Continuer")
              : status === "sending"
                ? L("Envoi en cours…")
                : L("Soumettre ma candidature")}
          </span>
          <span className="grid h-11 w-11 place-items-center rounded-full bg-leaf">
            {status === "sending" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
          </span>
        </button>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean | undefined;
  error?: string | undefined;
  children: ReactNode;
}) {
  const L = useDict(SUPPLIER_EN);
  return (
    <div className="min-w-0">
      <label
        htmlFor={`sf-${id}`}
        className="mb-2 flex items-baseline justify-between gap-2 text-sm font-semibold text-forest"
      >
        {label}
        {optional && <span className="text-xs font-normal text-ink-soft">{L("Facultatif")}</span>}
      </label>
      {children}
      {error && (
        <p id={`sf-${id}-error`} className="mt-1.5 text-sm text-destructive">
          {L(error)}
        </p>
      )}
    </div>
  );
}

function Choices({
  id,
  label,
  items,
  selected,
  onToggle,
  error,
  optional,
}: {
  id: string;
  label: string;
  items: readonly string[];
  selected: string[];
  onToggle: (i: string) => void;
  error?: string | undefined;
  optional?: boolean;
}) {
  const L = useDict(SUPPLIER_EN);
  return (
    <fieldset aria-invalid={error ? true : undefined}>
      <legend className="mb-2 flex w-full justify-between text-sm font-semibold text-forest">
        {label}{" "}
        {optional && <span className="text-xs font-normal text-ink-soft">{L("Facultatif")}</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => {
          const on = selected.includes(it);
          return (
            <button
              key={it}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(it)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                on
                  ? "border-leaf bg-leaf text-on-dark"
                  : "border-border bg-paper text-ink hover:border-leaf",
              )}
            >
              {L(it)}
            </button>
          );
        })}
      </div>
      {error && (
        <p id={`sf-${id}-error`} className="mt-1.5 text-sm text-destructive">
          {L(error)}
        </p>
      )}
    </fieldset>
  );
}

function Check({
  id,
  checked,
  onChange,
  error,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (c: boolean) => void;
  error?: string | undefined;
  children: ReactNode;
}) {
  const L = useDict(SUPPLIER_EN);
  return (
    <div>
      <label
        htmlFor={`sf-${id}`}
        className="flex cursor-pointer gap-3 text-[0.95rem] leading-relaxed text-ink"
      >
        <input
          id={`sf-${id}`}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--leaf)]"
          aria-invalid={error ? true : undefined}
        />
        {children}
      </label>
      {error && <p className="mt-1 pl-7 text-sm text-destructive">{L(error)}</p>}
    </div>
  );
}

function Recap({
  title,
  rows,
  onEdit,
}: {
  title: string;
  rows: [string, string][];
  onEdit: () => void;
}) {
  const L = useDict(SUPPLIER_EN);
  return (
    <div className="rounded-2xl border border-border p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-forest">{title}</p>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf hover:text-forest"
        >
          <Pencil className="h-3.5 w-3.5" /> {L("Modifier")}
        </button>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-[11rem_1fr]">
        {rows.map(([k, val]) => (
          <div key={k} className="contents">
            <dt className="text-ink-soft">{k}</dt>
            <dd className="break-words text-ink">{val}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
