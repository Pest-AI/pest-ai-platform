import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, ClipboardList, Scale } from "lucide-react";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { ClientPage } from "@/components/clients/ClientPage";
import { FieldPhones, ProductionProof, RegistreProof } from "@/components/clients/visuals";

const TITLE = "Agricultural cooperative management software | PEST AI";
const DESCRIPTION =
  "Manage your cooperative's members and plots, track the season through to harvest, and prove your production to buyers and banks.";

export const Route = createFileRoute("/en/cooperatives")({
  head: () =>
    pageHead({
      path: "/en/cooperatives",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "Cooperatives", path: "/en/cooperatives" }], "en"),
    }),
  component: CooperativesPageEn,
});

function CooperativesPageEn() {
  return (
    <ClientPage
      eyebrow="Agricultural cooperatives"
      title="Know, at any moment, what your members will produce."
      intro="PEST AI keeps the register of your members and their plots, tracks your season through to harvest, and gives you production figures you can prove to your buyers and your bank."
      before={[
        "Notebooks and lists that never match.",
        "Areas declared “by eye”.",
        "Production known only after the harvest.",
      ]}
      after={[
        "A single register: every member, every plot, one AgroID.",
        "Plots measured by GPS by your agents.",
        "Expected and harvested production, tracked throughout the season.",
      ]}
      benefitsTitle="Less paperwork, more weight with your partners."
      benefits={[
        {
          icon: ClipboardList,
          title: "A reliable register",
          text: "Membership number, village, plots, area: each member is registered once, and their plots receive a permanent AgroID.",
        },
        {
          icon: Scale,
          title: "A managed season",
          text: "Crop cycles, agent visits, field problems and weighed harvests: you see where the season stands, plot by plot.",
        },
        {
          icon: BadgeCheck,
          title: "Proven production",
          text: "Tonnages from harvests that were actually weighed, which you can present to a buyer, a bank or a partner.",
        },
      ]}
      proof={{
        title: "Your production, in tonnes, before the season ends.",
        text: "Every harvest weighed by an agent is added to the cooperative's total. You know what has already been harvested and what is still to come, without waiting for the final review.",
        visual: <ProductionProof />,
      }}
      second={{
        eyebrow: "Your agents in the field",
        title: "An app designed for the field.",
        text: "Your agents plan their rounds, find each farmer and register plots from their phone, even where there is no network.",
        points: [
          "Visit schedule, with a reminder before each appointment.",
          "Farmer enrolment and GPS plot mapping.",
          "Quick PIN login; entries made offline sync automatically.",
        ],
        visual: <FieldPhones />,
      }}
      includedTitle="Everything you need to start a season."
      included={[
        "The Web OS for cooperative management",
        "The field app for your agents",
        "Member and plot register with AgroID",
        "Season, visit and harvest tracking",
        "Advisory SMS for farmers who opt in",
      ]}
      ctaTitle="Let's plan your next season together."
    />
  );
}
