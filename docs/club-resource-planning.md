# Klubbplanering: avgränsning, verifiering och aktivering

## Vad ändringen gör

`/klubbplanering` ger befintliga godkända klubbmedlemmar en gemensam vecka med halltider och träningspass. Hallar och utomhusplaner kan ha en, två eller fyra delar. Ett pass kan använda en hel yta eller valda delar, en befintlig klubbgrupp och en sparad bana som redan delas med klubben.

Konfliktregeln kommer från [Aurora Plans `src/lib/planner/data.ts`](https://github.com/Ralibali/bk-ljungsbro-vinterplaneraren-2026-27/blob/main/src/lib/planner/data.ts): överlappande halvöppna tidsintervall och gemensamma fysiska delytor. Fotbollslag, säsongsoptimering och pilotklubbens register följer inte med. SQL avgör om en bokning går igenom; klientens markering hjälper bara användaren att välja tid.

- Samma yta klockan 18–19 och 19–20 är tillåten.
- Två skilda delar klockan 18–19 är tillåtna.
- Hela hallen klockan 18–19 krockar med varje del av hallen under samma tid.
- Annan hall, annan dag och annan klubb är separata resurser.
- Tid lagras som lokalt datum och minuter i Sverige. Veckor börjar måndag. Tiderna är väggklockstider, även dagen då sommartid ändras; det går inte att boka två olika förekomster av samma klockslag under höstens tidsomställning.
- Pass ligger inom en dag, använder femminuterssteg och är högst tolv timmar. 24:00 kan vara sluttid.
- Det finns högst 40 resurser per klubb och högst 200 pass per klubb och dag.

## Befintliga modeller och behörigheter

Ändringen återanvänder `clubs`, `club_members`, `club_groups`, `saved_courses` och `course_club_shares`. Planeringsmigrationen lägger till `club_planning_resources`, `club_planning_sessions` och avgränsade funktioner. Den skapar inga klubbar, medlemskap eller exempel i produktionsdatabasen.

Godkänt medlemskap betyder `club_members.status = 'accepted'`, samma status som den befintliga klubbdelningen använder. En medlem får läsa klubbens vecka och skapa pass. Medlemmen får ändra och ta bort sina egna pass. Klubbens `created_by` får dessutom hantera ytor och andra medlemmars pass, men måste själv ha godkänt medlemskap. Detta använder en befintlig, verifierbar ägarrelation; ingen okänd rollsträng antas ge administratörsrätt.

Klubbgrupper kopplas via `club_groups.club_id`. Instruktörsytans `coaching_groups` har en annan, tokenbaserad identitet utan verifierad klubbkoppling. Ingen sådan koppling gissas i den här ändringen. Skapa och administrera medlemskap/grupper ligger utanför denna bokningsfunktion.

Endast banor med en aktuell `course_club_shares`-relation för klubben går att välja eller hämta. `saved_courses.id` behandlas inte som en publik `planner_courses.id`. Knappen för bankopian hämtar och validerar banan genom den befintliga JSON-importen och öppnar en egen kopia i banplaneraren. Stora kopior kan hämtas som JSON. Det framgår att kopians länk går att vidarebefordra och att kopian inte ändrar klubbens original. Om delningen dras tillbaka döljs namnet och nytt hämtförsök nekas; det historiska passet kan fortfarande redigeras. Ingen klient kan återkalla redan nedladdade kopior.

De nya tabellerna har RLS och inga direkta klientprivilegier. RPC:erna kontrollerar identitet och aktuellt medlemskap på servern. Alla skrivanrop låser samma klubbrad före kontroll av tider och revisioner. Medlemskapsraden och valda grupplänkar skyddas med radlås under skrivningen. Föråldrad revision ger ett fel; en gammal klient kan inte skriva över en ny ändring. Stabilt klientgenererat UUID gör ett identiskt skapa-anrop säkert att försöka igen efter ett osäkert nätverkssvar.

Kontots befintliga dataexport försöker alltid ta med de egna passen, även om planeringens UI stängs med byggflaggan. Om RPC saknas eller misslyckas markeras delen som otillgänglig; övriga delar finns kvar i exporten. Exporten pagineras på servern och fungerar för passförfattaren även efter att klubbmedlemskapet tagits bort. Den ger inte tillgång till andras pass. Om ett konto raderas får dess historiska klubbpass `created_by = null`; klubbansvarig behåller möjlighet att hantera dem. Klubbens radering tar bort resurser och pass. Noteringar är gemensamma inom klubben och bör bara innehålla sådant gruppen behöver för passet.

## Nödvändig rättning av befintligt medlemskap

En separat föregående migration, `20261214211000_guard_club_membership.sql`, stänger en verifierad lucka i de befintliga RLS-policyerna. INSERT krävde bara att `user_id` var det egna kontot; UPDATE tillät samma konto. Utan en serverguard gick det därför att själv sätta `status = accepted` och `role = admin`. Detta skulle även ha öppnat klubbplaneringen för självutnämnda medlemmar.

Guarden kräver `pending/member` för en vanlig egen ansökan. Godkännande och rollbyte kräver klubbskaparen eller en redan godkänd administratör; administratörens medlemsrad låses under åtgärden. Legitima delegerade administratörer behåller sin vanliga administration. Identiteten på ett medlemskap kan inte flyttas till en annan klubb eller användare. Klienter kan inte byta klubbens skapare, ID eller skapandedatum. Skaparen kan registrera sig som första godkända admin. Service-role och verkliga databasadministratörer kan fortfarande utföra granskad drift. Befintliga RLS-policyer och data skrivs inte om.

Det separata regressionstestet återskapar den gamla själveskaleringen med de permissiva policyerna **före** fixen och bevisar att den blockeras **efter** fixen. Det provar också legitim ansökan, godkännande, delegation, självutträde, creator-onboarding och nekade ägarbyten. Vid read-only verifieringen 2026-12-14 fanns en klubb och en enda accepterad admin, som också var klubbens skapare; inga accepterade externa medlemmar eller andra adminposter behövde migreras. Verifiera samma tillitsbas på nytt inför aktivering om medlemsdata har ändrats. Den här migrationen återkallar inte redan existerande medlemskap automatiskt.

## Avgränsning mot öppna PR:er

Bas: `main` vid `ff222c79b7d87561322522b35af48a579bd44470`.

- #55: kurser, kurstillfällen, anmälan, väntelista och manuell betalning. Den här funktionen reserverar en fysisk yta; den registrerar inga deltagare eller betalningar och lägger inte till `/kurser`.
- #49: molnversioner och historik för banplaneraren. Inga ändringar i banplanerarens sparflöden eller genererade Supabase-typer.
- #43: native-app. Ingen ändring av native-entry eller Capacitor.
- #85: butik. Ingen ändring i `src/butik`. Endast additiv route i `App.tsx`; slå ihop den med butikens route utan att ta bort någon sida.

## Lokal verifiering

```sh
npm ci
npm run lint
npm test
node scripts/verify-club-membership-guard.mjs
node scripts/verify-club-planning-db.mjs
CLUB_PLANNING_TEST_DB_URL=postgresql://test:test@127.0.0.1:5432/club_planning_test_local \
  node scripts/verify-club-planning-concurrency.mjs
CLUB_PLANNING_E2E=1 npx playwright test -c playwright.club-planning.config.ts
npx playwright test e2e/club-planning-disabled.e2e.ts
VITE_SUPABASE_URL=https://agilitymanager-e2e.invalid \
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_e2e_fixture \
VITE_CLUB_PLANNING_ENABLED=false npm run build
```

Det vanliga databastestet använder PGlite/PostgreSQL med en minimal kopia av de befintliga tabellernas relevanta kolumner. Det applicerar den riktiga migrationen och testar medlemskap, två klubbar, direkt tabellåtkomst, grupper/banor, tider/delytor, revisioner, identiska återförsök, indraget medlemskap/delning, FK-rensning, egen export och radering.

Samtidighetstestet kräver en **ny, tom lokal PostgreSQL-instans med en testdatabas** vars namn börjar `club_planning_test_`. Skriptet avvisar andra värdar och databasnamn. Det använder flera riktiga anslutningar och observerar låsväntan via `pg_stat_activity` före commit. Det verifierar konkurrerande tider, intilliggande tider, skilda delar, gamla revisioner, klubbisolering och samtidig återkallelse av medlemskap. CI använder en separat PostgreSQL 17-service. Utvecklingsberoendet `pg` behövs bara för dessa tester.

Browserkonfigurationen använder en reserverad `.invalid`-värd. Playwright fångar RPC-anropen och kör dem mot den riktiga migrationen i en tillfällig PGlite-databas. Testet av bankopian öppnar den befintliga banplaneraren och läser den importerade banans namn. Det finns desktop- och mobilprojekt. Autentisering och HTTP-transport är test-fixtures; detta ersätter inte en stagingkontroll av Supabase Auth/PostgREST och faktiska befintliga relationer. Standardkonfigurationen testar också att avstängd funktion inte gör några planeringsanrop.

## Driftstatus och aktivering

Båda migrationerna installerades 2026-12-14 genom Lovables ordinarie migrationsflöde i det befintliga AgilityManager-projektet. Historiken finns i `drizzle/migrations/0000_guard_club_membership.sql` och `0001_club_resource_planning.sql`; de granskade SQL-källorna och regressionstesterna finns också i `supabase/migrations`. Kör inte samma SQL igen som en ny migration. Installationen och de avsedda tabellerna, funktionerna, triggerna, RLS och privilegierna kontrollerades med läsanrop. Inga provklubbar, provmedlemskap eller provbokningar lades till i produktion.

Planeringens UI är nu påslaget som standard när `VITE_CLUB_PLANNING_ENABLED` saknas. Ett uttryckligt `false` stänger ingångarna. Flaggan är en **byggvariabel**: varje ändring kräver ett nytt frontendbygge. Den kräver ingen hemlig klientnyckel.

1. Slutför ordinarie CI på den aktuella PR-versionen, inklusive SQL- och tvåanslutningstesterna, och slå ihop PR:en.
2. Publicera samma granskade version via den befintliga hostingen. Kontrollera den publicerade `/klubbplanering`, navigationslänken och inloggningskravet. SQL-regressionerna och browserflödena använder lokala engångsdatabaser; de är inte bevis på en genomförd bokning med riktiga produktionskonton.
3. Klubbskaparen lägger till sina verkliga hallar/planer. Medlemmarna ser länken under Träning och Mitt AgilityManager. Om RPC saknas eller medlemskap inte är godkänt visas ett tydligt statusläge, aldrig exempeldata.

För en annan, ny miljö måste den befintliga basen verifieras före installation: `clubs(id,created_by,name)`, `club_members(club_id,user_id,status)`, `club_groups(id,club_id,name)`, `saved_courses(id,name,course_data)` och `course_club_shares(course_id,club_id)`. De ursprungliga migrationerna för flera av dessa tabeller saknas i repot. Behåll därför `VITE_CLUB_PLANNING_ENABLED=false` tills **båda** migrationerna har applicerats i ordning och behörigheter har verifierats. Granska hela listan över väntande migrationer; andra PR:ers schemaändringar ska inte följa med av misstag. Kontrollera där med riktiga testkonton en godkänd klubb, konkurrerande tider, annan klubb, gammal revision, återkallat medlemskap, delad bana och egen export.

### Återgång

Bygg och publicera med `VITE_CLUB_PLANNING_ENABLED=false` för att stänga produktingången. Låt tabellerna ligga kvar så att bokningar inte försvinner. Kontots dataexport fortsätter att försöka hämta egna pass. Flaggan styr UI och är inte en serverbehörighet: om skrivanrop också behöver stoppas, återkalla `EXECUTE` på både den publika `club_planning_command(uuid,text,uuid,integer,jsonb)` och dess privata motsvarighet för `authenticated` genom en granskad driftåtgärd. Kör ingen automatisk destruktiv nedmigration. Återställ grant via granskad migration om funktionen öppnas igen.
