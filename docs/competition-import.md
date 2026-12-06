# Tävlingsimporten

## Fel som hittades den 6 december 2026

De schemalagda importerna körde fortfarande. Databasen hade senaste hämtning den
5 december kl. 05.00 UTC för agility och 05.30 UTC för hoopers. Ett totalt
Firecrawl-avbrott kunde därför inte beläggas.

SHoK-data hade däremot fel orter, dubbla poster och tävlingar med namnet `evID`.
Den gamla parsern delade sidan vid ord i beskrivningen och byggde ID från datum
och ort. Flera tävlingar på samma ort och dag skrev över varandra. Den blandade
också ihop veckodag, rubrik, ort och Javascript med tävlingsdata.

Direkt jämförelse med de offentliga källsidorna gav 191 Agida-tävlingar och 29
SHoK-kort. Nio SHoK-poster saknades i databasen: två startklassposter i januari
och sju separata Sweden Open-poster i maj 2027. Tolv gamla dubletter gick att
matcha entydigt. Antalen är en observation, inte hårdkodade krav.

Källkoden till båda importfunktionerna hade raderats i commit `08aa47dc` vid
ombyggnaden i augusti. De fanns fortfarande i drift men gick inte att granska
eller återinstallera från aktuell main. De är nu återställda i repot.

En separat behörighetsmiss upptäcktes vid kontroll av den driftsatta kalendern.
Importen hade lyckats med 191 Agida- och 29 SHoK-tävlingar, men ett publikt
REST-anrop gav 191 respektive 0 rader. Hoopers-tabellens RLS-policy tillät bara
inloggade användare att läsa. Ett HTTP 200 med tom lista var därför inte ett
bevis på att källan saknade tävlingar.

## Hur importen fungerar

- Agida: <https://agilitydata.se/taevlingar/>. Antalet lästa tabellrader måste
  stämma med sidans eget antal. Fel datum, saknade kolumner eller trasig rad
  stoppar hela importen. Flera delar av samma tävling får samma tävlings-ID.
- SHoK: <https://shoktavling.se/?page=kalender>. Hela HTML-dokumentet, avslutad
  kalenderbehållare och sidans läge för alla tävlingar måste finnas. Endast faktiska tävlingskort
  läses. Flera tävlingar samma dag och plats får separata stabila ID:n. Förlängd
  sista anmälningsdag gäller före det överstrukna datumet. `Ansökt` blir inte
  automatiskt öppen anmälan.
- Direkt HTML används först. Om hämtningen eller kontrollen misslyckas kan
  `FIRECRAWL_API_KEY` aktivera en reserv via `POST /v2/scrape`, `rawHtml`,
  `onlyMainContent: false` och `maxAge: 0`. Ingen språkmodell eller fri
  markdown används för att hitta tävlingar. Se
  <https://docs.firecrawl.dev/advanced-scraping-guide>.
- Firecrawl 401, 402 och 429 ger tydliga fel. Ett HTTP 200 utan giltig,
  fullständig tävlingsdata räknas inte som lyckad import.
- Bara serverns schemalagda anrop och verifierad admin får köra importen.
  Publika Supabase-nycklar ger ingen importbehörighet.

## Bevara data och gamla länkar

`apply_competition_snapshot` är en transaktion. Den validerar alla poster och
skriver sedan hela resultatet. Ett fel rullar tillbaka både ändringar och
arkivering. Tomma svar, dubblett-ID, fel källa, gammal snapshot eller ett stort
oväntat tapp i antal avvisas. Den hämtade snapshoten får vara högst 30 minuter
gammal och får inte skriva över en nyare körning.

`source_active` är en mjuk markering. Inga tävlingsrader raderas. Bara rader
från den exakta officiella källan, inom snapshotens datumspann, får bli
inaktiva. Andra källor, historik och datum utanför spannet berörs inte.
Återfunna tävlingar återaktiveras.

Entydiga SHoK-matchningar behåller befintliga `competition_id` och UUID.
Gamla dubletter får rättade uppgifter men döljs i huvudkalendern. De ligger
kvar för sparade favoriter och publicerade detaljlänkar. Oklara matchningar
slås inte samman. Detaljsidor anger när en post inte finns i aktuell kalender;
det betyder inte att tävlingen är inställd.

Klienten hämtar nu alla sidor och tar med pågående flerdagarstävlingar, med
svenskt datum. Fel i en källa kastas till UI:t; de visas inte som en tom eller
komplett kalender. `fetchedAt` följer med till visningen.

Favoriter slås upp separat med sina sparade ID:n. Även passerade och arkiverade
poster följer med. SHoK-påminnelser använder också `competition_id`; den gamla
funktionen försökte slå upp de sparade text-ID:na i databasens UUID-kolumn.
Påminnelser hoppar över arkiverade poster och avbryter före utskick vid läsfel.
Den befintliga schemanyckeln och kontrollen av tillåtna pushadresser är kvar.

## Offentlig åtkomst till SHoK

