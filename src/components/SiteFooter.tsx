import { AffiliateBanner } from "./AffiliateBanner";
import { Link } from "react-router";
import { Paw } from "./Marquee";
import { openCookieSettings } from "@/lib/privacyConsent";

const COLS: { title: string; links: { to: string; label: string }[] }[] = [
  {
    title: "Verktyget",
    links: [
      { to: "/banplanerare", label: "Banplaneraren" },
      { to: "/funktioner", label: "Funktioner" },
      { to: "/priser", label: "Priser" },
      { to: "/integritet", label: "Integritetspolicy" },
      { to: "/banor", label: "Banbibliotek" },
      { to: "/delade-banor", label: "Delade banor" },
    ],
  },
  {
    title: "Kunskap",
    links: [
      { to: "/blogg", label: "Blogg & guider" },
      { to: "/jamfor-hundforsakring", label: "Jämför hundförsäkring" },
      { to: "/blogg/bygga-saker-traningsbana-agility", label: "Säkra träningsbanor" },
      { to: "/blogg/hoopers-for-nyborjare", label: "Hoopers för nybörjare" },
      { to: "/blogg/regelverk-agility-hoopers-sverige", label: "Regelverken i korthet" },
    ],
  },
  {
    title: "Mitt AgilityManager",
    links: [
      { to: "/mitt-agilitymanager", label: "Konto & banprofil" },
      { to: "/cookies", label: "Cookies & lokal lagring" },
      { to: "/banor", label: "Sparade banor" },
      { to: "/tavlingar/favoriter", label: "Favorittävlingar" },
      { to: "/resultat", label: "Resultat & meriter" },
      { to: "/traning", label: "Träningshistorik" },
    ],
  },
  {
    title: "Tävling & träning",
    links: [
      { to: "/tavlingar", label: "Tävlingskalender" },
      { to: "/klubbar", label: "Klubbar" },
      { to: "/traning", label: "Träning" },
      { to: "/instruktor", label: "Instruktör" },
      { to: "/banplanerare?sport=hoopers", label: "Hoopers" },
    ],
  },
];

export function SiteFooter() {
  return (
    <>
    <AffiliateBanner />
    <footer className="relative overflow-hidden bg-ink text-paper">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-tang text-ink">
                <Paw className="h-5 w-5" />
              </span>
              <span className="font-display text-2xl tracking-[0.05em]">
                Agility<span className="text-tang">Manager</span>
              </span>
            </div>
            <p className="mt-5 max-w-sm leading-relaxed text-paper/60">
              Ett smartare sätt att planera, träna och tävla i agility och hoopers —
              banplanerare, tävlingskalender, träning och kunskapsbank.
              Banplaneraren är gratis.
            </p>
            <Link
              to="/banplanerare"
              className="pressable pressable-light shadow-hard-paper mt-7 inline-flex items-center gap-2 rounded-full bg-tang px-6 py-3.5 font-bold text-ink"
            >
              Börja rita gratis
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLS.map((col) => (
              <div key={col.title}>
                <h3 className="text-xs font-bold uppercase tracking-[0.22em] text-paper/75">
                  {col.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link
                        to={l.to}
                        className="-my-1.5 inline-block py-1.5 text-[0.95rem] font-medium text-paper/75 transition-colors hover:text-tang"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-16 select-none overflow-hidden" aria-hidden="true">
          <div className="whitespace-nowrap font-display text-[19vw] leading-[0.85] tracking-[0.02em] text-paper/75 lg:text-[13rem]">
            AGILITYMANAGER
          </div>
        </div>

        <div className="mt-8 flex flex-col flex-wrap items-start justify-between gap-4 border-t border-paper/10 pt-6 text-sm text-paper/75 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} AgilityManager<br />Aurora Media AB · Org.nr 559272-0220</p>
          <nav aria-label="Om tjänsten" className="flex flex-wrap gap-4 underline"><Link to="/villkor">Villkor</Link><Link to="/om-oss">Om oss</Link></nav>
          <a href="mailto:info@auroramedia.se" className="underline hover:text-tang">info@auroramedia.se</a>
          <button type="button" onClick={openCookieSettings} className="underline hover:text-tang">
            Cookieinställningar
          </button>
          <p className="text-paper/75">Byggt för svensk agility och hoopers</p>
        </div>
      </div>
    </footer></>
  );
}
