import { test, expect } from '@playwright/test'

// Het beginscherm moet op elke telefoonmaat meteen de CTA tonen, zonder scrollen.
//
// Waarom dit een eigen test is: de intro is hoger dan het zichtbare deel van een
// telefoon met adresbalk (Chrome op Android laat ongeveer 656 tot 811 px over,
// afhankelijk van de breedte) en met de Android-lettergrootte op 1,15x of hoger
// past hij op geen enkel toestel. De knop zat in het scrollende deel en viel dus
// onder de onderkant van het scherm: je zag hem pas na scrollen, en zonder
// scroll-hint leek hij te ontbreken. Deze test pint de knop vast op de maten die
// in de praktijk faalden (bron viewports: 1440px.com/screen-sizes/android-phones).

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

async function openIntro(page) {
  await page.goto('/')
  await expect(page.locator('.intro-content h1')).toHaveText('Scrutatio Online')
}

// De knop moet volledig binnen het venster staan: geen enkel deel onder de
// onderkant (waar op Android de adresbalk of systeemnavigatie zit).
async function expectCtaInView(page, height) {
  const btn = page.getByRole('button', { name: 'Begin met lezen' })
  await expect(btn).toBeVisible()
  const box = await btn.boundingBox()
  const onderkant = Math.round(box.y + box.height)
  expect(box.y, 'knop begint boven de onderkant van het scherm').toBeGreaterThanOrEqual(0)
  expect(onderkant, `knop valt ${onderkant - height}px onder de onderkant`).toBeLessThanOrEqual(height)
}

// Viewport = zichtbaar webgebied, dus al verminderd met statusbalk, adresbalk en
// systeemnavigatie zoals Chrome op Android die inneemt.
const maten = [
  ['Galaxy A-serie / budget, 360dp', 360, 676],
  ['Redmi Note 13, 393dp', 393, 769],
  ['Pixel 8, 412dp', 412, 811],
  ['Galaxy S24+ met systeemnavigatie, 384dp', 384, 728],
  ['telefoon liggend', 780, 360],
]

for (const [naam, width, height] of maten) {
  test.describe(`beginscherm ${naam}`, () => {
    test.use({ viewport: { width, height } })

    test('CTA staat meteen in beeld', async ({ page }) => {
      await openIntro(page)
      await expectCtaInView(page, height)
    })

    test('CTA blijft staan terwijl de tekst scrolt', async ({ page }) => {
      await openIntro(page)

      const voor = await page.getByRole('button', { name: 'Begin met lezen' }).boundingBox()
      await page.locator('.intro-scroll').evaluate((el) => {
        el.scrollTop = el.scrollHeight
      })
      const na = await page.getByRole('button', { name: 'Begin met lezen' }).boundingBox()

      expect(Math.round(na.y), 'knop schuift mee met de tekst').toBe(Math.round(voor.y))
      await expectCtaInView(page, height)
    })
  })
}

// Android-lettergrootte: de systeeminstelling schaalt de rem-maten van de app op.
// 1,15x en hoger faalde eerder op élk toestel, ook op een Pixel 8 en op tablets.
for (const [naam, width, height, px] of [
  ['Pixel 8, lettergrootte 1,15x', 412, 811, 18.4],
  ['Pixel 8, lettergrootte 1,3x', 412, 811, 20.8],
  ['Galaxy A-serie, lettergrootte 1,5x', 360, 676, 24],
]) {
  test.describe(`beginscherm ${naam}`, () => {
    test.use({ viewport: { width, height } })

    test('CTA staat meteen in beeld', async ({ page }) => {
      await openIntro(page)
      await page.addStyleTag({ content: `html { font-size: ${px}px !important }` })
      await expectCtaInView(page, height)
    })
  })
}

// De intro mag scrollen zodra hij niet past, maar alleen het tekstdeel: de knop
// hoort daar buiten te vallen.
test('de knop zit buiten het scrollende deel', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 676 })
  await openIntro(page)
  await expect(page.locator('.intro-scroll .start-button')).toHaveCount(0)
  await expect(page.locator('.intro-footer .start-button')).toHaveCount(1)
})
