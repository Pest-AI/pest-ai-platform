import { createFileRoute } from "@tanstack/react-router";
import { FileCheck2, LineChart, ShieldCheck } from "lucide-react";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { ClientPage } from "@/components/clients/ClientPage";
import { CadreProof, RapportProof } from "@/components/clients/visuals";
import { HeroFilm, ONG_SCENES } from "@/components/film/HeroFilm";

const TITLE = "Monitoring and evaluation for agricultural programmes | PEST AI";
const DESCRIPTION =
  "NGOs and programmes: indicators calculated from field data, donor reports in PDF and Excel, farmer data aggregated and protected.";

export const Route = createFileRoute("/en/ong")({
  head: () =>
    pageHead({
      path: "/en/ong",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "NGOs and programmes", path: "/en/ong" }], "en"),
    }),
  component: OngPageEn,
});

function OngPageEn() {
  return (
    <ClientPage
      eyebrow="NGOs and programmes"
      title="Donor reports you can stand behind."
      intro="PEST AI tracks your programme from what actually happens at your partner cooperatives: your indicators are calculated from field data, and your report is ready when the donor asks for it."
      before={[
        "A survey to organise before every report.",
        "Figures that are hard to justify to the donor.",
        "The fear of exposing farmers' personal data.",
      ]}
      after={[
        "Indicators that update with the agents' work.",
        "Every figure linked to its source, with supporting evidence.",
        "Aggregated figures, hidden below 5 people: no names ever leave.",
      ]}
      demo={
        <HeroFilm
          scenes={ONG_SCENES}
          ending={[
            "Chaque programme suivi.",
            "Chaque résultat prouvé.",
            "Du terrain au rapport du bailleur, sans aucun nom de producteur.",
          ]}
        />
      }
      benefitsTitle="Time saved on monitoring and evaluation, and solid figures."
      benefits={[
        {
          icon: LineChart,
          title: "A living results framework",
          text: "Baseline, target and actual for every indicator. Farmers supported, plots identified, visits and production are calculated automatically.",
        },
        {
          icon: FileCheck2,
          title: "A report ready for the donor",
          text: "The report is prepared in four steps, locked so its figures no longer change, then downloaded as PDF and Excel.",
        },
        {
          icon: ShieldCheck,
          title: "Protected data",
          text: "The NGO sees figures aggregated by cooperative; any figure covering fewer than 5 people is hidden, and no farmer's name appears.",
        },
      ]}
      proof={{
        title: "Where each indicator stands, without an extra survey.",
        text: "The figures come from the visits, crop cycles and harvests recorded by agents. What the NGO reports itself, such as training sessions, is entered with supporting evidence and validated by another person.",
        visual: <CadreProof />,
      }}
      second={{
        eyebrow: "The donor report",
        title: "Locked, downloaded, sent.",
        text: "The report brings together your indicators, your comments and the programme's context. Once locked, its figures no longer move: what the donor receives is what you validated.",
        points: [
          "Prepared in four steps: period, indicators, comments, preview.",
          "PDF export with an institutional layout, plus Excel export.",
          "Breakdown by women and men for indicators that count people.",
        ],
        visual: <RapportProof />,
      }}
      includedTitle="A programme tracked from end to end."
      included={[
        "Programme workspace for the NGO",
        "Enrolment of partner cooperatives",
        "Indicator catalogue with calculation methods",
        "Reported values with supporting evidence",
        "Periodic reports and final report",
        "Figures aggregated and hidden below 5 people",
      ]}
      ctaTitle="Let's talk about your next programme."
    />
  );
}
