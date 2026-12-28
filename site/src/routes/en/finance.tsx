import { createFileRoute } from "@tanstack/react-router";
import { Gauge, HandCoins, ShieldCheck, Umbrella, Scale, Eye } from "lucide-react";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { ClientPage } from "@/components/clients/ClientPage";
import { HeroFilm, FIN_SCENES } from "@/components/film/HeroFilm";
import { SfaScreen } from "@/components/finance/SfaScreen";

const TITLE = "Agricultural lending on verified data | PEST AI";
const DESCRIPTION =
  "Banks, MFIs and insurers: the agricultural reliability score (SFA), loan files documented from the field and claims backed by weather data.";

export const Route = createFileRoute("/en/finance")({
  head: () =>
    pageHead({
      path: "/en/finance",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Lenders and insurers", path: "/en/finance" }], "en"),
    }),
  component: FinancePageEn,
});

const PRINCIPLES = [
  {
    icon: Eye,
    title: "Explainable",
    text: "Every point of the score refers to a fact from the field: a measured plot, a weighed harvest, a visit.",
  },
  {
    icon: ShieldCheck,
    title: "With the farmer's consent",
    text: "A file is only shared with the farmer's agreement, for a specific request.",
  },
  {
    icon: Scale,
    title: "Your decision remains yours",
    text: "PEST AI informs you. Granting a loan or a payout remains your decision, under your own rules.",
  },
];

function FinancePageEn() {
  return (
    <ClientPage
      eyebrow="Banks, MFIs and insurers"
      title="Finance agriculture on data, not on assumptions."
      intro="The SFA, PEST AI's agricultural reliability system, turns the daily monitoring of cooperatives into information that your credit committee or claims team can read and verify."
      before={[
        "Little history on smallholders, so the risk is judged too high.",
        "Costly field visits to check a plot or a harvest.",
        "Claims that are hard to verify and slow to process.",
      ]}
      after={[
        "A score per farmer, explained and tracked season after season.",
        "Plots identified by AgroID and yields that were actually weighed.",
        "Claim files backed by weather data and agents' field reports.",
      ]}
      demo={
        <HeroFilm
          scenes={FIN_SCENES}
          ending={[
            "Chaque crédit suivi.",
            "Chaque décision documentée.",
            "Du champ au comité de crédit, avec des preuves.",
          ]}
        />
      }
      benefitsTitle="Less uncertainty, faster decisions."
      benefits={[
        {
          icon: Gauge,
          title: "A score that explains itself",
          text: "The SFA says why a farmer is reliable or needs support, factor by factor, with the model version and the calculation date.",
        },
        {
          icon: HandCoins,
          title: "Loan files ready to go",
          text: "Identity, plot, seasons, yields, score: the profile to attach to the application, exportable to PDF.",
        },
        {
          icon: Umbrella,
          title: "Documented claims",
          text: "Rainfall recorded in the area, a claim with photos and the agent's inspection visit, all in one file.",
        },
      ]}
      proof={{
        wide: true,
        title: "The SFA as your teams see it.",
        text: "Four screens: your agricultural portfolio, a farmer's explained score, the loan file and the claim file. Click the tabs to browse them (screens in French, the product's language).",
        visual: <SfaScreen />,
      }}
      second={{
        eyebrow: "Our commitments",
        title: "A score you can defend before your committee.",
        text: "The SFA is built from the data that cooperatives and their agents produce every day in PEST AI. It is set up with each partner institution, on the cooperatives it supports.",
        points: [
          "A dynamic score, recalculated every season and kept on record.",
          "Data shared only with the farmer's consent.",
          "No automated decisions: you stay in control.",
        ],
        visual: (
          <div className="grid gap-3">
            {PRINCIPLES.map((p) => (
              <div
                key={p.title}
                className="flex gap-4 rounded-[1.5rem] bg-mist p-6 ring-1 ring-border"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-leaf-soft text-leaf">
                  <p.icon className="size-6" aria-hidden />
                </span>
                <span>
                  <span className="block font-display text-xl text-forest">{p.title}</span>
                  <span className="mt-1.5 block leading-relaxed text-ink-soft">{p.text}</span>
                </span>
              </div>
            ))}
          </div>
        ),
      }}
      includedTitle="What PEST AI brings to a bank, an MFI or an insurer."
      included={[
        "Agricultural portfolio by cooperative",
        "Explained and recorded SFA score",
        "Exportable loan files",
        "Claim files with weather data",
        "Plots identified by AgroID",
        "Sharing with the farmer's consent",
        "Repayment schedules aligned with the harvest",
        "Automation: repayment reminders, claim pre-alerts, reporting (in preparation)",
      ]}
      ctaTitle="Let's see how the SFA can support your lending and insurance decisions."
    />
  );
}
