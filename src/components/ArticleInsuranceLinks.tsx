import { trackAffiliateClick } from "@/lib/affiliate";
import type { ArticleInsuranceLink } from "@/lib/articleInsurance.mjs";

export function ArticleInsuranceLinks({ links }: { links: ArticleInsuranceLink[] }) {
  if (!links.length) return null;
  return (
    <aside aria-label="Annonslänkar till hundförsäkring" className="mt-8 rounded-2xl border-2 border-ink bg-cream/70 p-5 shadow-hard-sm">
      <p className="text-xs font-bold uppercase tracking-wider">Annonslänkar till hundförsäkring</p>
      <p className="mt-3 text-sm leading-relaxed text-ink/80">Jämför svaren på dina frågor med bolagets aktuella villkor. Länkarna visas i alfabetisk ordning.</p>
      <ul className="mt-4 space-y-3">
        {links.map(link => (
          <li key={link.id}>
            <a href={link.href} target="_blank" rel="sponsored noopener noreferrer"
              onClick={() => trackAffiliateClick(link.id, link.placement)}
              className="font-bold text-forest underline decoration-tang decoration-2 underline-offset-4">
              Se pris och villkor hos {link.name}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
