import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, FileCheck2, Lock, ShieldCheck } from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/FinalCta";
import { SupplierForm } from "@/components/partenaires/SupplierForm";

const TITLE = "Candidature fournisseur — PEST AI";
const DESCRIPTION =
  "Déposez votre candidature au Programme Partenaires Fournisseurs de PEST AI OS en quatre étapes simples.";

export const Route = createFileRoute("/partenaires/fournisseurs/candidature")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <main className="overflow-x-clip">
      <Nav />
      <section className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
        <div aria-hidden className="absolute inset-0 -z-10 bg-hero-glow" />
        <div className="mx-auto max-w-[72rem] px-5 pt-36 pb-36 text-center md:px-10 md:pt-44 md:pb-44">
          <Link
            to="/partenaires/fournisseurs"
            className="inline-flex items-center gap-2 text-sm font-medium text-on-dark-soft hover:text-sun"
          >
            <ArrowLeft className="h-4 w-4" /> Programme Partenaires Fournisseurs
          </Link>
          <h1 className="mt-6 animate-rise text-[2.3rem] leading-[1.05] md:text-6xl">
            Devenir fournisseur partenaire
          </h1>
          <p className="mx-auto mt-6 max-w-xl animate-rise text-lg leading-relaxed text-on-dark-soft">
            Quatre étapes, une dizaine de minutes. Vos informations restent enregistrées pendant que
            vous avancez.
          </p>
        </div>
      </section>
      <section className="bg-paper px-3 pb-16 md:px-6 md:pb-24">
        <div className="relative z-10 mx-auto -mt-24 grid max-w-[72rem] gap-6 md:-mt-28 lg:grid-cols-[1fr_20rem]">
          <div
            id="candidature"
            className="min-w-0 scroll-mt-28 rounded-[2rem] border border-border bg-paper p-5 shadow-[0_30px_60px_-40px_var(--forest-deep)] sm:p-8 md:p-12"
          >
            <SupplierForm />
          </div>
          <aside className="flex flex-col gap-5 rounded-[2rem] bg-forest p-6 text-on-dark sm:p-8 lg:sticky lg:top-28 lg:self-start">
            <p className="text-sm font-semibold tracking-wide text-sun uppercase">Bon à savoir</p>
            {[
              {
                icon: Clock,
                t: "Une dizaine de minutes",
                d: "Quatre étapes courtes, modifiables jusqu'à l'envoi.",
              },
              {
                icon: FileCheck2,
                t: "Documents utiles",
                d: "Catalogue en PDF, fiches produits et agréments (10 Mo max par fichier).",
              },
              {
                icon: ShieldCheck,
                t: "Étude attentive",
                d: "Notre équipe examine chaque dossier et revient vers vous.",
              },
              {
                icon: Lock,
                t: "Confidentialité",
                d: "Vos informations et documents restent privés.",
              },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-on-dark/10">
                  <Icon className="h-5 w-5 text-sun" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">{t}</p>
                  <p className="mt-1 text-sm leading-relaxed text-on-dark-soft">{d}</p>
                </div>
              </div>
            ))}
          </aside>
        </div>
      </section>
      <Footer />
    </main>
  ),
});
