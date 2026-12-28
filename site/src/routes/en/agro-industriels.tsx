import { createFileRoute } from "@tanstack/react-router";
import { Handshake, ScanLine, TrendingUp } from "lucide-react";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { ClientPage } from "@/components/clients/ClientPage";
import { HeroFilm, AGRO_SCENES } from "@/components/film/HeroFilm";
import { ProductionProof, RegistreProof } from "@/components/clients/visuals";

const TITLE = "Agricultural traceability and sourcing | PEST AI";
const DESCRIPTION =
  "Rice mills, processors, exporters: track your contract farmers, forecast volumes and trace the origin of your purchases, plot by plot.";

export const Route = createFileRoute("/en/agro-industriels")({
  head: () =>
    pageHead({
      path: "/en/agro-industriels",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Agribusinesses", path: "/en/agro-industriels" }], "en"),
    }),
  component: AgroIndustryPageEn,
});

function AgroIndustryPageEn() {
  return (
    <ClientPage
      eyebrow="Agribusinesses and agro-industry"
      title="Secure your supply, plot by plot."
      intro="Rice mills, tomato and onion processors, exporters, seed companies: PEST AI helps you track your contract farmers, forecast volumes and trace the origin of what you buy."
      before={[
        "Volumes known only at delivery.",
        "Contract farmers who are hard to follow in the field.",
        "Traceability pieced together after the fact, when a customer asks for it.",
      ]}
      after={[
        "Production estimated before harvest, from the plots you track.",
        "Contract farmers followed by your agents, visit after visit.",
        "The origin of every purchase linked to plots identified by an AgroID.",
      ]}
      demo={
        <HeroFilm
          scenes={AGRO_SCENES}
          ending={[
            "Chaque contrat suivi.",
            "Chaque tonne tracée.",
            "De la parcelle à l'usine, avec des volumes que vous pouvez prévoir.",
          ]}
        />
      }
      benefitsTitle="A sourcing area you can see."
      benefits={[
        {
          icon: TrendingUp,
          title: "Forecast volumes",
          text: "Measured areas, crop stages and expected yields: a production estimate before harvest, to plan your plant and logistics.",
        },
        {
          icon: Handshake,
          title: "Follow contract farmers",
          text: "Farmer register, agent visits and advice, diagnoses validated by agronomists: all the follow-up in one tool.",
        },
        {
          icon: ScanLine,
          title: "Trace the origin",
          text: "Every plot has an AgroID; weighed harvests and treatment history are linked to it.",
        },
      ]}
      proof={{
        title: "Expected production, before the harvest.",
        text: "Expected yields and weighed harvests, season by season, from the plots your agents follow.",
        visual: <ProductionProof />,
      }}
      second={{
        eyebrow: "Traceability",
        title: "From the plot to the purchase.",
        text: "When a buyer or customer asks where a product comes from, the answer is already there: the plot, its farmer, its area and what was done on it.",
        points: [
          "A unique, permanent AgroID for every plot.",
          "GPS-mapped boundary, measured area.",
          "Treatments, diagnoses and harvests recorded throughout the season.",
        ],
        visual: <RegistreProof />,
      }}
      includedTitle="What PEST AI brings to an agribusiness."
      included={[
        "Register of contract farmers and their plots",
        "Field app for your agents",
        "Season tracking and production estimates",
        "Photo diagnosis validated by agronomists",
        "Weighed harvests and exportable reports",
        "Controlled access for your partners: cooperatives, banks",
        "Volume forecasts corrected by satellite (in preparation)",
        "Automation: payments calculated from weighings, alerts, reports (in preparation)",
      ]}
      ctaTitle="Let's see how to track your sourcing area with PEST AI."
    />
  );
}
