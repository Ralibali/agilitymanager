# AgilityManager

Sajten agilitymanager.se i React, Vite och TypeScript. Agility och hoopers på svenska. `README.md` beskriver banplaneraren och de andra delarna.

## Arbeta så här

- Läs öppna PR:er som rör samma sida. Har någon redan börjat, fortsätt där.
- Skriv vad användaren ska kunna göra när ändringen är klar. Kör det flödet före ändringen och samma kontroll efter.
- Syns ändringen för användaren, kontrollera den i 390 pixlars bredd och bifoga bilden i PR:en.
- Kör testerna för det du ändrat en gång och hela sviten en gång i slutet: `npm run lint`, `npm test` och `npm run build`. Betalning, databas och utskick kontrollerar du så mycket som behövs. Ändrar du banplaneraren, kör även `npm run test:e2e`.
- Skriv PR:er och svar på svenska.

## Publicering

- agilitymanager.se visar det som Christoffer har publicerat i Lovable. Vercel bygger `main` till agilitymanager.vercel.app, men domänen pekar inte dit (kontrollerat 22 december 2026).
- Kontrollera på agilitymanager.se att ändringen syns. Ett grönt bygge räcker inte.
- Databasändringar och funktioner under `supabase/` följer inte med. Avsluta PR:en med det som ska köras för hand, eller skriv "inget".

## Att veta

- Nya agilityregler gäller från den 1 januari 2027. Skriv vilken utgåva av Svenska Agilityklubbens regler ett mått kommer från.
