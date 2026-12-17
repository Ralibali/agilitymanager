# Juice-referenser för AgilityManager

Genererade den 6 december 2026:

- `juice-agilitymanager.html` — kontoöversikt och tävlingskalender,
  generation `gen_FhrxBp0Db2gox4SuFvWeuKx8`.
- `juice-home.html` — offentlig startsida,
  generation `gen_HagTU9lluMFEncpFvOlUkhz3`.

Referenserna beskriver form, typografi och avstånd. De är inte produktionssidor.
Deras exempelpersoner, hundbilder, tävlingsantal och demoåtgärder används inte
som verklig data i appen. React-sidorna använder befintliga tävlingar, egna
hundprofiler, sparade resultat och banbibliotekets riktiga mallar.

Den interaktiva startsidan följer Juice-generation `gen_t7IZbb11yrCLNsgaQvAXz5wV`.
Den visar banbibliotekets hinderföljd direkt på mobil och öppnar vald övning i planeraren.

## Gemensamma val

- Varmvit bakgrund `#f6f5f0`, skogsgrön `#123e36`, gul accent `#ffda43`.
- Roboto från lokala fontfiler; licens och källa finns under `public/fonts`.
- Tunna kantlinjer, 14 px kort och 12 px knappar.
- Samma navigation på hela sajten och en fokusstyrd mobilmeny.
- Mörkare sekundärtext än i prototypen för läsbarhet på ljusa ytor.
- Synliga fokusmarkeringar och stöd för minskad rörelse.

`src/styles/design-system.css` samlar den gemensamma formen. Startsida,
konto/resultat/träning och kalender har egna avgränsade stilmallar. Banplanerarens
geometri och interaktioner är kvar; färger, typsnitt och gemensamma kontroller
följer samma formspråk.

Webbläsartesterna under `e2e/experience.e2e.ts`, `e2e/competitions.e2e.ts` och
`e2e/results.e2e.ts` kontrollerar navigation, mobilbredd, inloggningsfel,
sparade filter, återförsök, arkiverade favoriter och lokala lagringsfel.
