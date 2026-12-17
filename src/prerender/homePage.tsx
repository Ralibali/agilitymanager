import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router";
import Home from "@/pages/Home";
import { EntryNav } from "@/components/SiteNav";
import { PAGE_SEO } from "@/lib/pageSeo";
import { SITE_ORIGIN } from "@/lib/firstByteSeo";
import type { PrerenderedPage } from "./competitionPages";

export function renderEntryNavigation(): string {
  return renderToStaticMarkup(<StaticRouter location="/"><EntryNav /></StaticRouter>);
}

export function buildHomePage(): PrerenderedPage {
  return {
    ...PAGE_SEO.home,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "AgilityManager",
      url: SITE_ORIGIN,
      inLanguage: "sv-SE",
      description: PAGE_SEO.home.intro,
    },
    body: renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>),
  };
}
