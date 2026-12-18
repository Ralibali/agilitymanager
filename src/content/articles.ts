import editorialArticles from "./editorial.generated.json";
import articleResources from "./article-resources.json";
/**
 * Blogg-/kunskapsinnehåll för AgilityManager.
 *
 * Redaktionella principer:
 * - Allt innehåll är skrivet för sajten (ingen generisk fylltext).
 * - Regelpåståenden hålls på översiktsnivå och märks tydligt som
 *   produktanalys/egen tolkning, med hänvisning till officiella källor
 *   (SAgiK/SKK, Svenska Hoopersklubben, FCI) för detaljer.
 * - Inline-länkar skrivs som [text](/sökväg) i textblock.
 * - Varje artikel har en kontextuell CTA in till /banplanerare.
 *
 * Formatet är avsiktligt enkelt och parsbart — scripts/generate-sitemap.mjs
 * läser slug + updatedAt härifrån. Håll fältordningen slug/publishedAt/updatedAt.
 */

export type ArticleBlock =
  | { type: "h2"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "callout"; text: string };

export interface BlogCta {
  heading: string;
  text: string;
  to: string;
  label: string;
}

export interface BlogArticle {
  slug: string;
  title: string;
  description: string;
  category: "Banbyggande" | "Hoopers" | "Regler" | "Träning" | "Verktyg";
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  author?: string;
  authorRole?: string;
  rulesReviewedAt?: string;
  rulesSources?: { label: string; url: string }[];
  blocks: ArticleBlock[];
  related: string[];
  cta: BlogCta;
}

