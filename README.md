# Scrutatio Online — Bijbel lezen met kruisverwijzingen

Een **statische website / PWA** voor het lezen van de Nederlandse Katholieke Bijbel
(Willibrordvertaling 1975) met kruisverwijzingen. Er is **geen backend nodig**:
alle data is statische JSON die direct door de browser wordt geladen.

De app is bedoeld om **naast een fysieke Bijbel** te gebruiken tijdens de scrutatio:
niet om te lezen, maar om kruisverwijzingen te vinden bij verzen die je interesseert.
De kernloop is **vers → kruisverwijzingen → naar verwante verzen**.

Dit project was oorspronkelijk een Go API met daarnaast een Svelte-frontend. Omdat
alle data statisch is (embedded JSON), is de Go backend volledig geschrapt en in
de frontend geïntegreerd.

## Projectstructuur

```
frontend/
  public/data/            # Alle statische data (lazy geladen)
    books.json            # Boekenlijst (id, naam, volgorde)
    books/*.json          # Volledige tekst per boek
    verse-index.json      # Welke verzen per boek/hoofdstuk bestaan (zie hieronder)
    jb/                   # Kruisverwijzingen (Jeruzalem Bijbel 1966)
      index.json          # Engelse afkorting -> kruisverwijzingsbestand
      book-mapping.json   # Engelse afkorting -> Nederlands boek-id
      *.json              # Kruisverwijzingen per boek
  src/
    App.svelte            # Hoofdapplicatie
    lib/bibleData.js      # Data-aanroepen + tekst-opschoning (cleanVerseText)
```

Kruisverwijzingen komen uitsluitend uit de Jeruzalem Bijbel (1966) extractie onder
`public/data/jb/`. De oudere OpenBible-bron (`public/data/crossref/`) staat nog in
de repo ter referentie maar wordt niet meer geladen.

De `cleanVerseText`-logica (HTML-entities decoderen, voetnoot/`<abbr>`-markers en
tags strippen, whitespace normaliseren) die vroeger in Go zat, is nu een exacte
port in `frontend/src/lib/bibleData.js`. Een `<br />` of regeleinde is een
**woordscheiding** en wordt door één spatie vervangen (dichtregels plakten anders aan
elkaar).

## Kruisverwijzingen: alleen wat bestaat

De JB 1966 is via OCR uit de paginamarges gehaald en bevat daardoor verwijzingen naar
hoofdstukken en verzen die niet bestaan (~13%). `data/verse-index.json` legt per
boek/hoofdstuk vast welke verzen er écht zijn; `getCrossRefsForChapter` laat een
verwijzing vallen als het geannoteerde vers, het doelvers (of het einde van een bereik)
niet bestaat, of als de verwijzing naar het eigen vers wijst. Zo toont de app nooit een
dode link — en zodra de extractie verbeterd en opnieuw gedraaid is, komen de goede
verwijzingen vanzelf terug.

`verse-index.json` wordt gegenereerd uit `books/*.json`:

```bash
cd frontend
npm run build:verse-index      # hergenereer na een wijziging in books/*.json
```

`src/lib/dataIntegrity.test.js` controleert in CI dat de index exact met de boeken
overeenkomt.

## Lokaal draaien

```bash
cd frontend
npm install          # eerste keer alleen
npm run dev          # dev-server op http://localhost:5173
```

## End-to-end test

```bash
cd frontend
npx playwright install chromium   # eenmalig: browser downloaden
npm run test:e2e                  # bouwt de app, serveert dist/ en test in Chromium
```

De test (`e2e/smoke.spec.js`, Playwright) draait tegen de echte productie-build
met de echte data, in een desktop- én telefoonviewport, en dekt de kernloop:
vers aantikken -> kruisverwijzingen -> naar een verwant vers -> terug via het
navigatiepad, plus de scrutatio-sessie en een deep link. De test faalt ook op
console-fouten, uncaught exceptions en HTTP >= 400, dus een ontbrekend
databestand of een gesloopte navigatie wordt meteen zichtbaar.

