import fs from "node:fs"
import path from "path"
import { execFileSync } from "node:child_process"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"
import { inspectAttr } from 'kimi-plugin-inspect-react'
import { latestArticles } from "./src/content/homeArticles.build"
import { PRIVATE_ENTRY_PATHS } from "./src/lib/routes"
import {
  applyFirstByteSeo,
  routeFromRequestPath,
} from "./src/lib/firstByteSeo"

function homeArticleCards(): Plugin {
  const id = "virtual:home-articles";
  return {
    name: "home-article-cards",
    resolveId(source) { return source === id ? `\0${id}` : null; },
    load(source) {
      if (source === `\0${id}`) return `export const latestArticles = ${JSON.stringify(latestArticles)};`;
    },
  };
}

function servePrerenderedEntry(
  req: { url?: string; method?: string; headers?: { accept?: string } },
  res: { setHeader: (k: string, v: string) => void; end: (b: string) => void },
  next: () => void,
) {
  if (req.method && req.method !== "GET" && req.method !== "HEAD") return next();
  const url = req.url?.split("?")[0];
  let file = url === "/" ? path.resolve(__dirname, "dist/_home.html")
    : url === "/banplanerare" || url === "/banplanerare/" ? path.resolve(__dirname, "dist/banplanerare/index.html")
    : PRIVATE_ENTRY_PATHS.includes(url?.replace(/\/$/, "") ?? "") ? path.resolve(__dirname, "dist/_private.html")
    : null;
  if (!file && url && (!req.headers?.accept || /text\/html|\*\/\*/.test(req.headers.accept))) {
    let pathname: string;
    try { pathname = decodeURIComponent(url); } catch { return next(); }
    const dist = path.resolve(__dirname, "dist");
    const requested = path.resolve(dist, `.${pathname}`);
    if (!requested.startsWith(dist + path.sep)) return next();
    const extension = path.extname(pathname);
    const hasStaticPage = [requested, `${requested}.html`, path.join(requested, "index.html")]
      .some((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    // Let Vite serve real pages/assets. An unbuilt public route needs the
    // neutral SPA entry, not Vite's normal history fallback to our full home.
    if ((!extension || extension === ".html") && !hasStaticPage) file = path.join(dist, "_app.html");
  }
  if (!file || !fs.existsSync(file)) {
    next();
    return;
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(fs.readFileSync(file, "utf8"));
}

function firstByteSeoPlugin(): Plugin {
  return {
    name: "first-byte-seo",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        return applyFirstByteSeo(html, routeFromRequestPath(ctx.path));
      },
    },
    configurePreviewServer(server) {
      server.middlewares.use(servePrerenderedEntry);
    },
    // The full prerenderer owns all built entry files. A second writer here
    // could copy homepage content into the planner when closeBundle hooks race.
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  // inspectAttr lägger code-path-attribut på varje element — bara för editorns
  // dev-server, aldrig i produktionsbygget.
  plugins: [{ ...inspectAttr(), apply: "serve" }, homeArticleCards(), firstByteSeoPlugin(), react(), { name: "owned-editorial", apply: "build", enforce: "post", buildStart() {
    execFileSync(process.execPath, ["scripts/editorial-check.mjs"], { stdio: "inherit" });
    execFileSync(process.execPath, ["scripts/generate-sitemap.mjs"], { stdio: "inherit" });
  }, closeBundle() {
    execFileSync(process.execPath, ["scripts/prerender-editorial.mjs"], { stdio: "inherit" });
    execFileSync(process.execPath, ["scripts/prerender-insurance.mjs"], { stdio: "inherit" });
    execFileSync(process.execPath, ["scripts/prerender-competitions.mjs"], { stdio: "inherit" });
  } }],
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Dela upp tunga tredjepartslibb i egna chunks så att de kan cachas
        // separat och — i kombination med lazy routes/dynamiska imports —
        // inte laddas på förstasidan.
        manualChunks(id) {
          // Vites preload-hjälp (\0vite/preload-helper) används av entry:t för
          // dynamiska imports — den får inte hamna i en tung lazy vendor-chunk,
          // då dras hela chunken in som modulepreload på förstasidan.
          if (id.includes("preload-helper") || id.includes("commonjsHelpers") || id.includes("commonjs-dynamic-modules")) return "vendor-react";
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("three") || id.includes("@react-three")) return "vendor-three";
          if (id.includes("jspdf")) return "vendor-jspdf";
          if (id.includes("html2canvas")) return "vendor-html2canvas";
          if (id.includes("dompurify")) return "vendor-dompurify";
          if (id.includes("canvg")) return "vendor-canvg";
          // OBS: leaflet/recharts lämnas med sina lazy-importer — egna
          // vendor-chunks där skapar cirkulära chunk-beroenden mot vendor-react.
          if (id.includes("@supabase")) return "vendor-supabase";
          if (id.includes("react-dom") || id.includes("react-router") || /node_modules\/react\//.test(id) || id.includes("scheduler")) return "vendor-react";
          return undefined;
        },
      },
    },
  },
});
