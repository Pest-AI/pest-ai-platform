import { createFileRoute } from "@tanstack/react-router";
import { pageHead, breadcrumbLd } from "@/lib/seo";
import { AboutPage } from "@/pages/AboutPage";

const TITLE = "About PEST AI: agritech company in Saint-Louis, Senegal";
const DESCRIPTION =
  "PEST AI SAS, a Senegalese agricultural intelligence company based in Saint-Louis: who we are, our mission, what we do, our team and our partners.";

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
