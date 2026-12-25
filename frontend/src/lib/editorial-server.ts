/**
 * Lot Ressources : cadre des pages de rédaction du site. Un super-admin les voit dans la
 * console complète ; un rédacteur (sans rôle de plateforme) dans la console réduite.
 */
import "server-only";

import { redirect } from "next/navigation";

import { getApi } from "@/lib/api/client";
import { ADMIN_NAV, EDITORIAL_NAV } from "@/lib/navigation";

export async function getEditorialFrame() {
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  if (!me.is_content_editor) redirect("/espaces?erreur=acces");
  const admin = me.is_platform_admin;
  return {
    api,
    me,
    admin,
    shell: {
      nav: admin ? ADMIN_NAV : EDITORIAL_NAV,
      workspace: admin
        ? {
            name: "Console d'administration",
            roleLabel: "Plateforme PEST AI",
            initials: "PA",
            dark: true,
          }
        : {
            name: "Rédaction du site",
            roleLabel: "Rédacteur",
            initials: "RS",
            dark: true,
          },
      user: {
        firstName: me.first_name,
        lastName: me.last_name,
        roleLabel: admin ? "Super-admin" : "Rédacteur",
      },
      spaceLabel: admin ? "Console Admin" : "Rédaction du site",
      search: null,
    },
  };
}
