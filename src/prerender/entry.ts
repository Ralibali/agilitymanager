// Ingång för byggets förrendering (scripts/prerender-competitions.mjs).
export { fetchUpcomingCompetitions } from "@/lib/competitionData";
export { buildCompetitionPages, renderPage, sitemapUrls } from "./competitionPages";
export { buildStaticPages } from "./staticPages";
export { buildHomePage } from "./homePage";
export { writePublicEntries } from "./siteEntries";
