import { useQuery } from "@tanstack/react-query";
import { fetchAllNews, getNews } from "@/content/resources";

/** Actualités publiées : celles de la console PEST AI, chargées après l'affichage (lot Ressources). */
export function useNews() {
  const { data } = useQuery({
    queryKey: ["news", "published"],
    queryFn: fetchAllNews,
    initialData: getNews,
    initialDataUpdatedAt: 0,
  });
  return data;
}
