# AgilityManager: fakta för publika sidor och söksvar

Kontrollerat mot koden 2026-12-10. Basversion: `15917b1ae6bfa2062c321138e811ba249cbba0f6`.
Kodkontrollen bevisar inte att senaste versionen är publicerad eller att externa tävlingsuppgifter är aktuella.

## Verifierat i koden

| Uppgift | Underlag |
| --- | --- |
| Kanonisk webbplats: `https://agilitymanager.se` | [Origin och metadata](../../src/lib/firstByteSeo.ts) |
| Banplaneraren är gratis och kan användas för agility och hoopers. | [Prissidan](../../src/pages/GratisPage.tsx), [planeraren](../../src/pages/PlannerPage.tsx) |
| Rita, exportera och skapa en vanlig delningslänk kräver ingen banprofil. Banan kodas i länken. | `shareUrl_` och `openShare` i [planeraren](../../src/pages/PlannerPage.tsx) |
| Att spara på en profil eller publicera i communityn kräver en gratis banprofil. Detta är ett annat val än vanlig länkdelning. | `openSaveShare` i [planeraren](../../src/pages/PlannerPage.tsx), [dialogen för profilsparande](../../src/features/planner-social/SaveShareDialog.tsx) |
| Utkast sparas lokalt i webbläsaren. Detta är inte ett löfte om kontosynk eller återställning efter rensad webbläsarlagring. | [Planeraren](../../src/pages/PlannerPage.tsx) |
| Någon betalnivå säljs inte på den aktuella prissidan. Framtida Premium är inte en beställningsbar produkt där. | [Prissidan](../../src/pages/GratisPage.tsx) |
| Tävlingskalender, banbibliotek och guider har egna publika adresser. | [Publika routes](../../src/lib/routes.ts) |

## Frågor och befintliga vägar vidare

| Besökarens fråga | Sida och nästa steg |
| --- | --- |
| Finns en gratis svensk banplanerare? | `/priser` → `/banplanerare`. |
| Måste vår träningsgrupp skapa konto för att dela? | Vanlig länkdelning kräver inget konto. Välj profilsparande om banan ska hanteras på en banprofil. |
| Kan vi börja från en färdig bana? | `/banor` → den valda mallen i planeraren. |
| Vilka tävlingar kan vi anmäla till? | `/tavlingar` → tävlingsdetalj → arrangörens källa. Bekräfta villkor och sista anmälningsdag där. |

## Rättning 2026-12-10

Prissidans tidigare formulering gjorde banprofilen till ett krav för all delning. Den stämde inte med `openShare`, som skapar länken utan profilkontroll. Synlig text, FAQ och [gemensam metadata/ingress](../../src/lib/pageSeo.ts) skiljer nu vanlig länkdelning från profilsparande och publicering i communityn.

Tävlingssidorna har separata öppna förslag i [PR 74](https://github.com/Ralibali/agilitymanager/pull/74) och [PR 75](https://github.com/Ralibali/agilitymanager/pull/75). Den här ändringen ändrar inte tävlingsdata eller regelverk.

## Nästa datapunkt

Följ besök från `/priser` till planeraren och använd befintliga produkthändelser, bland annat `course_shared`, för att se om besökaren kommer vidare. Läs [analysunderlaget](../analytics-ga4.md) och [händelsehjälparen](../../src/lib/analytics.ts) före en ny mätning. Jämför samma tidsperioder och skilj registrering från faktisk användning. Inga privata användaruppgifter eller trafikrapporter hör hemma i detta dokument.
