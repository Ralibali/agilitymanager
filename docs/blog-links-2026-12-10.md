# Bloggens läsvägar och relevanta annonslänkar

## Levererat

Alla 25 befintliga artiklar har fått en egen avslutande del med konkreta nästa
steg och relevanta länkar. Innehållet finns i `src/content/article-resources.json`
och förs in i samma `ARTICLES` som används av React, startsidans artikelkort och
bloggens förhandsrendering. Artikelns uppdateringsdatum och sitemap följer med.

| Inline-länkar i artikeltexten | Före | Tillagda | Efter |
| --- | ---: | ---: | ---: |
| Interna länkar | 64 | 76 | 140 |
| Externa redaktionella länkar | 9 | 14 | 23 |

De 76 nya interna länkarna leder till 25 olika interna adresser. De 14 nya
officiella länkarna leder till sju olika källsidor. Navigation, sidfot, befintliga
CTA-knappar och relaterade artikelkort ingår inte i dessa siffror.

De 57 befintliga länkarna i **Läs vidare** finns nu även i artikelns statiska
HTML. De räknas inte som nya redaktionella länkar.

## Försäkring där läsaren har en försäkringsfråga

Guiderna om första tävlingen och säsongsplanering innehåller frågor om att läsa
hundens försäkringsbrev, förstå självrisken och be bolaget om besked om träning
och tävling. De länkar till SKK:s försäkringsöversikt och sajtens jämförelse.

Varje guide har tre annonslänkar, till Lassie, Petson och Sveland i alfabetisk
ordning. Det ger **sex kontextuella annonslänkar** med två fasta EPI2-placeringar:
`blog-first-competition` och `blog-season-planning`. De använder endast tidigare
verifierade program, annons-ID:n, kanal `2103592373` och hundförsäkringsmål.
Annonsupplysningen visas i början av artikeln och länkarna har
`rel="sponsored noopener noreferrer"` i både React och statisk HTML.

Den generella annonsraden som tidigare låg under alla artiklar har ersatts med
dessa placeringar. Försäkringstexten gör inga påståenden om ersättningsnivå,
tävlingsskydd, rangordning eller pris. Klickmätningen använder den befintliga
samtyckesstyrda transporten; visning gör inga anrop till spårningsdomänerna.

## Fysiska produkter

FirstVets sju förberedda produkter ligger kvar i katalogen med avstängd
publicering och utan spårningslänkar. De ingår inte i länksiffrorna ovan och
visas inte i artiklarna. Kanalens faktiska godkännande och verifierade
produktlänkar behövs innan de kan aktiveras; se
`docs/firstvet-equipment-activation.md`.

## Officiella källsidor

Följande sidor öppnades och kontrollerades den 10 december 2026:

- [SAgiK:s regler](https://agilityklubben.se/arrangor/regelverk/regler/)
- [SAgiK:s guide till Agilitydata](https://agilityklubben.se/agilityutovare/tavla/agilitydata/)
- [SAgiK: säkra hinder](https://agilityklubben.se/agilityutovare/tavla/sakra-hinder-gemensamt-ansvar/)
- [SHoK: vad är hoopers?](https://www.svenskahoopersklubben.se/vad-ar-hoopers/)
- [SHoK:s instruktörslista](https://www.svenskahoopersklubben.se/shok-utbildade-instruktorer/)
- [SHoK:s dokumentarkiv](https://www.svenskahoopersklubben.se/filarkiv/)
- [SKK:s översikt om hundförsäkring](https://www.skk.se/aga-hund/halsa-och-skotsel/forsakring/)

## Verifiering

- Tolv fokuserade enhetstester: interna mål, verifierade källdomäner,
  kontextbegränsning, rätt kanal och inaktiva produktannonser.
- ESLint för ändrade kodfiler.
- Full `npm run build`, inklusive faktisk TypeScript-kompilering och prerender.
- Två Playwright-körningar, dator och mobil: annonsmärkning, tre rätt märkta
  partnerlänkar på rätt sidor, fungerande intern navigering, inga passiva
  affiliateanrop och ingen horisontell överströmning.
- Kontroll av samtliga 25 statiska artikel-HTML: alla 76 interna och 14 officiella
  tillägg finns, exakt sex sponsrade länkar i rätt två guider, ett H1 per sida och
  inga publicerade FirstVet-produktlänkar.
