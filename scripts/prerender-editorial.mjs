import {readFile,writeFile,mkdir} from 'node:fs/promises';
import ts from 'typescript';
import { articleInsuranceLinks, ARTICLE_INSURANCE_DISCLOSURE } from '../src/lib/articleInsurance.mjs';
const editorial=JSON.parse(await readFile('src/content/editorial.generated.json','utf8'));
const articleResources=JSON.parse(await readFile('src/content/article-resources.json','utf8'));
const partners=JSON.parse(await readFile('src/content/affiliate-partners.json','utf8'));
const source=(await readFile('src/content/articles.ts','utf8'))
 .replace('import editorialArticles from "./editorial.generated.json";', `const editorialArticles = ${JSON.stringify(editorial)};`)
 .replace('import articleResources from "./article-resources.json";', `const articleResources = ${JSON.stringify(articleResources)};`);
const javascript=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {ARTICLES}=await import(`data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`);
const template=await readFile('dist/index.html','utf8');
const esc=(v)=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inline=(text)=>esc(text).replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,label,href)=>`<a href="${href}">${label}</a>`);
for(const a of ARTICLES){
 const author = a.author && a.author !== 'ChatGPT' ? a.author : 'AgilityManagers redaktion';
 const role = a.authorRole || (a.author === 'ChatGPT' ? 'Aurora Media AB · AI-assisterat textunderlag' : 'Guider och banplanering · Aurora Media AB');
 const reviewed = a.rulesReviewedAt ? `<p>Senast granskad mot SAgiK/SHoK-regler: <time datetime="${esc(a.rulesReviewedAt)}">${esc(a.rulesReviewedAt)}</time>. ${(a.rulesSources || []).map(s => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(' · ')}</p>` : '';
 const canonical=`https://agilitymanager.se/blogg/${a.slug}`;
 const schema=JSON.stringify({'@context':'https://schema.org','@type':'BlogPosting',headline:a.title,description:a.description,datePublished:a.publishedAt,dateModified:a.updatedAt,inLanguage:'sv-SE',mainEntityOfPage:canonical,author:{'@type':'Organization',name:author,url:'https://agilitymanager.se'},...(a.rulesReviewedAt?{lastReviewed:a.rulesReviewedAt,citation:a.rulesSources?.map(s=>s.url)}:{})}).replace(/</g,'\\u003c');
 // Behåll og:image, og:site_name, og:locale och twitter:card från mallen —
 // de är samma för alla sidor och behövs för länkförhandsvisningar.
 let html=template.replace(/<title>[\s\S]*?<\/title>/i,'').replace(/<meta\b[^>]*(?:name="(?:description|robots)"|property="og:(?:title|description|url|type)")[^>]*>/gi,'').replace(/<link\b[^>]*rel="canonical"[^>]*>/gi,'').replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,'');
 html=html.replace('</head>',`<title>${esc(a.title)} | AgilityManager</title><meta name="description" content="${esc(a.description)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${canonical}"><meta property="og:type" content="article"><meta property="og:title" content="${esc(a.title)}"><meta property="og:description" content="${esc(a.description)}"><meta property="og:url" content="${canonical}"><meta property="article:published_time" content="${esc(a.publishedAt)}"><meta property="article:modified_time" content="${esc(a.updatedAt)}"><script type="application/ld+json">${schema}</script></head>`);
 const body=a.blocks.map(b=>b.type==='ul'?`<ul>${b.items.map(t=>`<li>${inline(t)}</li>`).join('')}</ul>`:b.type==='h2'?`<h2>${esc(b.text)}</h2>`:`<p>${inline(b.text)}</p>`).join('');
 const insuranceLinks=articleInsuranceLinks(a.slug,partners);
 const disclosure=insuranceLinks.length ? `<p>${esc(ARTICLE_INSURANCE_DISCLOSURE)}</p>` : '';
 const insurance=insuranceLinks.length ? `<aside aria-label="Annonslänkar till hundförsäkring"><p>Annonslänkar till hundförsäkring</p><p>Jämför svaren på dina frågor med bolagets aktuella villkor. Länkarna visas i alfabetisk ordning.</p><ul>${insuranceLinks.map(link=>`<li><a href="${esc(link.href)}" target="_blank" rel="sponsored noopener noreferrer">Se pris och villkor hos ${esc(link.name)}</a></li>`).join('')}</ul></aside>` : '';
 const related=a.related.map(slug=>ARTICLES.find(article=>article.slug===slug)).filter(Boolean);
 const relatedLinks=related.length ? `<nav aria-label="Relaterade artiklar"><h2>Läs vidare</h2><ul>${related.map(article=>`<li><a href="/blogg/${esc(article.slug)}">${esc(article.title)}</a></li>`).join('')}</ul></nav>` : '';
 html=html.replace('<div id="root"></div>',`<div id="root"><main class="mx-auto max-w-3xl px-6 py-16"><a href="/blogg">Alla artiklar</a><article class="prose"><h1>${esc(a.title)}</h1><p>${esc(a.description)}</p><p>Av ${esc(author)} · ${esc(role)}</p>${disclosure}${reviewed}<time datetime="${a.publishedAt}">${a.publishedAt}</time>${body}${insurance}<h2>${esc(a.cta.heading)}</h2><p>${esc(a.cta.text)}</p><a href="${esc(a.cta.to)}">${esc(a.cta.label)}</a>${relatedLinks}</article></main></div>`);
 await mkdir(`dist/blogg/${a.slug}`,{recursive:true}); await writeFile(`dist/blogg/${a.slug}/index.html`,html);
}
console.log(`Prerendered ${ARTICLES.length} complete blog articles.`);

// Static hosts may ignore redirect configuration. Preserve the complete article
// and its canonical in the first response, with an immediate redirect fallback.
const legacyRedirects = JSON.parse(await readFile('src/content/legacyArticleRedirects.json', 'utf8'));
for (const [from, to] of Object.entries(legacyRedirects)) {
  if (!/^[a-z0-9-]+$/.test(from) || !/^[a-z0-9-]+$/.test(to) || from === to) {
    throw new Error(`Invalid legacy article redirect: ${from}`);
  }
  const articleHtml = await readFile(`dist/blogg/${to}/index.html`, 'utf8');
  if (!articleHtml.includes(`href="https://agilitymanager.se/blogg/${to}"`) || !articleHtml.includes('<h1>')) {
    throw new Error(`Missing complete canonical article for ${from}`);
  }
  const redirectHtml = articleHtml.replace('</head>', `<meta http-equiv="refresh" content="0; url=/blogg/${to}"></head>`);
  await mkdir(`dist/blogg/${from}`, { recursive: true });
  await writeFile(`dist/blogg/${from}/index.html`, redirectHtml);
  await writeFile(`dist/blogg/${from}.html`, redirectHtml);
}
console.log(`Preserved ${Object.keys(legacyRedirects).length} legacy article URLs.`);
