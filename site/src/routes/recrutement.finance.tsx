import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { RecruitmentFinancePage } from "@/pages/RecruitmentFinancePage";

/** Page cachée : lien envoyé aux seuls candidats présélectionnés, hors plan du site. */
export const Route = createFileRoute("/recrutement/finance")({
  head: () => {
    const head = pageHead({
      path: "/recrutement/finance",
      title: "Test Finance & Operations Assistant | PEST AI",
      description:
        "Test en ligne réservé aux candidats au poste Finance & Operations Assistant de PEST AI.",
      noindex: true,
    });
    // Aucun moteur de recherche ne doit suivre ni garder cette page.
    return {
      ...head,
      meta: head.meta.map((m) =>
        "name" in m && m["name"] === "robots"
          ? { name: "robots", content: "noindex, nofollow" }
          : m,
      ),
    };
  },
  component: RecruitmentFinancePage,
});
