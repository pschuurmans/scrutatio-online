import { test, expect } from '@playwright/test'

// End-to-end smoke test voor Scrutatio Online. Draait tegen de echte build
// (`vite preview`) met de echte statische data, in zowel desktop- als
// telefoon-viewport (zie playwright.config.js).
//
// Het dekt de kernloop van de app — vers -> kruisverwijzing -> verwant vers ->
// terug — plus de sessie-lijst en een deep link. Elke test faalt ook op
// console-fouten, uncaught exceptions en HTTP >= 400, zodat een kapot
// databestand of een dependency-bump die de app sloopt CI rood maakt. De
// unit-tests (vitest) dekken de logica; deze test bewijst dat de app in een
// echte browser nog werkt.

let consoleErrors
let badResponses

test.beforeEach(async ({ page }) => {
  consoleErrors = []
  badResponses = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => consoleErrors.push(`uncaught: ${err.message}`))
  page.on('response', (res) => {
    if (res.status() >= 400) badResponses.push(`${res.status()} ${res.url()}`)
  })
})

test.afterEach(() => {
  expect(consoleErrors, 'console-/page-fouten').toEqual([])
  expect(badResponses, 'HTTP-status >= 400').toEqual([])
})

// De bottom sheet met kruisverwijzingen (de sessie-panel is een tweede
// .bottom-sheet, vandaar de rol-selector).
function sheet(page) {
  return page.getByRole('dialog', { name: 'Kruisverwijzingen' })
}

async function startReading(page) {
  await page.goto('/')
  await expect(page.locator('.intro-content h1')).toHaveText('Scrutatio Online')
  await page.getByRole('button', { name: 'Begin met lezen' }).click()
  await expect(page.locator('.chapter-header h2')).toHaveText('Genesis - Hoofdstuk 1')
  await expect(page.locator('#verse-1')).toBeVisible()
}

async function openVerse(page, verse) {
  await page.locator(`#verse-${verse}`).click()
  await expect(sheet(page)).toHaveClass(/open/)
}

async function closeSheet(page) {
  await sheet(page).locator('.closebtn').click()
  await expect(sheet(page)).not.toHaveClass(/open/)
}

