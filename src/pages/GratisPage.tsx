import { Link } from "react-router";
import { ArrowRight, Check, Gift, Heart, Infinity as InfinityIcon, PenLine, Sparkles } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Seo } from "@/components/Seo";
import { PAGE_SEO, seoProps } from "@/lib/pageSeo";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";

const ALL_FREE = [
  "Hela banplaneraren — agility + hoopers",
  "Alla hinder, mallar och planstorlekar",
  "Banbibliotek med färdiga banor",
  "PNG-export & lokal autosparning",
  "Delningslänkar till dina banor",
  "Tävlingskalender",
  "Mobil & dator, touch på riktigt",
  "Inget konto och inget kort för att rita",
];

const FAQ = [
  { q: "Kan vår klubb använda banplaneraren?", a: "Ja. Klubbens tränare kan rita, skriva ut och dela träningsbanor via länk gratis utan konto. En gratis banprofil behövs för att spara på profilen eller publicera i communityn. Ni behöver ingen betald klubblicens för de funktionerna." },
  { q: "Vad ger en banprofil eller ett konto?", a: "En gratis banprofil knyter sparade och delade banor till ditt namn. Ett konto ger tillgång till dina hundprofiler, resultat och träningshistorik. Börja på Mitt AgilityManager och välj de funktioner du behöver." },
  { q: "Finns det en betalnivå i dag?", a: "Ingen betalnivå säljs på den här sidan. Eventuella framtida Premium-funktioner får egna tydliga priser innan du väljer dem." },
  {
    q: "Vad kostar banplaneraren?",
    a: "Banplaneraren kostar 0 kr. Du kan rita banor, använda mallar, exportera och dela via länk utan konto. Skapa en gratis banprofil om du vill spara på profilen eller publicera i communityn.",
  },
  {
    q: "Kommer allt vara gratis i framtiden?",
    a: "Banplaneraren är gratis — det är inget tillfälligt kampanjpris. AgilityManager växer, och nya Premium-funktioner för avancerad träning, synk och instruktörsverktyg kan komma att kosta längre fram. Vi tar aldrig betalt i efterhand för något du redan använt gratis.",
  },
  {
    q: "Behöver jag e-post för att dela en bana?",
    a: "Nej, välj Dela bana för en länk som innehåller banan. Varken du eller mottagaren behöver konto. Väljer du Spara & dela på din profil behövs namn och e-post, och du väljer om banan ska vara privat eller publik i communityn. E-posten visas inte för andra och utskick är ett eget, frivilligt val.",
  },
  {
    q: "Behöver jag e-post för att rita?",
    a: "Nej. Rita och dela via länk utan konto. Utkastet autosparas i din egen webbläsare. Namn och e-post behövs först när du vill spara på en banprofil eller publicera i communityn.",
  },
  {
    q: "Vart tar mina banor vägen?",
    a: "Banan du ritar sparas lokalt i din webbläsare. Väljer du att spara den på din profil hamnar den hos oss, och då bestämmer du själv om den är publik eller privat.",
  },
  {
    q: "Hur tjänar ni pengar?",
    a: "Idag handlar allt om att bygga sportens bästa verktyg och ett community runt det. Framöver kan AgilityManager få Premium-funktioner för exempelvis avancerad träning, synk och instruktörsverktyg — alltid tydligt märkta innan du väljer dem. Banplaneraren är gratis.",
  },
];

