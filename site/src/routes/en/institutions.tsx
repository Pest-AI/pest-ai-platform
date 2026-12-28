import { createFileRoute } from "@tanstack/react-router";
import { Fingerprint, Landmark, Map } from "lucide-react";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { ClientPage } from "@/components/clients/ClientPage";
import { HeroFilm, INST_SCENES } from "@/components/film/HeroFilm";
import { ProgrammeProof, RegistreProof } from "@/components/clients/visuals";

const TITLE = "Monitoring agricultural investment | PEST AI";
const DESCRIPTION =
  "Donors and institutions: plots identified by an AgroID, programmes tracked from the field and verifiable results, cooperative by cooperative.";

export const Route = createFileRoute("/en/institutions")({
  head: () =>
    pageHead({
      path: "/en/institutions",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Institutions", path: "/en/institutions" }], "en"),
    }),
  component: InstitutionsPageEn,
});

function InstitutionsPageEn() {
  return (
    <ClientPage
      eyebrow="Institutions and donors"
      title="See what you are funding, plot by plot."
      intro="Government services, public projects, donors: PEST AI gives a verifiable view of the farmers supported, the plots identified and the results of the programmes you fund."
      before={[
        "Reports consolidated late, from mismatched spreadsheets.",
        "Few ways to check what is happening in the field.",
        "Farmer data scattered across partners.",
      ]}
      after={[
        "Programmes tracked continuously, cooperative by cooperative.",
        "Plots identified by an AgroID and measured by GPS.",
        "One reference shared by all partners, with controlled access.",
      ]}
      demo={
        <HeroFilm
          scenes={INST_SCENES}
          ending={[
            "Chaque foyer localisé.",
            "Chaque aide vérifiée.",
            "Des décisions publiques fondées sur le terrain.",
          ]}
        />
      }
      benefitsTitle="Shared information that is reliable and verifiable."
      benefits={[
        {
          icon: Fingerprint,
          title: "Identified plots",
          text: "Every tracked plot receives a permanent AgroID, with its boundary, area and farmer.",
        },
        {
          icon: Map,
          title: "Programmes you can read",
          text: "Farmers supported, share of women, plots, agent visits: the up-to-date status of each programme.",
        },
        {
          icon: Landmark,
          title: "A basis for decisions",
          text: "Structured data to target interventions and support agricultural lending and insurance, with the SFA score.",
        },
      ]}
      proof={{
        title: "A programme's status at a glance.",
        text: "Figures are aggregated from the cooperatives enrolled in the programme and updated with their agents' work.",
        visual: <ProgrammeProof />,
      }}
      second={{
        eyebrow: "The plot as the unit of measure",
        title: "A register everyone can verify.",
        text: "A plot has a unique identifier, a farmer and a measured area. It is the common ground between the cooperative, the NGO and the institution.",
        points: [
          "A unique, permanent AgroID for every plot.",
          "Boundary mapped by GPS by agents, checked at registration.",
          "Access limited to what each partner is allowed to see.",
        ],
        visual: <RegistreProof />,
      }}
      includedTitle="What PEST AI brings to an institution."
      included={[
        "Consolidated view of programmes and cooperatives",
        "Plots identified by AgroID",
        "Indicators calculated from field data",
        "Reports exportable to PDF and Excel",
        "Controlled access and aggregated data",
        "Pest and disease outbreak map, built from validated diagnoses",
        "Risk monitoring, response and beneficiary checks (in preparation)",
      ]}
      ctaTitle="Let's see how to track your programmes with PEST AI."
    />
  );
}