test('intro start in Genesis 1 en toont de bijbeltekst', async ({ page }) => {
  await startReading(page)
  await expect(page).toHaveURL(/#genesis\/1$/)
  await expect(page.locator('#verse-1')).toContainText('In het begin schiep God')
  await expect(page.locator('.verse-paragraph .verse-container')).toHaveCount(31)
})

test('kernloop: vers -> kruisverwijzing -> doelvers -> terug', async ({ page }) => {
  await startReading(page)
  await openVerse(page, 1)

  await expect(sheet(page).locator('.vs-label')).toHaveText('Genesis 1:1')
  await expect(sheet(page).locator('.vs-text')).toContainText('In het begin schiep God')
  expect(await sheet(page).locator('.refrow').count()).toBeGreaterThan(0)

  // Genesis 1:1 verwijst naar Kolossenzen 1:15-17.
  await sheet(page).locator('.refrow', { hasText: 'Kolossenzen 1:15' }).first().click()

  await expect(page).toHaveURL(/#kolossenzen\/1\/15$/)
  const target = page.locator('#verse-15')
  await expect(target).toBeVisible()
  await expect(target).toHaveClass(/highlighted/)

  // Het navigatiepad onthoudt waar we vandaan komen.
  const crumbs = page.locator('.trail-crumb')
  await expect(crumbs).toHaveCount(2)
  await expect(crumbs.first()).toHaveText('Genesis 1:1')
  await expect(crumbs.last()).toHaveText('Kolossenzen 1:15')

  // De terug-knop brengt je weer bij het bronvers.
  await page.getByRole('button', { name: 'Terug naar vorig vers' }).click()
  await expect(page).toHaveURL(/#genesis\/1\/1$/)
  await expect(page.locator('#verse-1')).toHaveClass(/highlighted/)
})

test('elke getoonde kruisverwijzing wijst naar een vers dat bestaat', async ({ page }) => {
  // De marges van de Jerusalem Bible zijn OCR; de app hoort alleen
  // verwijzingen te tonen waarvan het doelvers echt in de tekst staat. Een
  // verwijzing naar een niet-bestaand hoofdstuk/vers zou hier opvallen als een
  // lege hoofdstukweergave zonder gemarkeerd vers.
  await startReading(page)
  await openVerse(page, 1)

  const total = await sheet(page).locator('.refrow').count()
  expect(total).toBeGreaterThan(0)

  for (let i = 0; i < total; i++) {
    if (!(await sheet(page).evaluate((el) => el.classList.contains('open')))) {
      await openVerse(page, 1)
    }
    const label = await sheet(page).locator('.refrow').nth(i).locator('.reftitle').innerText()
    await sheet(page).locator('.refrow').nth(i).click()

    // Het doelvers moet bestaan: het is zichtbaar en gemarkeerd.
    await expect(
      page.locator('.verse-container.highlighted'),
      `doelvers van "${label}"`,
    ).toBeVisible()

    // Terug naar Genesis 1:1 via het navigatiepad, klaar voor de volgende.
    await page.getByRole('button', { name: 'Genesis 1:1', exact: true }).click()
    await expect(page.locator('#verse-1')).toBeVisible()
  }
})

test('sessie telt aangeraakte verzen en toont ze', async ({ page }) => {
  await startReading(page)

  await openVerse(page, 1)
  await closeSheet(page)
  await openVerse(page, 3)
  await closeSheet(page)

  const fab = page.locator('.fab')
  await expect(fab).toBeVisible()
  await expect(fab.locator('.cnt')).toHaveText('2')

  await fab.click()
  const rows = page.locator('.sessrow')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('Genesis 1:1')
  await expect(rows.last()).toContainText('Genesis 1:3')
})

test('deep link opent het hoofdstuk uit de URL', async ({ page }) => {
  await page.goto('/#genesis/2/3')
  await expect(page.locator('.chapter-header h2')).toHaveText('Genesis - Hoofdstuk 2')
  await expect(page.locator('#verse-3')).toBeVisible()
})

// Het kruimelpad moet de nieuwste stap zelf in beeld zetten: op een telefoon is
// er geen ruimte voor het hele pad, en dan wil je niet eerst naar rechts vegen.
test('kruimelpad toont de nieuwste stap zonder vegen', async ({ page, viewport }) => {
  // Alleen op telefoonbreedte is het pad breder dan het scherm; op desktop past
  // alles en valt er niets te scrollen.
  test.skip(!viewport || viewport.width > 600, 'alleen relevant op telefoonbreedte')
  await startReading(page)
  // Stap 1 vanaf vers 1, daarna nog twee stappen diep via het gemarkeerde vers.
  await openVerse(page, 1)
  await sheet(page).locator('.refrow').first().click()
  await expect(sheet(page)).not.toHaveClass(/open/)
  for (let i = 0; i < 2; i++) {
    // Pak een vers met een verwijzing-chip, zodat er zeker iets te klikken is.
    await page.locator('.verse-container:has(.ref-count)').first().click()
    await expect(sheet(page)).toHaveClass(/open/)
    await sheet(page).locator('.refrow').first().click()
    await expect(sheet(page)).not.toHaveClass(/open/)
  }

  const crumbs = await page.locator('.trail-crumb').count()
  expect(crumbs, 'pad te kort om te kunnen scrollen').toBeGreaterThanOrEqual(3)
  const fits = await page.evaluate(() => {
    const box = document.querySelector('.trail-crumbs')
    const last = document.querySelector('.trail-crumb.last')
    if (!box || !last) return null
    const b = box.getBoundingClientRect()
    const l = last.getBoundingClientRect()
    return {
      scrollable: box.scrollWidth > box.clientWidth,
      atRightEdge: Math.abs(box.scrollLeft - (box.scrollWidth - box.clientWidth)) <= 2,
      fullyVisible: l.left >= b.left - 1 && l.right <= b.right + 1,
    }
  })
  expect(fits.scrollable, 'testopstelling heeft een scrollbaar pad nodig').toBe(true)
  expect(fits.atRightEdge, 'pad staat niet op het einde').toBe(true)
  expect(fits.fullyVisible, 'nieuwste crumb valt deels buiten beeld').toBe(true)
})

// Scherm aan houden (Screen Wake Lock): automatisch, geen knop. Headless
// Chromium weigert de echte wake lock, dus we zetten een nep-API neer en
// controleren dat de app hem bij het openen aanvraagt, vrijgeeft als de pagina
// naar de achtergrond gaat en opnieuw aanvraagt bij terugkomst.
test('scherm blijft automatisch aan, ook na een bezoek aan de achtergrond', async ({ page }) => {
  await page.addInitScript(() => {
    window.__wake = { requests: 0, released: 0 };
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        async request() {
          window.__wake.requests += 1;
          const listeners = [];
          const sentinel = {
            released: false,
            addEventListener(name, fn) {
              listeners.push([name, fn]);
            },
            release() {
              sentinel.released = true;
              window.__wake.released += 1;
              for (const [name, fn] of listeners) if (name === 'release') fn();
              return Promise.resolve();
            },
            // De browser laat de lock zelf los als de pagina verborgen raakt.
            systemRelease() {
              for (const [name, fn] of listeners) if (name === 'release') fn();
            },
          };
          window.__sentinel = sentinel;
          return sentinel;
        },
      },
    });
  })

  await startReading(page)
  // Geen knop meer, en de lock staat meteen aan.
  await expect(page.locator('.wake-button')).toHaveCount(0)
  expect(await page.evaluate(() => window.__wake.requests)).toBe(1)

  // Terug in beeld: opnieuw aanvragen, want de browser heeft hem vrijgegeven.
  await page.evaluate(() => {
    window.__sentinel.systemRelease();
    document.dispatchEvent(new Event('visibilitychange'));
  })
  expect(await page.evaluate(() => window.__wake.requests)).toBe(2)
})