export default function GratisPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Seo
        {...seoProps(PAGE_SEO.pricing)}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />
      <SiteNav />
      <PageHero kicker="Priser" title="Banplaneraren är gratis.">
        Ingen provperiod, inget konto och inget kort för att rita, exportera och dela via länk. En gratis banprofil behövs för att spara på profilen eller publicera i communityn.
        Framöver kan AgilityManager få Premium-funktioner för exempelvis avancerad
        träning, synk och instruktörsverktyg — banplaneraren förblir gratis.
      </PageHero>

      {/* Gratisnivån */}
      <section className="border-b-2 border-ink bg-forest text-paper">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-paper">Gratis — det du får i dag</p>
            <p className="mt-4 font-display text-[10rem] leading-none sm:text-[14rem]">
              0 <span className="text-6xl sm:text-8xl">kr</span>
            </p>
            <div className="mt-6 flex items-center gap-3 text-xl font-bold text-paper/80">
              <InfinityIcon className="h-7 w-7 text-tang" />
              Hela banplaneraren, alla sporter, alla hundar
            </div>
            <Link
              to="/banplanerare"
              className="pressable pressable-light shadow-hard-paper mt-9 inline-flex h-14 items-center gap-2 rounded-full bg-tang px-8 text-lg font-bold text-ink"
            >
              Öppna banplaneraren <ArrowRight className="h-5 w-5" />
            </Link>
          </Reveal>
          <Reveal delay={150}>
            <ul className="grid gap-px overflow-hidden rounded-3xl border-2 border-paper/20 bg-paper/20 sm:grid-cols-2">
              {ALL_FREE.map((f) => (
                <li key={f} className="flex items-center gap-3 bg-forest px-5 py-4 font-semibold text-paper/90">
                  <Check className="h-5 w-5 shrink-0 text-tang" strokeWidth={3} /> {f}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <h2 className="font-display text-4xl uppercase">Välj hur du vill använda AgilityManager</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {[['Utan konto · 0 kr', 'Rita banor, exportera, dela via länk och sök tävlingar. Utkastet sparas i din webbläsare.'], ['Gratis banprofil & konto', 'Spara banor på din profil och välj om de ska vara privata eller publika i communityn. Använd kontot för hundprofiler, resultat och träningshistorik.'], ['Framtida Premium', 'Ingen betalnivå säljs här i dag. Nya betalfunktioner får tydliga villkor och priser innan du väljer dem.']].map(([title, text]) => <article key={title} className="rounded-2xl border-2 border-ink bg-paper p-6 shadow-hard-sm"><h3 className="font-display text-2xl uppercase">{title}</h3><p className="mt-3 leading-relaxed text-ink/80">{text}</p></article>)}
        </div>
        <Link to="/mitt-agilitymanager" className="mt-6 inline-flex min-h-11 items-center rounded-full border-2 border-ink px-6 font-bold">Skapa gratis banprofil eller konto</Link>
      </section>
      {/* Varför gratis + e-post */}
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-forest">Varför är planeraren gratis?</p>
          <h2 className="mt-3 font-display text-5xl leading-[1.02] sm:text-6xl">
            Planeraren är vårt skyltfönster.
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-ink/65">
            Vi vill att varenda förare, tränare och klubb i Sverige ska rita banor
            som proffs utan att dra kortet. Ju fler som använder verktyget, desto
            starkare blir communityt — och desto bättre kan vi bygga vidare.
          </p>
          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-4 rounded-2xl border-2 border-ink bg-[#FCFAF4] p-5 shadow-hard-sm">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-tang text-ink">
                <Gift className="h-5 w-5" />
              </span>
              <p className="leading-relaxed text-ink/75">
                <b className="text-ink">Rita fritt, anonymt.</b> Banan sparas i din egen
                webbläsare. Vi ber aldrig om något för att du ska få rita.
              </p>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border-2 border-ink bg-[#FCFAF4] p-5 shadow-hard-sm">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-forest text-paper">
                <Heart className="h-5 w-5" />
              </span>
              <p className="leading-relaxed text-ink/75">
                <b className="text-ink">Vill du publicera i communityn?</b> Då ber vi om namn och
                e-post för en gratis banprofil. En vanlig delningslänk kräver ingen profil.
                E-posten visas aldrig för andra, och utskick är ett eget frivilligt val.
              </p>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border-2 border-ink bg-[#FCFAF4] p-5 shadow-hard-sm">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-ink text-paper">
                <Sparkles className="h-5 w-5" />
              </span>
              <p className="leading-relaxed text-ink/75">
                <b className="text-ink">Och framtiden?</b> Premium-funktioner för avancerad
                träning, synk och instruktörsverktyg kan komma att kosta pengar. Då är det tydligt märkt innan du väljer dem — och
                banplaneraren du använder i dag fortsätter vara gratis.
              </p>
            </div>
          </div>
        </Reveal>
        <Reveal delay={150}>
          <div className="rounded-3xl border-2 border-ink bg-ink p-8 text-paper shadow-hard lg:sticky lg:top-40">
            <span className="inline-flex items-center gap-2 rounded-full bg-tang px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-ink">
              <PenLine className="h-3.5 w-3.5" /> Kunskapsbanken
            </span>
            <h3 className="mt-5 font-display text-3xl leading-tight">Lär dig bandesign på riktigt</h3>
            <p className="mt-4 text-sm leading-relaxed text-paper/70">
              Fördjupande guider om bandesign, regler och träningsupplägg —
              gratis att läsa, utan konto.
            </p>
            <Link to="/blogg" className="group mt-6 inline-flex items-center gap-2 rounded-xl bg-tang px-5 py-3 text-sm font-extrabold text-ink transition-transform hover:-translate-y-0.5">
              Utforska kunskapsbanken
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </Reveal>
      </section>

      {/* FAQ */}
      <section className="border-t-2 border-ink bg-ink text-paper">
        <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <Reveal className="text-center">
            <h2 className="font-display text-5xl sm:text-6xl">Vanliga frågor</h2>
          </Reveal>
          <Reveal delay={150}>
            <Accordion type="single" collapsible className="mt-10 space-y-3">
              {FAQ.map((f, i) => (
                <AccordionItem
                  key={f.q}
                  value={`faq-${i}`}
                  className="rounded-2xl border-2 border-paper/15 bg-[#1E211B] px-6 transition-colors data-[state=open]:border-tang"
                >
                  <AccordionTrigger className="py-5 text-left text-lg font-bold hover:no-underline">
                    {f.q}
                  </AccordionTrigger>
                  <AccordionContent className="pb-5 leading-relaxed text-paper/65">
                    {f.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
