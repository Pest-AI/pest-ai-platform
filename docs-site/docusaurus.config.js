// @ts-check
// Portail de documentation développeurs de PEST AI OS.
// Guides (Markdown, dossier docs/) + référence API interactive (Scalar, schéma static/openapi.yaml).

const scalarThemeCss = require("./src/css/scalar-theme.js");

// Serveurs proposés dans la référence API (bouton « Send »).
const apiServers = [
  { url: "https://api-staging.pestai.africa", description: "Staging" },
  { url: "http://127.0.0.1:8000", description: "Serveur local" },
];

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: "PEST AI OS — Documentation développeurs",
  tagline: "Guides et référence de l'API PEST AI OS",
  favicon: "img/favicon.png",
  url: process.env.DOCS_SITE_URL || "https://docs.pestai.africa",
  baseUrl: "/",
  onBrokenLinks: "throw",
  markdown: { hooks: { onBrokenMarkdownLinks: "throw" } },
  i18n: { defaultLocale: "fr", locales: ["fr"] },

  presets: [
    [
      "classic",
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          routeBasePath: "/", // les guides sont la page d'accueil
          sidebarPath: "./sidebars.js",
          editUrl: "https://github.com/Pest-AI/pest-ai-platform/edit/main/docs-site/",
        },
        blog: false,
        theme: { customCss: "./src/css/custom.css" },
      }),
    ],
  ],

  plugins: [
    [
      "@scalar/docusaurus",
      {
        label: "Référence API",
        route: "/reference",
        showNavLink: true,
        configuration: {
          url: "/openapi.yaml",
          servers: apiServers,
          defaultHttpClient: { targetKey: "shell", clientKey: "curl" },
          customCss: scalarThemeCss,
        },
      },
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      image: "img/pest-ai-logo.png",
      metadata: [{ name: "robots", content: "noindex, nofollow" }],
      navbar: {
        title: "PEST AI OS · Développeurs",
        logo: { alt: "PEST AI", src: "img/pest-ai-mark.png", width: 36, height: 36 },
        items: [
          { type: "docSidebar", sidebarId: "guides", position: "left", label: "Guides" },
          { to: "/journal-des-versions", label: "Nouveautés", position: "left" },
          {
            href: "https://github.com/Pest-AI/pest-ai-platform",
            label: "GitHub",
            position: "right",
          },
        ],
      },
      footer: {
        style: "dark",
        logo: { alt: "PEST AI", src: "img/pest-ai-mark.png", width: 40, height: 44 },
        links: [
          {
            title: "Commencer",
            items: [
              { label: "Premiers pas", to: "/premiers-pas" },
              { label: "Authentification", to: "/authentification" },
              { label: "Référence API", href: "pathname:///reference" },
            ],
          },
          {
            title: "Plateforme",
            items: [
              { label: "Web OS (staging)", href: "https://app-staging.pestai.africa" },
              { label: "App terrain (staging)", href: "https://terrain-staging.pestai.africa" },
              { label: "API (staging)", href: "https://api-staging.pestai.africa/api/v1/health/" },
            ],
          },
          {
            title: "Équipe",
            items: [
              { label: "Dépôt GitHub", href: "https://github.com/Pest-AI/pest-ai-platform" },
              { label: "Contribuer", to: "/contribuer" },
              { label: "Nouveautés", to: "/journal-des-versions" },
            ],
          },
        ],
        copyright: `© ${new Date().getFullYear()} Ecliptix SAS · PEST AI. Documentation réservée à l'équipe.`,
      },
      docs: { sidebar: { hideable: true } },
      colorMode: { respectPrefersColorScheme: true },
    }),
};

module.exports = config;