// Deep link: het juiste hoofdstuk opent én het vers zelf wordt gemarkeerd en in
// beeld gebracht (kruimelpad-logica zet de locatie in één keer neer).
test('deep link markeert ook het vers zelf', async ({ page }) => {
  await page.goto('/#genesis/2/3')
  await expect(page.locator('.chapter-header h2')).toHaveText('Genesis - Hoofdstuk 2')
  await expect(page.locator('#verse-3')).toHaveClass(/highlighted/)
  await expect(page.locator('.trail-crumb')).toHaveCount(1)
  await expect(page.locator('.trail-crumb')).toHaveText('Genesis 2:3')
})

// De terug-veeg/knop van het systeem hoort hetzelfde te doen als de terug-knop
// in het kruimelpad: één stap terug, en het pad blijft kloppen met het scherm.
test('systeem-terug gaat één stap terug en houdt het pad in lijn', async ({ page }) => {
  await startReading(page)
  await openVerse(page, 1)
  await sheet(page).locator('.refrow', { hasText: 'Kolossenzen 1:15' }).first().click()
  await expect(page).toHaveURL(/#kolossenzen\/1\/15$/)
  await expect(page.locator('.trail-crumb')).toHaveCount(2)

  await page.goBack()

  await expect(page).toHaveURL(/#genesis\/1\/1$/)
  await expect(page.locator('.trail-crumb')).toHaveCount(1)
  await expect(page.locator('.trail-crumb')).toHaveText('Genesis 1:1')
  await expect(page.locator('#verse-1')).toHaveClass(/highlighted/)
})

