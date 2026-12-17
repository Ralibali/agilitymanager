# FirstVet: sju förberedda annonsprodukter

## Faktiskt läge den 10 december 2026

Adtraction visar **Not applied** för FirstVet-programmet `1615741776` på
AgilityManagers kanal `2103592373`. Kanalen kan ansöka (`appliable=true`).
Hönsgårdens godkännande gäller dess egen kanal och används inte här.

`src/content/affiliate-equipment.ts` innehåller sju produkter som verifierats i
FirstVets produktfeed `374`. Katalogen är typad och kontrolleras av
`npm run affiliate:check`, som också körs före `npm run build`. Status är
`approval-required`, `approved=false` och `publicPlacementEnabled=false`.
Samtliga `trackingUrl` är `null`. Det finns inga publicerade produktannonser,
inga påhittade spårningslänkar och ingen tom butikssida.

| Produkt | SKU | Planerad placering |
| --- | --- | --- |
| Agility hopphinder | 24310 | Guiden om att bygga en säker träningsbana |
| Agility hoppring | 24316 | Guiden om att bygga en säker träningsbana |
| Agility slalompinnar, 12-pack | 24308 | Guiden om att bygga en säker träningsbana |
| Agilitytunnel, 40 × 200 cm | 17159 | Guiden om att bygga en säker träningsbana |
| Hinderset med koner | 17157 | Guiden om att bygga en säker träningsbana |
| Bungee repleksak, 34 cm | 30415 | Guiden om att planera ett träningspass |
| Bungee repleksak, 66 cm | 30416 | Guiden om att planera ett träningspass |

De exakta produktadresserna och korta svenska beskrivningarna finns i katalogen.
Produkterna är inte bedömda som tävlingsgodkänd utrustning. Katalogen innehåller
inga pris-, lager-, säkerhets- eller resultatgarantier. Mått och användning måste
fortsatt stämma med butikens produktinformation.

## Ansökningstext – förberedd, inte skickad

> Hej! Vi vill ansluta AgilityManager, https://agilitymanager.se, till FirstVets
> partnerprogram. Sajten hjälper hundägare och instruktörer att planera träning
> och tävling i agility och hoopers, med banplanerare, tävlingskalender och
> redaktionella guider.
>
> Vi vill använda tydligt annonsmärkta produktlänkar i relevanta guider om
> träningsutrustning och belöning. Vi har förberett ett litet urval ur er
> produktfeed: hopphinder, hoppring, slalom, tunnel, koner och repleksaker.
> Urvalet anpassas till innehållet, med högst tre produkter per placering och
> utan påståenden om tävlingsgodkännande eller garanterade resultat.
>
> Avsedd kanal är AgilityManager, kanal-ID 2103592373. Vi använder endast
> spårningslänkar som har skapats för den kanalen efter ert godkännande. Den
> planerade exponeringen är på webbplatsens innehållssidor. Tack för att ni
> granskar vår ansökan!

## Efter ett faktiskt godkännande

1. Bekräfta **Approved** för just kanal `2103592373` och läs aktuella
   programregler. Spara godkännandedatum separat från produktkontrolldatum.
2. Hämta varje produkt igen från feed `374` och skapa dess Adtraction-länk för
   denna kanal. Behåll butikens exakta variantparametrar. Använd aldrig en länk
   från Hönsgården och byt inte kanal-ID för hand.
3. Kontrollera nya länkars spårningsdomän, annons-ID, kanal, SKU, feed och
   destination. Lägg dem i samma godkännande- och valideringsflöde som övriga
   partners. Ett enstaka `approved=true` räcker inte för publicering.
4. Använd befintlig kort-/länkstil på de två planerade artikelsidorna. Visa högst
   tre relevanta produkter och håll banplaneraren fri från produktannonser.
   Länka med texten **Se produkt och pris hos FirstVet**, utan lagrade priser
   eller lagersaldon. Dölj hela blocket om det saknar godkända produkter.
5. Lägg en tydlig annonsupplysning högst upp i den berörda artikeln och märk
   produktblocket. Använd `rel="sponsored noopener noreferrer"`. Uppdatera
   artikelns prerender samtidigt så att statisk HTML och React visar samma
   godkända produkter och märkning.
6. Återanvänd samtyckesstyrd klickmätning med fasta produkt-/placerings-ID:n.
   Ladda inga spårningspixlar. Kontrollera mobilvy och att vanliga läs- och
   träningsflöden fungerar när produktblocket inte visas.

FirstVets regler tillåter innehållssidor och appar. De förbjuder betald
direktlänkning och sökannonser; Google Shopping kräver separat godkännande.
E-postutskick har ett särskilt förhandsgranskningskrav och ingår inte i denna
plan. Använd inte rabattkoder hämtade från kundutskick. Läs alltid de aktuella
reglerna igen vid aktivering.

Källor: Adtractions kanalspecifika programstatus, programregler och produktfeed
kontrollerade 2026-12-10 samt de exakta FirstVet-produktadresserna i katalogen.
