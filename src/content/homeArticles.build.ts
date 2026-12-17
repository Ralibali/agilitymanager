import { ARTICLES, type BlogArticle } from "./articles";

export type HomeArticle = Pick<BlogArticle, "slug" | "title" | "description" | "publishedAt" | "readingMinutes">;

// Used by the Vite config and the server renderer. The browser receives only
// the serialized cards from virtual:home-articles.
export const latestArticles: HomeArticle[] = [...ARTICLES]
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  .slice(0, 3)
  .map(({ slug, title, description, publishedAt, readingMinutes }) =>
    ({ slug, title, description, publishedAt, readingMinutes }));