const BASE_ARTICLES: BlogArticle[] = [
  ...(editorialArticles as BlogArticle[]),
  {
    slug: "forsta-agilitytavlingen-checklista",
    publishedAt: "2026-12-09",
    updatedAt: "2026-12-09",
    title: "Första agilitytävlingen: från tävlings-PM till första start",
    description: "Så förbereder du din första agilitytävling. Läs PM, stäm av Agida och mätning, planera hundens pauser och gör en enkel plan för banvandringen.",
    category: "Regler",
    readingMinutes: 8,
    rulesReviewedAt: "2026-12-09",
    rulesSources: [
      {
        label: "Agilityklubbens guide till Agilitydata",
        url: "https://agilityklubben.se/agilityutovare/tavla/agilitydata/"
      },
      {
        label: "vägledning om mätning",
        url: "https://agilityklubben.se/arrangor/tavlingsledare/matning/"
      },
      {
        label: "SKK:s vägledning för vaccinationer från 2027",
        url: "https://www.skk.se/aktiv-med-hund/regler-riktlinjer-och-lagar/vaccinationer-fran-2027/"
      },
      {
        label: "SKK:s vaccinationsöversikt",
        url: "https://www.skk.se/aga-hund/halsa-och-skotsel/vaccination/"
      },
      {
        label: "officiella reglerna hos Svenska Agilityklubben",
        url: "https://agilityklubben.se/arrangor/regelverk/regler/"
      }
    ],
    blocks: [
      {
        type: "p",
        text: "Börja med tävlingens senaste PM, alltså arrangörens praktiska information. Skriv upp när ni behöver vara på plats, var ni ska vara och vad som måste vara klart före första start. Första gången är det viktigare att hitta rätt, få tid till hunden och veta vem du kan fråga än att ha en perfekt plan för varje hinder. Använd den här guiden för att göra en egen körplan. Den gäller en första svensk agilitytävling, inte SM, internationella tävlingar eller ett löfte om hur varje arrangör lägger upp dagen."
      },
      {
        type: "h2",
        text: "Gör om tävlingens PM till en enda användbar sida"
      },
      {
        type: "p",
        text: "Du kan ha information i anmälan, ett mejl och tävlingens kalenderpost samtidigt. Skriv därför först vilket evenemang, datum och vilken klass du faktiskt menar. Samma arrangör kan ha flera klasser eller dagar och en samlingstid som gäller en annan del av programmet kan se helt rimlig ut i din egen kalender. Läs sedan PM från början till slut en gång innan du börjar kopiera tider."
      },
      {
        type: "p",
        text: "Gör en rad för ankomst och parkering, en för eventuella kontroller, en för banvandring och en för startordning. Skriv var du fick varje besked. Om PM använder ett ungefärligt klockslag, behåll ordet ungefärligt. Det är skillnad på en fast tid du måste passa och en prognos för när en klass kan komma i gång. Skriv även var arrangören meddelar ändringar. Lägg sidan så att du kan hitta den utan att behöva öppna hela mejltråden på parkeringen."
      },
      {
        type: "p",
        text: "Det hjälper att skilja mellan tre kolumner: bekräftat av arrangören, min plan och fråga. En adress kan vara bekräftad, men din restid är din egen plan. Om du behöver hjälp att förstå när en eventuell mätning sker är det fortfarande en fråga, inte en tid att räkna bakåt från. Du slipper då lura dig själv med en snygg men felaktigt komplett checklista."
      },
      {
        type: "h2",
        text: "Stäm av anmälan och förbered dokumenten"
      },
      {
        type: "p",
        text: "Agida, eller Agilitydata, är tävlingssystemet där du bland annat hanterar hund och ekipage och anmäler dig. Kontrollera att hund och förare hör ihop i den anmälan du avser och att klass, dag och status motsvarar det du tänkt. Spara sedan vägen tillbaka till tävlingens egen information. [Agilityklubbens guide till Agilitydata](https://agilityklubben.se/agilityutovare/tavla/agilitydata/) är en bättre utgångspunkt för själva kontot än en äldre skärmdump i en chatt."
      },
      {
        type: "p",
        text: "Inför det första officiella loppet behöver du också veta om hunden måste mätas och hur det i så fall ordnas. Svenska Agilityklubbens [vägledning om mätning](https://agilityklubben.se/arrangor/tavlingsledare/matning/) säger att mätningen ska ske före första start och att arrangören ska informera i PM. Gissa inte utifrån hur stor hunden ser ut bredvid en kompis hund. Om det är oklart, fråga arrangören hur du kontrollerar statusen och vart du ska gå. Fråga hellre i förväg än när klassen redan står på tur."
      },
      {
        type: "p",
        text: "Ta också reda på vilket vaccinationsunderlag du behöver för datumet. [SKK:s vägledning för vaccinationer från 2027](https://www.skk.se/aktiv-med-hund/regler-riktlinjer-och-lagar/vaccinationer-fran-2027/) gäller från den 1 januari 2027. Utgå från tävlingsdatumet, inte dagen du anmälde dig. Använd [SKK:s vaccinationsöversikt](https://www.skk.se/aga-hund/halsa-och-skotsel/vaccination/) som ingång för tidigare datum. Vid tveksamhet om hundens underlag, reda ut frågan med rätt ansvarig före resan. Kopiera inte ett annat ekipages datum eller veterinärbedömning som om den gällde din hund."
      },
      {
        type: "h2",
        text: "Planera ankomst utifrån hunden, inte bara startlistan"
      },
      {
        type: "p",
        text: "Säg att det tar fyrtio minuter att köra till anläggningen. Det säger inte när ni ska åka. Räkna också med den tid det tar att hitta parkeringen, gå till rätt plats, låta hunden landa och reda ut en eventuell kontroll. Bestäm var en medföljande person ska möta er, om ni har en sådan. Om du reser ensam, läs om det finns en lämplig plats för hundens paus medan du måste vara någon annanstans. Bygg inte din plan på att du ska kunna ha hunden med dig överallt."
      },
      {
        type: "p",
        text: "När ni kommer fram kan din första kontroll vara helt utan tidtagning: var får hundar vistas, var hittar jag arrangörens information och var kan jag vänta med så få störningar som möjligt? Utgå från arrangörens anvisningar för rastning, parkering och publikytor. Var särskilt uppmärksam på gångvägar där hundar, förare och transporter passerar samtidigt. En lugnare väg till ringen kan vara mer praktisk än den kortaste."
      },
      {
        type: "p",
        text: "Ha din egen tumregel för vad du gör om dagen blir för mycket: gå undan, be om praktisk information och välj sedan om ni ska avstå. Du behöver inte göra startplanen till ett löfte. En hund som inte kommer till ro i den miljö ni möter behöver inte springa för att dagen ska ha varit värdefull. Du kan lära dig var insläppet är och hur beskeden ges även om det inte blir ett lopp."
      },
      {
        type: "h2",
        text: "Banvandring: välj de beslut du behöver minnas"
      },
      {
        type: "p",
        text: "Följ det lokala upplägget för när och hur banvandringen sker. När det är din tur är första uppgiften att hitta ordningen och var banan börjar och slutar. Föreställ dig sedan var du själv behöver vara för att visa hunden en tydlig väg. Det är inte samma sak som att gå exakt där hunden ska springa. Om du går vilse under banvandringen, börja om vid ett hinder du känner igen där det går att göra utan att störa de andra, och bygg vidare därifrån."
      },
      {
        type: "p",
        text: "Välj två eller tre ställen där du verkligen behöver ett beslut. Det kan vara ett byte av sida, en vinkel där du lätt hamnar efter eller en punkt där två hinder ser möjliga ut från din egen rörelseriktning. Sätt ett kort minnesord på varje beslut. ”Tidigt byte”, ”håll utsida” eller ett annat ord som betyder något för just dig räcker. Du kan ha gjort en mer detaljerad plan på promenaden, men det är ofta enklare att minnas några få hållpunkter när du ska in med hunden."
      },
      {
        type: "p",
        text: "Om andra förare väljer en annan väg är det ingen anledning att byta din i sista stund. De kanske har annan fart, annan vana eller ett annat sätt att visa nästa hinder. Håll dig till en plan som ligger nära det ni har tränat på. Om du är osäker på själva tävlingsförfarandet snarare än på ditt vägval, fråga funktionär där det passar. Läs de [officiella reglerna hos Svenska Agilityklubben](https://agilityklubben.se/arrangor/regelverk/regler/) för rätt regelperiod och använd PM för de praktiska beskeden, inte som en alternativ regelbok."
      },
      {
        type: "h2",
        text: "Ett fiktivt exempel: två tider flyttas men planen håller"
      },
      {
        type: "p",
        text: "Mira och hunden Plommon är på sin första tävling. PM anger öppning av tävlingsplatsen, men tidpunkten för Miras klass är preliminär. Mira har i sin lapp skrivit ”komma fram i god tid för parkering, lugn paus och eventuell mätning”. Hon vet var ny information kommer och har frågat arrangören om vad som gäller för mätningen. Hon har däremot inte lovat en vän att filma loppet på ett exakt klockslag."
      },
      {
        type: "p",
        text: "På plats flyttas klassens preliminära start och banvandringen anges senare än Mira väntat. Hennes första beslut blir därför inte att försöka hålla hunden redo hela tiden. Hon går till den plats som är tänkt för pauser, ordnar det praktiska och ställer ett nytt alarm kopplat till det senaste beskedet. Hon får även stryka kaffekön när programmet ändras. Det är inget misslyckande; kaffe var hennes egen plan, inte ett krav före start."
      },
      {
        type: "p",
        text: "När Mira går banan hittar hon ett ställe där hon tydligt vill visa hunden nästa hinder och ett där hon behöver hålla sin egen linje. Hon sparar orden ”visa tidigt” och ”min väg” i huvudet. Hon försöker inte rätta till varje slags misstag innan det ens har hänt. Efter loppet skriver hon ner att den valda pausplatsen fungerade och att nästa resa behöver några minuter extra för att gå från parkeringen. Exemplet är påhittat. Poängen är att ett uppdaterat besked, ett hundbehov och en reservplan kan få plats på samma sida."
      },
      {
        type: "h2",
        text: "Kopiera den här lappen inför tävlingsdagen"
      },
      {
        type: "ul",
        items: [
          "Tävling, datum, hund, förare och klass:",
          "Senaste PM, datum eller version:",
          "Praktiska ändringar meddelas här:",
          "Ankomstplats, parkering och väg till rätt ring:",
          "Mätning eller annan kontroll: behövs / behöver kontrolleras / klar enligt arrangörens instruktion.",
          "Vaccinationsunderlag: var jag har det och vem jag frågar vid tvekan.",
          "Banvandring och startordning: bekräftat besked, preliminärt besked eller ännu okänt.",
          "Hundens pausplats och annan väg om det blir trångt:",
          "Min sista kontroll före start:",
          "När vi väljer att avstå eller be om hjälp:",
          "En sak att skriva ner efter dagen:"
        ]
      },
      {
        type: "p",
        text: "En lapp är inte till för att fyllas perfekt. Den ska visa vad du vet och vad du inte vet. De tomma rader som kan hindra en start förtjänar uppmärksamhet först. Lägg egna packdetaljer på baksidan om det hjälper, så att du inte letar efter ringnumret mellan vattenflaskan och reservstrumporna. Packa sådant du redan använder och som hunden känner igen. Du behöver inte göra en första tävling till ett inköpsprojekt."
      },
      {
        type: "h2",
        text: "Vad gör jag om något inte stämmer på plats?"
      },
      {
        type: "p",
        text: "Om startordningen du sparat skiljer sig från det arrangören visar, behandla den sparade listan som en äldre kopia tills du fått klarhet. Säg vilken klass och vilket ekipage frågan gäller, så får den du frågar en chans att peka dig rätt. Fråga därför ”var ser jag den senaste startordningen för min klass?” snarare än ”var är alla andra?”. Det första går att besvara även om personen inte vet exakt var du ska stå."
      },
      {
        type: "p",
        text: "Om du missar ett praktiskt besked, försök inte gå in på en bana eller genom en avspärrning för att hinna fråga. Följ funktionärens instruktioner. Om du behöver fokusera på hunden kan en medföljande person hjälpa till att hålla koll på ändringar, men var tydlig med vem som faktiskt har fått beskedet. Det minskar risken att ni båda går vidare utifrån varsitt antagande."
      },
      {
        type: "p",
        text: "Välj till slut ett nästa steg efter vad du faktiskt behöver. Har du ännu inte valt tävling kan du börja i [AgilityManagers tävlingskalender](/tavlingar), och kontrollera sedan anmälan och detaljer hos arrangören. Vill du jämföra flera datum, använd [mallen för att planera agilitysäsongen](/blogg/planera-tavlingssasong-agility). Är första loppet redan avklarat, använd [uppföljningen efter tävlingsdagen](/blogg/uppfoljning-tavlingsdag-agility) för att spara ett konkret beslut till nästa gång. En lyckad första dag behöver inte vara en felfri dag. Det räcker långt att du vet vad du vill göra annorlunda nästa gång."
      }
    ],
    related: [
      "planera-tavlingssasong-agility",
      "uppfoljning-tavlingsdag-agility",
      "regelverk-agility-hoopers-sverige"
    ],
    cta: {
      heading: "Hitta din första agilitytävling",
      text: "Sök i kalendern och kontrollera sedan anmälan och de praktiska beskeden hos arrangören.",
      to: "/tavlingar",
      label: "Öppna tävlingskalendern"
    }
  },
  {
    slug: "bygga-saker-traningsbana-agility",
    title: "Så bygger du en säker träningsbana i agility",
    description:
      "Praktisk guide till säkra träningsbanor i agility: planmått, hinderavstånd, underlag och hur du testar flödet innan hunden springer.",
    category: "Banbyggande",
    publishedAt: "2025-11-04",
    updatedAt: "2026-10-05",
    rulesReviewedAt: "2026-10-07",
    rulesSources: [{ label: "SAgiK:s agilityregler 2022–2026", url: "https://agilityklubben.se/regler/" }],
    readingMinutes: 6,
    blocks: [
      {
        type: "p",
        text: "En bra träningsbana gör två saker samtidigt: den tränar det du vill träna, och den låter hunden springa säkert. Det andra är lätt att glömma när man fokuserar på handlingmoment. Här går vi igenom grunderna — oavsett om du bygger på klubbens plan eller ritar i [banplaneraren](/banplanerare) inför nästa träningstillfälle.",
      },
      { type: "h2", text: "Börja med planen, inte hindren" },
      {
        type: "p",
        text: "Mät upp den yta du faktiskt har tillgänglig innan du bestämmer banan. En träningsbana behöver inte fylla en tävlingsplan — det viktiga är att avstånden mellan hindren blir rimliga för det du vill träna. Rita hellre färre hinder med genomtänkta avstånd än att tränga in fler hinder på för liten yta.",
      },
      {
        type: "ul",
        items: [
          "Mät planens längd och bredd, och markera pelare, väggar och annat som stjäl yta.",
          "Reservera alltid säkerhetsmarginal runt planens kanter — särskilt bakom hopphinder i hundens riktning.",
          "Kontrollera underlaget: halt eller ojämnt underlag ändrar vad som är ett säkert avstånd.",
        ],
      },
      { type: "h2", text: "Avstånd som hunden hinner läsa" },
      {
        type: "p",
        text: "Mellan två hinder ska hunden hinna landa, samla sig och läsa nästa hinder. Exakta avstånd beror på hinderkombination, hundens storlek och fart. En bra referens är tävlingsreglerna: i svenska agilitytävlingar ska avståndet mellan hindren vara 6–8 meter mätt som hundens väg, med minst 1 meter till bankanten. Testa flödet på ritningen först: i banplaneraren ritas hundens linje automatiskt genom hindren, avstånden visas längs linjen och du ser direkt om ett upplägg blir onödigt tvärt.",
      },
      {
        type: "callout",
        text: "Produktanalys: Vår erfarenhet är att de flesta säkerhetsproblem i träningsbanor uppstår vid hopphinder i snäva vinklar direkt efter kontaktfält eller tunnel. Bygg hellre in ett extra hopphinder på rak linje för att ge hunden fart och riktning innan svåra moment.",
      },
      { type: "h2", text: "Tänk på var föraren ska vara" },
      {
        type: "p",
        text: "En bana som ser fin ut på pappret kan vara omöjlig att hantera i verkligheten. Fråga dig för varje sekvens: var står jag när hunden tar hindret, och hinner jag dit utan att springa i hundens linje? I träning är det ofta smartare att planera stationära positioner än att försöka hinna med allt.",
      },
      { type: "h2", text: "Bygg upp svårigheten i steg" },
      {
        type: "p",
        text: "Rita gärna tre varianter av samma upplägg: en rak grundbana, en variant med ett handlingmoment och en tredje där momentet kombineras med distansarbete. Då kan träningsgruppen träna samma tema på olika nivåer utan att bygga om. I [banbiblioteket](/banor) finns färdiga banor sorterade på nivå att utgå ifrån.",
      },
      {
        type: "p",
        text: "Vill du fördjupa dig i själva ritandet rekommenderar vi [fem vanliga misstag när du ritar banan](/blogg/fem-vanliga-misstag-banritning) och vår genomgång av [avstånd och vinklar i bandesign](/blogg/avstand-och-vinklar-bandesign).",
      },
    ],
    related: ["fem-vanliga-misstag-banritning", "avstand-och-vinklar-bandesign", "fran-banide-till-traningspass"],
    cta: {
      heading: "Rita din säkra träningsbana",
      text: "Öppna banplaneraren, mät upp din plan i meterskala och testa hundens linje innan du bär ut ett enda hinder.",
      to: "/banplanerare",
      label: "Öppna banplaneraren",
    },
  },
  {
    slug: "hoopers-for-nyborjare",
    title: "Hoopers för nybörjare: hinder, plan och din första bana",
    description:
      "Introduktion till hoopers: sportens grundhinder, hur en hoopersbana skiljer sig från agility och hur du ritar din första bana — steg för steg.",
    category: "Hoopers",
    publishedAt: "2025-11-18",
    updatedAt: "2026-10-05",
    rulesReviewedAt: "2026-10-07",
    rulesSources: [{ label: "SHoK:s regler 2025–2028", url: "https://www.svenskahoopersklubben.se/filarkiv/" }],
    readingMinutes: 6,
    blocks: [
      {
        type: "p",
        text: "Hoopers är en hundsport där hunden springer genom markburna bågar (hoops) i stället för att hoppa över hinder. Sporten har vuxit snabbt i Sverige, inte minst för att den är skonsam och passar hundar och förare i alla åldrar. Här kommer du igång — och när du vill rita din första bana finns ett eget hoopersläge i [banplaneraren](/banplanerare?sport=hoopers).",
      },
      { type: "h2", text: "Sportens grundhinder" },
      {
        type: "ul",
        items: [
          "Hoops — bågar som hunden passerar under. Signaturhindret: banan börjar och slutar alltid med en hoop.",
          "Tunnlar — korta, låga tunnlar som hunden springer igenom.",
          "Tunnor (barrels) — hunden rundar tunnan i anvisad riktning.",
          "Staket/grindar — hunden passerar bakom eller runt staketet.",
          "Dirigeringsområdet — rutan som föraren styr från, ofta på avstånd från hindren.",
        ],
      },
      {
        type: "p",
        text: "Eftersom hunden aldrig hoppar blir bandesignen i hoopers mer fråga om riktning, linjer och förarens positionering än om hopsprång och landningar. Det gör sporten utmärkt för unga hundar, seniorer och ekipage som vill träna distansarbete.",
      },
      { type: "h2", text: "Så skiljer sig en hoopersbana från agility" },
      {
        type: "p",
        text: "En agilitybana bygger mycket kring hoppteknik: ansats, landning och utgångsvinkel. I hoopers handlar allt om flyt. Hindren är låga, så utmaningen ligger i att hunden ska hålla linjen mellan hoops som kan stå långt ifrån varandra, ofta med föraren på distans. När du ritar ska du därför tänka extra på synliga linjer — hunden ska kunna se nästa hoop tidigt.",
      },
      {
        type: "callout",
        text: "Sedan 1 november 2025 är hoopers en officiell hundsport inom SKK, och reglerna i Sverige sätts av Svenska Hoopersklubben (SHoK). Internationellt finns FCI:s hoopersregler, som skiljer sig på flera punkter. Den här artikeln är en översiktlig introduktion, inte en regelsammanfattning — läs alltid det aktuella regelverket innan tävling.",
      },
      { type: "h2", text: "Rita din första hoopersbana" },
      {
        type: "p",
        text: "Börja enkelt: fem till åtta hoops på en plan, i ett mjukt flyt utan tvära kast. Placera ut dem i banplaneraren, titta på banlinjen som ritas upp och fråga dig var du som förare ska stå. När grundflytet sitter kan du lägga till en tunnel eller ett moment där hunden ska jobba på distans. Vår artikel om [avstånd och vinklar](/blogg/avstand-och-vinklar-bandesign) gäller i hoopers också — logiken är densamma även om hindren är annorlunda.",
      },
      {
        type: "p",
        text: "Vill du ha en färdig startpunkt finns hoopersbanor i [banbiblioteket](/banor), och bland [delade banor](/delade-banor) hittar du upplägg som andra förare tränat på.",
      },
    ],
    related: ["avstand-och-vinklar-bandesign", "regelverk-agility-hoopers-sverige", "dela-banan-med-traningsgruppen"],
    cta: {
      heading: "Rita din första hoopersbana",
      text: "Banplaneraren har ett eget hoopersläge med rätt hinderpalett och planstorlekar. Byt sport med ett klick — gratis och utan konto.",
      to: "/banplanerare?sport=hoopers",
      label: "Öppna i hoopersläge",
    },
  },
  {
    slug: "avstand-och-vinklar-bandesign",
    title: "Avstånd och vinklar: grunderna i bra bandesign",
    description:
      "Varför hinderavstånd och ingångsvinklar avgör om en bana flyter — och hur du tränar ögat att se det på ritningen innan hunden springer.",
    category: "Banbyggande",
    publishedAt: "2025-12-02",
    updatedAt: "2026-01-20",
    readingMinutes: 7,
    blocks: [
      {
        type: "p",
        text: "Skillnaden mellan en bana som flyter och en bana som känns hackig är sällan hindren i sig — det är avstånden och vinklarna mellan dem. Det här är den viktigaste färdigheten att träna om du vill bli bra på bandesign, oavsett sport.",
      },
      { type: "h2", text: "Avstånd handlar om tid, inte bara meter" },
      {
        type: "p",
        text: "För hunden är ett hinderavstånd egentligen en tidsfråga: hinner den landa, läsa och förbereda nästa moment? Samma avstånd i meter kan kännas generöst på ett rakt spår och pressande i en vinkel. Därför ska du alltid bedöma avstånd i sitt sammanhang — vad hände före, och vad väntar efter?",
      },
      {
        type: "ul",
        items: [
          "Raka spår tål kortare avstånd — hunden är redan i rörelsens riktning.",
          "Efter kontaktfält och tunnlar behöver hunden ofta mer utrymme för att hitta nästa hinder.",
          "Ju större fart, desto längre broms- och läsavstånd behövs inför ett skarpt moment.",
        ],
      },
      { type: "h2", text: "Ingångsvinkeln styr allt efter" },
      {
        type: "p",
        text: "Hur hunden kommer in i ett hinder avgör var den landar och vilken linje som är naturlig ut. En tvär ingång till ett hopphinder ger en tvär landning — och plötsligt blir det avstånd som såg bra ut på pappret för kort i verkligheten. Rita därför alltid banlinjen, inte bara hinderpositionerna.",
      },
      {
        type: "p",
        text: "I [banplaneraren](/banplanerare) ritas hundens linje automatiskt genom hindren i nummerordning. Det är det snabbaste sättet att träna ögat: flytta ett hinder en halvmeter, se linjen ändras, och fråga dig om den nya linjen är något du skulle vilja springa som hund.",
      },
      {
        type: "callout",
        text: "Produktanalys: När vi granskat banor i vårt kvalitetsarbete är den vanligaste orsaken till konstiga linjer inte dåliga hinderidéer utan att två var för sig rimliga avstånd kombinerats till en sekvens som saknar andrum. Lämna alltid minst ett avsnitt där hunden får öppna upp steget.",
      },
      { type: "h2", text: "Ett enkelt träningspass för ögat" },
      {
        type: "p",
        text: "Ta en bana du gillar — till exempel från [banbiblioteket](/banor) — och rita om den med medvetet förändrade avstånd. Vad händer med linjen om du drar isär hinder 3 och 4? Vad händer om du vrider ingången till tunneln? Tio minuter av den här leken lär dig mer om bandesign än timmar av passivt tittande.",
      },
      {
        type: "p",
        text: "Läs gärna vidare om [säkra träningsbanor](/blogg/bygga-saker-traningsbana-agility) och om [vanliga ritmisstag](/blogg/fem-vanliga-misstag-banritning) för fler konkreta exempel.",
      },
    ],
    related: ["bygga-saker-traningsbana-agility", "fem-vanliga-misstag-banritning", "hoopers-for-nyborjare"],
    cta: {
      heading: "Se banlinjen medan du ritar",
      text: "Banplaneraren ritar hundens linje live och räknar ut banlängden direkt. Testa ett färdigt upplägg i klass 2-nivå och lek med avstånden.",
      to: "/banplanerare?template=sv_agility_2_handling_01",
      label: "Öppna exempelbanan",
    },
  },
  {
    slug: "regelverk-agility-hoopers-sverige",
    title: "Agilityregler 2027 och regler för hoopers",
    description:
      "Nya agilityregler gäller från 1 januari 2027: lägre hopphöjder, 7–9 meter mellan hindren och ny gräns för Extra large. Se även reglerna för hoopers.",
    category: "Regler",
    publishedAt: "2025-12-16",
    updatedAt: "2026-12-18",
    rulesReviewedAt: "2026-12-18",
    rulesSources: [{ label: "SAgiK:s agilityregler 2022–2026", url: "https://agilityklubben.se/wp-content/uploads/2026/03/REGLER_AGILITY-_TAVLINGAR_2022_2026-1.pdf" }, { label: "SAgiK:s agilityregler 2027–2031", url: "https://agilityklubben.se/wp-content/uploads/2026/11/Agilityregler-2027-2031-1.pdf" }, { label: "SAgiK:s anvisningar om inofficiella tävlingar 2027", url: "https://agilityklubben.se/wp-content/uploads/2026/12/Anvisningar-om-inofficiella-tavlingar-2027.pdf" }, { label: "SAgiK:s nollklassregler", url: "https://agilityklubben.se/agilityutovare/tavla/nollklass/" }, { label: "SAgiK:s mätintyg", url: "https://agilityklubben.se/agilityutovare/tavla/matintyg/" }, { label: "SHoK:s regler 2025–2028", url: "https://www.svenskahoopersklubben.se/filarkiv/" }],
    readingMinutes: 6,
    blocks: [
      {
        type: "callout",
        text: "Det här är en översikt, inte det officiella regelverket. Kontrollera alltid mot reglerna hos SAgiK och SHoK innan du tävlar eller dömer.",
      },
      { type: "h2", text: "Vad ändras i agilityreglerna 2027?" },
      {
        type: "p",
        text: "Svenska Agilityklubbens nya tävlingsregler gäller från 1 januari 2027 till och med 31 december 2031. Det här skiljer dem från reglerna för 2022–2026:",
      },
      {
        type: "ul",
        items: [
          "Hopphöjd: klass 2 får samma höjder som klass 1. Extra large hoppar 45–50 cm i klass 1 och 2 och 50–55 cm i klass 3. Tidigare var det 50–55 cm i klass 1 och 50–60 cm i klass 2 och 3.",
          "Extra large: gränsen blir 48 cm i mankhöjd. Tidigare var den 43 cm. Mäter hunden 48–49,99 cm väljer föraren mellan large och extra large.",
          "Uppflyttning till klass 3: ett felfritt lopp räknas om hunden är bland de 15 procent bästa av alla startande. Tidigare var det 10 procent. Det krävs tre sådana resultat, precis som förut.",
          "Avstånd mellan hinder: 7–9 meter rakt mellan två följdhinder. Tidigare var det 6–8 meter längs hundens väg. Före första och efter sista hindret ska det fortfarande vara minst 6 meter längs hundens väg till banans gräns.",
          "Fart: reglerna anger nu riktmärken på 3,0 m/s i klass 1, 3,6 m/s i klass 2 och 4,1 m/s i klass 3. Domaren får justera med 0,3 m/s åt båda håll.",
        ],
      },
      {
        type: "p",
        text: "En bana på 180 meter vid 3,6 m/s ger 50 sekunders referenstid. Maxtiden är dubbelt så lång, här 100 sekunder.",
      },
      { type: "h2", text: "Extra large under 48 cm och Nollklass 2027" },
      {
        type: "p",
        text: "Enligt §2.1 är XL från 2027 tillåten från 48 cm; hundar från 43 till under 48 cm tillhör L enligt huvudregeln. Hundar från 48 till under 50 cm kan välja L eller XL. Vi har inte hittat ett publicerat övergångsbesked för hundar under 48 cm som redan tävlat i XL. Kontrollera mätintyg och tävlingsstorlek med SAgiK/Agida före start. AgilityManager ändrar inte sparade hundprofiler eller meriter automatiskt.",
      },
      {
        type: "p",
        text: "Nollklass är inofficiell och regleras separat. SAgiK:s nollklassida anger maxhöjderna 10, 20, 30, 40 och 50 cm (XS–XL), med 15 cm för muren i XS, och knyter dem till de lägsta officiella hopphöjderna. Eftersom XL:s lägsta klass 1-höjd blir 45 cm från 2027 är 45 cm ett försiktigt preliminärt planeringstak. Nollklassidan anger fortfarande uttryckligen 50 cm; vi har inte hittat ett särskilt besked från SAgiK som bekräftar 45 cm i Nollklass 2027. Kontrollera med SAgiK före tävling. Nollklass har inga tidsfel eller placeringar, och en inmätt hund kan välja lägre men inte högre höjd än sin storleksgrupp.",
      },
      { type: "h2", text: "Vem sätter reglerna?" },
      {
        type: "p",
        text: "I Sverige administreras agility inom Svenska Kennelklubbens (SKK) paraply, med Svenska Agilityklubben (SAgiK) som verksamhetsklubb. Reglerna för 2022–2026 gäller till och med 31 december 2026. Båda utgåvorna finns länkade ovan. Sedan 1 november 2025 är hoopers en officiell hundsport inom SKK med Svenska Hoopersklubben (SHoK) som ansvarig klubb; reglerna (2025-11-01–2028-10-31) publiceras på svenskahoopersklubben.se.",
      },
      {
        type: "p",
        text: "Utöver det nationella finns internationella regelverk — FCI:s agility- och hoopersregler som gäller på internationella tävlingar. Vilket regelverk som gäller avgörs av arrangören och tävlingsformen, så läs alltid inbjudan.",
      },
      { type: "h2", text: "Så är klassystemen uppbyggda — i stora drag" },
      {
        type: "p",
        text: "Båda sporterna använder progressionssystem där ekipage kvalificerar sig uppåt med meriter. I svensk agility finns klass 1–3 i både agility och hopp, lagklasser samt Nollklass som inofficiell startklass. Hoopers (SHoK) har startklass och klass 1–3. Detaljerna — antal meriter, domarkrav, dispensregler — skiljer sig åt och uppdateras över tid.",
      },
      {
        type: "p",
        text: "För träningsbanor spelar klassystemet roll på ett sätt: nivåerna styr vilken typ av moment och vilken svårighetsgrad som är rimlig att träna. Därför är banorna i vårt [banbibliotek](/banor) märkta efter nivå, så att du kan träna på upplägg som matchar var du befinner dig.",
      },
      { type: "h2", text: "Vad betyder det här när du ritar banor?" },
      {
        type: "p",
        text: "Banplaneraren har en förhandskontroll mot SAgiK:s agilityregler, Nollklassen, SHoK och FCI hoopers: hinderavstånd enligt vald utgåva, antal hinder, start och mål, tillåtna hinder per klass och avstånd till bankanten. För 2027 är mätpunkterna vid bland annat tunnlar och kontakthinder preliminära. Kontrollera måtten mot reglerna inför tävling — det är alltid du som banbyggare som ansvarar för att ett upplägg följer de regler som gäller för ditt syfte.",
      },
      {
        type: "ul",
        items: [
          "Träningsbanor: anpassa fritt efter hund, nivå och yta — se vår guide om [säkra träningsbanor](/blogg/bygga-saker-traningsbana-agility).",
          "Tävlingsliknande upplägg: välj klassmall i planeraren och dubbelkolla mått, hinderkrav och säkerhetsavstånd mot aktuellt regelverk hos SAgiK respektive SHoK.",
          "Osäker? Fråga en domare i klubben. Det är billigare än att bygga om en plan.",
        ],
      },
    ],
    related: ["bygga-saker-traningsbana-agility", "hoopers-for-nyborjare", "fran-banide-till-traningspass"],
    cta: {
      heading: "Börja från en regelkontrollerad bana",
      text: "Banbibliotekets banor klarar planerarens regelkontroll för sin klass — en trygg startpunkt att bygga vidare på.",
      to: "/banor",
      label: "Utforska banbiblioteket",
    },
  },
  {
    slug: "fem-vanliga-misstag-banritning",
    title: "Fem vanliga misstag när du ritar banan — och hur du undviker dem",
    description:
      "De fem vanligaste felen i hemritade agilitybanor: för täta hinder, glömda förarlinjer, saknad säkerhetsmarginal, fel nivå och otestade flöden.",
    category: "Banbyggande",
    publishedAt: "2026-01-06",
    updatedAt: "2026-01-20",
    readingMinutes: 5,
    blocks: [
      {
        type: "p",
        text: "De flesta träningsbanor som inte fungerar i praktiken faller på samma fem saker. Den goda nyheten: alla fem syns på ritningen, långt innan du burit ut ett enda hinder.",
      },
      { type: "h2", text: "1. För många hinder på för liten yta" },
      {
        type: "p",
        text: "Det vanligaste felet med marginal. En fullsatt tävlingsbana kan vara inspirerande, men på en mindre träningsyta blir samma antal hinder bara trångt. Färre hinder med bättre avstånd tränar samma färdigheter — och ger hunden plats att springa. Läs mer i vår genomgång av [avstånd och vinklar](/blogg/avstand-och-vinklar-bandesign).",
      },
      { type: "h2", text: "2. Ingen tanke på förarens linje" },
      {
        type: "p",
        text: "Ritar du bara hundens väg har du ritat halva banan. För varje sekvens: var ska du stå, och korsar du hundens linje för att komma dit? I träning är det ofta smartare att designa för en stationär förare än att kräva sprint mellan varje moment.",
      },
      { type: "h2", text: "3. Säkerhetsmarginalen ritas aldrig" },
      {
        type: "p",
        text: "Hopp mot en vägg, kontaktfält nära planens kant eller tunnelutgångar som pekar mot hinderställningar är klassiker som upptäcks först på plats. Markera alltid planens begränsningar på ritningen och lämna marginal bakom hopphinder i hundens riktning. Vår guide till [säkra träningsbanor](/blogg/bygga-saker-traningsbana-agility) tar det från början.",
      },
      { type: "h2", text: "4. Rätt bana, fel nivå" },
      {
        type: "p",
        text: "Ett snyggt handlingmoment för ett erfaret ekipage kan vara omöjligt — eller farligt — för en unghund. Rita alltid med mottagaren i åtanke, och gör gärna två svårighetsgrader av samma tema. Banbibliotekets banor är nivåmärkta för att göra det enkelt.",
      },
      { type: "h2", text: "5. Flödet testas aldrig före bygget" },
      {
        type: "p",
        text: "En ritning kan se logisk ut men springas hackigt. Lösningen är att testa linjen innan bygget: i [banplaneraren](/banplanerare) ritas hundens linje automatiskt, så du ser direkt om sekvensen flyter eller om något hinder behöver flyttas en halvmeter. Det är mycket billigare att flytta ett hinder på skärmen än på planen.",
      },
      {
        type: "p",
        text: "Vill du öva ögat på färdigt material? Bland [delade banor](/delade-banor) finns upplägg från andra förare att analysera och bygga vidare på.",
      },
    ],
    related: ["avstand-och-vinklar-bandesign", "bygga-saker-traningsbana-agility", "dela-banan-med-traningsgruppen"],
    cta: {
      heading: "Testa flödet innan du bygger",
      text: "Öppna en färdig nybörjarbana i planeraren, studera banlinjen och flytta ett hinder — se direkt vad som händer med flödet.",
      to: "/banplanerare?template=sv_hopp_1_flow_01",
      label: "Prova med en mallbana",
    },
  },
  {
    slug: "fran-banide-till-traningspass",
    title: "Planera ett agilitypass: från banidé till en övning du kan följa upp",
    description: "Planera ditt nästa agilitypass med en tydlig träningsfråga, en enkel skiss och en utskrivbar mall. Se ett fiktivt exempel från plan till uppföljning.",
    category: "Träning",
    publishedAt: "2026-01-13",
    updatedAt: "2026-12-07",
    readingMinutes: 8,
    blocks: [
      {
        type: "p",
        text: "Börja med en fråga som du kan besvara efter träningen. Rita sedan den minsta sekvens som behövs, bestäm vad du ska titta efter och skriv i förväg när du ska förenkla. Efter passet räcker det att spara tre rader: vad du gjorde, vad du såg och vad du vill prova nästa gång. Du behöver inte bygga en hel bana för att få ett användbart svar."
      },
      {
        type: "p",
        text: "Ett konkret exempel: ”Hinner jag välja min väg före markeringen när jag startar från den här platsen?” är lättare att undersöka än ”Vi behöver bli bättre på handling”. Den första frågan hjälper dig att avgöra vad som ska finnas på ritningen, vad du behöver kontrollera på planen och om du faktiskt fick den information du ville ha. Det handlar om ett träningsunderlag, inte om att bedöma hunden eller konstruera en officiell tävlingsbana."
      },
      {
        type: "h2",
        text: "1. Skriv passets fråga innan du ritar"
      },
      {
        type: "p",
        text: "Välj något du själv kan beskriva utan att behöva tolka vad hunden tänkte. Det kan vara var du tog ditt första steg, om du hann stå på den plats du valt eller när du tittade mot nästa punkt på din väg. Om frågan rör hundens väg, notera det du faktiskt såg: vilken sida hunden passerade på eller var den vände. Skriv inte ”jag var otydlig” eller ”hunden ville inte” som om du visste orsaken."
      },
      {
        type: "p",
        text: "Testa den här meningen: ”Jag vill se om ___ när ___.” Fyll i en synlig handling eller händelse först och ett avgränsat läge sist. ”Jag vill se om jag hinner förbi konen före nästa sväng när jag börjar nära planens mitt” innehåller en plats, en handling och en punkt där du kan observera den. Om du behöver flera meningar för att beskriva frågan, välj den del som gör störst skillnad för vilket upplägg du ritar."
      },
      {
        type: "p",
        text: "Skriv också vad du inte ska undersöka i dag. Om du vill jämföra dina egna startpunkter behöver du inte samtidigt pröva ny hinderordning, ny tajmning och en annan belöningsplacering. Parkera idéerna på en separat rad. Då kan du ta med dem till nästa pass utan att försöka reda ut alla på en gång."
      },
      {
        type: "h2",
        text: "2. Rita en kort sekvens och markera förarens väg"
      },
      {
        type: "p",
        text: "Öppna [banplaneraren](/banplanerare) om du vill rita digitalt. Ett papper fungerar också. Rita bara den del av planen som behövs och skriv ut vad som är utan betydelse för uppgiften. En enkel skiss kan innehålla en referenspunkt, din väg genom en kort passage och en tydlig plats att avbryta övningen på. Lägg till hinder först när de behövs för frågan och upplägget är lämpligt för ekipaget och platsen."
      },
      {
        type: "p",
        text: "Gör skillnad på hindrens placering och hur du tänker förflytta dig. Rita förarens linje med en annan färg eller penntyp, och sätt ett kryss där du vill observera ditt eget agerande. Skriv en gångriktning med ord och pilar. Fråga någon som inte har ritat: ”Var börjar jag? Var tittar du? När är vi klara med just den här uppgiften?” Om frågorna kräver en muntlig genomgång varje gång kan ritningen förenklas."
      },
      {
        type: "p",
        text: "En skiss är inte ett bevis för att utrymmet faktiskt räcker. Kontrollera hur platsen ser ut den dagen, hur den tänkta vägen möter kanter och utrustning och var människor eller andra hundar väntar. Gå igenom förarlinjen utan hund om det kan göras på ett lämpligt sätt. Håll inte fast vid ritningen om uppställningen eller platsen inte motsvarar planen. [Guiden om säkra träningsbanor](/blogg/bygga-saker-traningsbana-agility) behandlar själva bygget mer ingående. Be instruktören på plats om hjälp om du är osäker på uppställning eller svårighetsgrad."
      },
      {
        type: "h2",
        text: "3. Gör ett grundalternativ och ett enklare alternativ"
      },
      {
        type: "p",
        text: "Grundalternativet är den version som svarar på din fråga. Det enklare alternativet ska gå att välja utan ett nytt planeringsmöte. Skriv till exempel ”gå sträckan själv längs den inplanerade vägen” eller ”övningen slutar före den del som vi inte har förberett”. Alternativen handlar om hur passet kan genomföras den dagen, inte om fasta nivåer som föraren eller hunden måste klara."
      },
      {
        type: "p",
        text: "Bestäm också vad som får ändras utan att frågan byts ut. I ett upplägg om förarens startplats kan du markera två tänkta startpunkter på kartan. Om du väljer att jämföra dem, låt de övriga relevanta delarna av skissen vara kvar. Om du behöver flytta utrustning eller ändra uppgiften av praktiska skäl, gör det först och skriv att upplägget ändrades. Säkerhet och lämplighet på plats är skäl att ändra, inte störande variabler som ska lämnas orörda."
      },
      {
        type: "p",
        text: "Ha en uttrycklig punkt där ni väljer att avstå. På en delad träningsyta kan det vara att den planerade vägen korsar en passage som behöver vara öppen. På en annan plats kan ni upptäcka att hindret inte går att ställa upp som ni hade tänkt. Avstå hellre från den versionen än att improvisera fram en motsvarighet och kalla den samma övning. Ibland svarar en genomgång utan hund på hela frågan."
      },
      {
        type: "h2",
        text: "4. Genomför det ni bestämt och notera vad som händer"
      },
      {
        type: "p",
        text: "Börja med att högt säga vad som ska observeras. Om någon hjälper dig räcker det med en sak: ”Säg vilken sida av markeringen jag var på när jag tog första steget mot nästa punkt.” Hjälparen behöver inte ge en hel genomgång medan du tränar. Om du är ensam kan du skriva en kort rad när du har lämnat träningsytan. Gissa inte om något du inte kunde se. ”Såg inte” är en observation om underlaget, inte ett misslyckande."
      },
      {
        type: "p",
        text: "Gör skillnad på att genomföra planen och att fylla hela tiden ni har bokat. Passet behöver inte fortsätta för att en ruta står tom. Ekipagets förutsättningar och instruktörens bedömning avgör vad som är lämpligt. Om ni ändrar något under passet, skriv när det skedde och vad som byttes. Det gör anteckningen användbar även om den ursprungliga frågan inte gick att besvara."
      },
      {
        type: "p",
        text: "Ett enkelt format är ”planerat”, ”genomfört” och ”sett”. I den första rutan står vad du ville testa. I den andra står vad ni faktiskt gjorde. I den tredje står vad du eller medhjälparen såg. Spara tolkningen till sist. En förflyttning som stämde i en situation säger ännu inget om vad som händer i nästa miljö, med en annan sekvens eller för ett annat ekipage."
      },
      {
        type: "h2",
        text: "Exempel: ett träningspass med två startpunkter"
      },
      {
        type: "p",
        text: "Det här är ett påhittat exempel på planering, inte en instruktion att bygga en viss sekvens. Föraren Kim vill undersöka om en planerad förarväg ger tillräckligt med tid för att själv nå en vald observationspunkt. Kim markerar ”start A”, ”start B” och ”observationspunkt” på sin enkla skiss. Två dragna linjer visar var vägarna möts. Den del av passet som rör hunden bestäms på plats tillsammans med instruktören."
      },
      {
        type: "p",
        text: "Först går Kim båda vägarna själv. Hjälparen märker att vägen från start A går nära platsen där nästa ekipage väntar. De flyttar inte väntplatsen och försöker inte få A att fungera. De skriver ”start A prövades endast till fots, valdes bort på grund av väntplatsen”. Nu finns det inte längre underlag att jämföra A och B under samma förhållanden. Däremot finns ett tydligt skäl att nästa gång rita med väntplatsen från början."
      },
      {
        type: "p",
        text: "I version B skriver hjälparen ”Kim nådde observationspunkten före den markering vi bestämt” vid en genomgång och ”jag såg inte var Kim var” nästa gång. Det räcker att anteckna båda. Slutsatsen blir inte att B alltid är bättre, utan att den gick att använda den här dagen och att hjälparen behöver stå annorlunda nästa gång. Nästa pass kan börja med den frågan i stället för en helt ny bana."
      },
      {
        type: "p",
        text: "Om ni är flera som vill använda samma del av planen, skilj det gemensamma bygget från varje ekipages träningsfråga. En person kan titta på sin egen väg medan en annan använder ett annat, överenskommet upplägg på samma yta. För samordningen före passet finns [guiden om gemensamt banpass med olika träningsmål](/blogg/olika-traningsmal-samma-banpass). Skicka inte flera omärkta kopior av en karta; skriv vilket datum den hör till och vilken version som faktiskt ska användas."
      },
      {
        type: "h2",
        text: "Träningsövning eller tävlingsbana? Håll isär underlagen"
      },
      {
        type: "p",
        text: "En kort träningsövning är vald för att undersöka eller öva något, och exempel och nivåer på den här sidan är inga tävlingsmått. De anger inte vilka avstånd, hinder eller villkor en arrangör ska använda. Möter ni ett moment som ska efterlikna tävling kan ni skriva vilken tävlingssituation ni avser, men ni behöver ändå bedöma om den är lämplig som träning."
      },
      {
        type: "p",
        text: "För officiell tävling ska arrangören använda det regelverk som gäller för tävlingsdagen och kontrollera eventuella särskilda bestämmelser för sitt arrangemang. Svenska Agilityklubben publicerar både [reglerna som gäller till och med 31 december 2026](https://agilityklubben.se/wp-content/uploads/2026/03/REGLER_AGILITY-_TAVLINGAR_2022_2026-1.pdf) och [utgåvan för 2027–2031](https://agilityklubben.se/wp-content/uploads/2026/11/Agilityregler-2027-2031-1.pdf). Kontrollera aktuell version via [klubbens officiella regelsida](https://agilityklubben.se/arrangor/regelverk/regler/) innan du använder en sparad ritning för ett arrangemang. Ett verktyg eller en utskriven övningsmall ersätter inte den kontrollen."
      },
      {
        type: "h2",
        text: "Utskriftsmall: ett agilitypass på en sida"
      },
      {
        type: "p",
        text: "Kopiera rutan eller skriv av den på baksidan av din banritning. Lämna tomt det som inte är relevant. Skriv inte in privata uppgifter om deltagare i en fil som hela gruppen har åtkomst till."
      },
      {
        type: "ul",
        items: [
          "Datum, plats, ritningsversion: ______",
          "Dagens fråga: Jag vill se om … när …: ______",
          "Det här lämnar jag till ett annat pass: ______",
          "Grundalternativ: start, observation och avslut: ______",
          "Enklare alternativ, eller genomgång utan hund: ______",
          "Det här gör att jag förenklar eller avstår: ______",
          "Behöver kontrolleras på plats. Vem frågar jag?: ______",
          "Vad jag faktiskt gjorde: ______",
          "Vad jag faktiskt såg. Skriv ”såg inte” om det behövs: ______",
          "Vad jag vill behålla eller ändra nästa gång: ______"
        ]
      },
      {
        type: "p",
        text: "Spara mallen ihop med rätt karta. Om du bara sparar kartan kommer det inte nödvändigtvis att framgå vilken av två liknande passager ni använde eller varför ni valde bort ett alternativ. Döp exempelvis underlagen till datum plus fråga, och sätt en versionsmarkering på ritningen som matchar anteckningen. Om ni använder en länk, kontrollera att mottagaren verkligen öppnar den version ni vill arbeta med. [Så delar du banan med träningsgruppen](/blogg/dela-banan-med-traningsgruppen) beskriver delningen för dig som använder AgilityManager."
      },
      {
        type: "p",
        text: "När du tar fram nästa pass, läs den sista raden först. Om den säger ”kontrollera var jag tittar innan jag väljer väg”, börja där. Om den säger ”vyn från hjälparens plats fungerade inte”, ändra observationsplatsen innan du ändrar träningsuppgiften. Målet är att kunna återanvända det som gav en tydlig observation, inte att upprepa allt som stod i en tidigare plan. [Öppna banplaneraren](/banplanerare) när du har valt nästa fråga och rita bara det som behövs för att besvara den."
      }
    ],
    related: [
      "bygga-saker-traningsbana-agility",
      "olika-traningsmal-samma-banpass",
      "dela-banan-med-traningsgruppen"
    ],
    cta: {
      heading: "Rita ditt nästa agilitypass",
      text: "Välj en fråga att undersöka och rita bara den del av planen du behöver.",
      to: "/banplanerare",
      label: "Öppna banplaneraren"
    }
  },
  {
    slug: "dela-banan-med-traningsgruppen",
    title: "Så delar du banan med träningsgruppen — från ritning till plan",
    description:
      "Guide till att dela agility- och hoopersbanor: delningslänkar, publika banor i communityn, bildexport till chatten och hur mottagaren bygger vidare.",
    category: "Verktyg",
    publishedAt: "2026-01-20",
    updatedAt: "2026-01-20",
    readingMinutes: 4,
    blocks: [
      {
        type: "p",
        text: "En bana som bara finns på din egen skärm gör halva jobbet. När hela träningsgruppen kan se ritningen i förväg byggs banan snabbare, alla vet vilket tema ni tränar och färre hinder ställs fel. Så här fungerar delningen i AgilityManager.",
      },
      { type: "h2", text: "Tre sätt att dela" },
      {
        type: "ul",
        items: [
          "Delningslänk — mottagaren öppnar banan direkt i sin egen banplanerare och kan bygga vidare på den.",
          "Bildexport — ladda ner bankartan som PNG och släpp den i gruppens chatt som byggunderlag.",
          "Publik delning — lägg banan i [delade banor](/delade-banor) så att andra förare kan hitta, betygsätta och kommentera den.",
        ],
      },
      { type: "h2", text: "Vad behöver mottagaren?" },
      {
        type: "p",
        text: "Inget konto. Länken öppnar banan i webbläsaren, och den som vill ändra något sparar sin egen kopia. Det gör delningen lika enkel i en Facebook-grupp som i klubbens mejlutskick.",
      },
      { type: "h2", text: "Bra vanor vid delning" },
      {
        type: "p",
        text: "Döp banan tydligt — tema och nivå i namnet sparar frågor i efterhand (”Inkläder klass 2, 30×20” slår ”Bana v3”). Kontrollera flödet en sista gång med banlinjen innan du skickar, och berätta gärna i gruppen vad upplägget är tänkt att träna. Vår artikel om att [planera träningspasset](/blogg/fran-banide-till-traningspass) har en komplett checklista.",
      },
      {
        type: "p",
        text: "Letar du inspiration i stället? I [banbiblioteket](/banor) finns nivåmärkta banor för agility och hoopers, och under [delade banor](/delade-banor) ser du vad andra förare tränar på just nu.",
      },
    ],
    related: ["fran-banide-till-traningspass", "hoopers-for-nyborjare", "fem-vanliga-misstag-banritning"],
    cta: {
      heading: "Rita, dela, spring",
      text: "Rita banan i banplaneraren, exportera bilden till chatten eller dela länken — gruppen öppnar den utan konto.",
      to: "/banplanerare",
      label: "Öppna banplaneraren",
    },
  },
];

const resources = articleResources.articles as Record<string, { heading: string; paragraphs: string[] }>;

/** Reviewed next steps are part of the article in both React and static HTML. */
export const ARTICLES: BlogArticle[] = BASE_ARTICLES.map((article): BlogArticle => {
  const resource = resources[article.slug];
  if (!resource) return article;
  return {
    ...article,
    updatedAt: article.updatedAt > articleResources.updatedAt ? article.updatedAt : articleResources.updatedAt,
    readingMinutes: article.readingMinutes + 1,
    blocks: [
      ...article.blocks,
      { type: "h2", text: resource.heading },
      ...resource.paragraphs.map((text): ArticleBlock => ({ type: "p", text })),
    ],
  };
});

export const getArticle = (slug: string) => ARTICLES.find((a) => a.slug === slug);