## Productie-build

```bash
cd frontend
npm run build        # schrijft naar dist/ (inclusief data)
npm run preview      # lokaal de productie-build bekijken
```

## Hosting

Omdat het een pure statische site is, kan deze overal draaien waar statische
bestanden gehost worden.

### GitHub Pages (standaard setup)

De repo bevat een workflow (`.github/workflows/deploy-pages.yml`) die bij elke
push naar `main` de frontend bouwt en naar GitHub Pages deployt.

Eénmalig instellen (Settings → Pages → Build and deployment):
- **Source:** "GitHub Actions" (niet "Deploy from a branch").

Daarna staat de app op `https://<user>.github.io/bijbel-scrutineren/`. De build
gebruikt een relatief `base`, dus hij werkt ook op een root-domein of met een
custom domain via `Settings → Pages → Custom domain`.

> Let op: de data is ~90 MB. Dat is prima voor bovenstaande hosts, maar houd er
> rekening mee dat de eerste keer laden per boek groot is (de app laadt boeken
> en kruisverwijzingen **lazy** en cachet ze daarna in de PWA/service worker).

## PWA

De app is een installable Progressive Web App (via `vite-plugin-pwa`):
- Statische JSON onder `/data/` wordt na het eerste bezoek gecached (CacheFirst),
  zodat bijbeltekst offline leesbaar is.
- Eventuele data-updates vereisen een SW-versiebump (workbox precache).

Op iOS: open de site in Safari en kies **Deel → Zet op beginscherm**. De app start
dan schermvullend (meta-tags en `manifest.json` staan in `index.html`), zonder
App Store en zonder native wrapper.

## Up-to-date houden & validatie (CI)

Geautomatiseerde dependency-updates kunnen de app breken; daarom is er een
test- en CI-laag:

- **Tests** (`cd frontend && npm run test`, Vitest + jsdom):
  - `src/lib/bibleData.test.js` — unit-tests voor de kernlogica
    (`cleanVerseText`, hoofdstuk-laden, kruisverwijzings-mapping).
  - `src/lib/dataIntegrity.test.js` — controleert dat de statische JSON onder
    `public/data/` onderling consistent is (elk boek heeft een bestand, alle
    verzen in bereik, elke kruisverwijzing heeft een geldige Engelse→Nederlandse
    mapping). Vangt beschadigde of onvolledige data-updates.
- **CI** (`.github/workflows/ci.yml`) — draait `npm ci`, `npm run test` en
  `npm run build` op elke **PR** en op pushes naar `main`, plus de
  Playwright-e2e-smoketest (`e2e/smoke.spec.js`) in de job `e2e`. Een gebroken
  dependency-update wordt hier rood en kan niet mergen.
- **Dependabot** (`.github/dependabot.yml`) — opent wekelijks PR's voor
  npm-pakketten en GitHub Actions. De CI-check bepaalt of ze veilig zijn.

> **Aanbeveling:** stel een branch protection rule in op `main` die deze
> "test-and-build"-check **vereist** vóór mergen. Dan kan een automatische
> dependency-update (of welke PR dan ook) nooit stilletjes een kapotte app
> naar main/deploy brengen.

## Technologie

- **Frontend:** Svelte, Vite, vite-plugin-pwa
- **Data:** statische JSON (Willibrordvertaling 1975 + Jeruzalem Bijbel 1966 kruisverwijzingen)
- **Native wrapper:** geen. De app is een PWA; op iOS gebruik je "Zet op beginscherm"
  (Safari). De Capacitor-wrapper en `frontend/ios/` zijn verwijderd omdat ze alleen
  voor een App Store-build dienden. Mocht dat ooit nodig zijn, dan kan een wrapper
  opnieuw worden opgezet met `npx cap init` + `npx cap add ios`.
