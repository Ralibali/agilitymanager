import { AffiliateBanner } from "./AffiliateBanner";
import { Link } from "react-router";
import { Logo } from "./SiteNav";
import { openCookieSettings } from "@/lib/privacyConsent";

const COLS: { title: string; links: { to: string; label: string }[] }[] = [
  {
    title: "Verktyget",
    links: [
      { to: "/banplanerare", label: "Banplaneraren" },
      { to: "/funktioner", label: "Funktioner" },
      ...(import.meta.env.VITE_AURORA_BUTIK === "true" ? [{ to: "/butik", label: "Butik" }] : []),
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
    <footer className="am-footer">
      <div className="am-footer-grid">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <Logo />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink/65">
              Ett smartare sätt att planera, träna och tävla i agility och hoopers —
              banplanerare, tävlingskalender, träning och kunskapsbank.
              Banplaneraren är gratis.
            </p>
            <Link
              to="/banplanerare"
              className="am-nav-cta mt-6"
            >
              Börja rita gratis
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLS.map((col) => (
              <div key={col.title}>
                <h3 className="am-footer-title">
                  {col.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link
                        to={l.to}
                        className="am-footer-link"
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

        <div className="am-footer-bottom">
          <p>© {new Date().getFullYear()} AgilityManager<br />Aurora Media AB · Org.nr 559272-0220</p>
          <a href="mailto:info@auroramedia.se" className="py-2 underline underline-offset-4">info@auroramedia.se</a>
          <button type="button" onClick={openCookieSettings} className="py-2 underline underline-offset-4">
            Cookieinställningar
          </button>
          <p>För svensk agility och hoopers</p>
        </div>
      </div>
    </footer></>
  );
}