`20261206004000_public_shok_calendar.sql` lägger till en SELECT-policy för
`anon`, begränsad till exakt `https://shoktavling.se/?page=kalender`.
Kontaktperson och kontaktmail hämtas från den offentliga källsidan. Tabellen
innehåller tävlings- och importfält, inga konton eller ägar-ID:n; `extra_info`
var tomt på samtliga officiella rader vid kontrollen.

Policyn tillåter också läsning av tidigare och arkiverade officiella poster,
så att sparade favoriter och detaljlänkar fungerar. Kalenderns frågor väljer
fortfarande bara aktuella, aktiva tävlingar. Andra källor och saknad källadress
ger ingen läsrätt för `anon`. Befintlig policy för inloggade användare behålls.
Migrationen ändrar inga tabellbehörigheter och ger ingen skrivrätt; befintlig
RLS fortsätter att blockera publika INSERT-, UPDATE- och DELETE-operationer.

## Ordning vid driftsättning

1. Kör `20261206003000_restore_competition_import.sql`. Den lägger till kolumner,
   importstatus och skyddad RPC. Den ändrar inte befintliga cron-kommandon.
   Kör därefter `20261206004000_public_shok_calendar.sql` för den officiella
   kalenderns publika läsregel. Båda ska registreras i migrationshistoriken.
2. Deploya `scrape-competitions`, `scrape-hoopers-competitions` och
   `send-competition-push`, inklusive
   `_shared`-filerna. JWT-kontrollen i gateway är avstängd eftersom funktionerna
   själva verifierar admin eller serverns särskilda nyckel.
3. Kör `scripts/configure-competition-import-cron.sql` för att byta befintliga
   dagsjobb till en egen Vault-nyckel. Schemat är oförändrat: 05.00 respektive
   05.30 UTC. Den återställda funktionen accepterar även befintlig skyddad
   cron-autentisering under övergången.
4. Kör en import per källa och kontrollera `competition_import_status` samt
   källans och kalenderns antal. Ett lyckat `cron.job_run_details` bevisar bara
   att SQL-anropet kördes; kontrollera själva HTTP-svaret och importstatusen.
   Läs dessutom kalendern via REST med enbart den publika nyckeln och utan
   användarsession. Båda sporterna ska vara synliga även för `anon`.
5. Publicera frontend först när kolumnerna finns. De nya frågorna filtrerar på
   `source_active`; utan migration kommer de att visa ett hämtningsfel.

Om funktionerna inte kan deployas ska den delen redovisas som kvarstående.
En manuell rättning av databasen ersätter inte en fungerande daglig import.

## Verifiering

```sh
npx vitest run src/lib/competitionData.test.ts src/lib/competitionSaved.test.ts supabase/functions/_shared/competition-import.test.ts supabase/functions/_shared/competition-push-target.test.ts --maxWorkers=1
node scripts/verify-competition-import-db.mjs
deno check --node-modules-dir=none --no-config --no-lock supabase/functions/scrape-competitions/index.ts supabase/functions/scrape-hoopers-competitions/index.ts supabase/functions/send-competition-push/index.ts
```

Edge-kontrollen använder Denos globala npm-cache. Repots `package.json` får
annars Deno att leta i frontendens manuellt installerade `node_modules`, där
edgepaketet `web-push` inte finns. Flaggorna håller kontrollen fristående från
frontendens installation och skapar ingen separat låsfil i projektroten.
Alla tre funktionerna typkontrolleras fortfarande. Se
<https://docs.deno.com/runtime/fundamentals/node/#control-node_modules>.

SQL-testet kör verklig Postgres via PGlite. Det testar transaktioner, bevarade
ID:n, skydd för andra källor, entydiga alias, återaktivering, upprepade körningar,
gammal data, stort tapp och nekad skrivning för `anon`/`authenticated`.
Det återskapar också den tomma Hoopers-listan före den publika läspolicyn,
och testar därefter faktisk RLS som `anon`: officiella kommande, passerade och
arkiverade poster går att läsa, andra källor döljs, INSERT nekas och
UPDATE/DELETE ändrar inga rader trots befintliga tabellbehörigheter.

Läs aktuell källdata utan databasändringar (Node 22.18+):

```sh
node --experimental-strip-types scripts/check-competition-import.mjs
```

För ett granskningsunderlag kan `--output-dir /tmp/competition-review` anges.
En fil med befintliga publika identitetsfält kan lämnas med
`--existing-hoopers /tmp/existing-hoopers.json` för att visa vilka ID:n som
återanvänds. Skriptet gör aldrig databasändringar.

Driftkontroll utan hemligheter:

```sql
SELECT * FROM public.competition_import_status ORDER BY source;
SELECT count(*), max(fetched_at) FROM public.competitions WHERE source_active;
SELECT count(*), max(fetched_at) FROM public.hoopers_competitions WHERE source_active;
SELECT jobid, jobname, schedule, active FROM cron.job
WHERE jobname IN ('scrape-competitions-daily', 'scrape-hoopers-competitions-daily');
```
