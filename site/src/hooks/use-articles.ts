import { useQuery } from "@tanstack/react-query";
import { fetchAllArticles, getArticles } from "@/content/resources";

/** Public article list: shows the founding articles at once, then adds the team's published ones. */
export function useArticles() {
  const { data } = useQuery({
    queryKey: ["articles", "published"],
    queryFn: fetchAllArticles,
    initialData: getArticles,
    initialDataUpdatedAt: 0,
  });
  return data;
}
