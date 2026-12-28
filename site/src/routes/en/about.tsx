import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { AboutPage } from "@/pages/AboutPage";

const TITLE = "About PEST AI: agritech company in Saint-Louis, Senegal";
const DESCRIPTION =
  "From Saint-Louis, Senegal, PEST AI is building an agricultural data infrastructure that gives every farm plot in Africa a unique, traceable and financeable digital identity. Vision, mission, team and partners.";

export const Route = createFileRoute("/en/about")({
  head: () =>
    pageHead({
      path: "/en/about",
      title: TITLE,
      description: DESCRIPTION,
      jsonLd: breadcrumbLd([{ name: "About", path: "/en/about" }], "en"),
    }),
  component: AboutPage,
});
