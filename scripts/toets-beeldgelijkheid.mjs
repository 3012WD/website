import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const dir = await mkdtemp(join(tmpdir(), '3012wd-beeld-')),
  poort = '4397',
  adres = 'http://127.0.0.1:' + poort
const server = spawn(process.execPath, ['scripts/lokaal.mjs'], {
  env: {
    ...process.env,
    PORT: poort,
    WD_LOKAAL_BESTAND: join(dir, 'concept.json'),
  },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  await new Promise((ok, fout) => {
    server.stdout.once('data', ok)
    server.once('exit', () => fout(Error('Server is gestopt')))
  })
  browser = await chromium.launch(
    process.env.WD_CHROME ? { executablePath: process.env.WD_CHROME } : {},
  )
  const p = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(12000)
  const publiek = await browser.newPage({ reducedMotion: 'reduce' })
  await mkdir('.wd/toets', { recursive: true })
  for (const breedte of [1440, 390]) {
    await p.goto(adres + '/beheer/werkplaats/')
    const frame = p.frameLocator('#site')
    await frame.locator('.begroeting').waitFor()
    if (breedte === 390) await p.locator('#apparaat').click()
    await p.locator('#kijken').click()
    const maat = await p.locator('#site').boundingBox()
    await publiek.setViewportSize({
      width: Math.round(maat.width),
      height: Math.round(maat.height),
    })
    await publiek.goto(adres + '/')
    await Promise.all([
      publiek.evaluate(() => document.fonts.ready),
      frame.locator('body').evaluate(() => document.fonts.ready),
    ])
    const gereed = () =>
      Promise.all(
        [...document.querySelectorAll('img')]
          .filter(
            (i) => i.getBoundingClientRect().top < innerHeight && i.currentSrc,
          )
          .map((i) => i.decode().catch(() => {})),
      )
    await publiek.evaluate(gereed)
    await frame.locator('body').evaluate(gereed)
    await p.mouse.move(0, 0)
    const editor = await p
        .locator('#site')
        .screenshot({ animations: 'disabled' }),
      site = await publiek.screenshot({ animations: 'disabled' })
    await writeFile('.wd/toets/editor-' + breedte + '.png', editor)
    await writeFile('.wd/toets/bezoeker-' + breedte + '.png', site)
    assert(editor.equals(site), 'Beeldverschil op ' + breedte + ' pixels')
    console.log('Pixelgelijk bij ' + breedte + ' px')
  }
  const f = p.frameLocator('#site')
  await p.locator('#kijken').click()
  const foto = f.locator('.kennismaking img').first()
  await foto.click()
  const dlg = p.getByRole('dialog', { name: 'Beeld bewerken' })
  await dlg.getByLabel('Alternatieve tekst').fill('Fictief testbijschrift')
  await dlg.locator('select').selectOption('boven')
  await dlg.locator('button[type=submit]').click()
  await f.locator('.kennismaking img[alt="Fictief testbijschrift"]').waitFor()
  await foto.click()
  await dlg.getByLabel('Bijschrift').fill('Onderschrift op de kaart')
  await dlg.getByRole('button', { name: 'Beeld toepassen' }).click()
  assert.equal(
    await f.locator('.kennismaking [data-wd-bijschrift]').first().textContent(),
    'Onderschrift op de kaart',
  )
  assert.equal(await foto.getAttribute('alt'), 'Fictief testbijschrift')
  const kaarten = f
    .locator('.kennismaking')
    .first()
    .locator(':scope > [data-wd-blok]')
  const volgorde = () =>
    kaarten.evaluateAll((rij) => rij.map((kaart) => kaart.dataset.wdBlok))
  const [a, b, c, d] = await volgorde(),
    greep = f.getByRole('button', { name: 'Verslepen' })
  await p.locator('#apparaat').click()
  await kaarten.first().hover()
  await greep.dragTo(kaarten.nth(2), { targetPosition: { x: 35, y: 40 } })
  assert.deepEqual(
    await volgorde(),
    [b, a, c, d],
    'Met de muis vóór de derde kaart plaatsen',
  )
  await kaarten.nth(1).locator('h3 a').focus()
  await p.keyboard.press('Alt+ArrowRight')
  assert.deepEqual(
    await volgorde(),
    [b, c, a, d],
    'De geselecteerde kaart met het toetsenbord verplaatsen',
  )

  await p.locator('#apparaat').click()
  const aanraking = await p.context().newCDPSession(p)
  await aanraking.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 1,
  })
  const raak = (type, x, y) =>
    aanraking.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    })
  await kaarten.first().evaluate((n) => n.scrollIntoView({ block: 'start' }))
  const titel = await kaarten.first().locator('h3').boundingBox()
  await raak('touchStart', titel.x + 10, titel.y + 5)
  await raak('touchEnd')
  const handvat = await greep.boundingBox(),
    doel = await kaarten.nth(1).boundingBox()
  await raak('touchStart', handvat.x + 10, handvat.y + 10)
  await raak('touchMove', doel.x + doel.width / 2, doel.y + doel.height * 0.7)
  await f.locator('.wd-invoeglijn').waitFor({ state: 'visible' })
  await raak('touchEnd')
  assert.deepEqual(
    await volgorde(),
    [c, b, a, d],
    'Met een vinger onder de volgende kaart plaatsen',
  )
  await aanraking.detach()
  const [bewaard] = await Promise.all([
    p.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname === '/api/document',
    ),
    p.locator('#bewaar').click(),
  ])
  assert.equal(bewaard.status(), 200)
  await f.locator('[data-wd-blok="' + c + '"]:first-child').waitFor()
  await p.reload()
  await f.locator('.kennismaking article').first().waitFor()
  assert.deepEqual(
    await volgorde(),
    [c, b, a, d],
    'Conceptvolgorde komt terug na herladen',
  )
  console.log(
    'Afbeelding, uitsnede, muis, toetsenbord, aanraking en bewaren van de kaartvolgorde getest.',
  )
  const blokken = f.locator('main > [data-wd-nieuw]')
  const nieuw = async (type, titel) => {
    await p.locator('#toevoegen').click()
    await p
      .getByRole('dialog', { name: 'Blok toevoegen' })
      .getByRole('button', { name: new RegExp(type, 'i') })
      .click()
    const formulier = p.getByRole('dialog', { name: 'Blok · ' + type })
    await formulier.getByLabel('Titel').fill(titel)
    return formulier
  }
  const uitvoeren = async (knop) => {
    const [antwoord] = await Promise.all([
      p.waitForResponse(
        (r) =>
          r.request().method() === 'POST' &&
          new URL(r.url()).pathname === '/api/document',
      ),
      p.waitForResponse((r) => new URL(r.url()).pathname === '/api/voorbeeld'),
      knop.click(),
    ])
    assert.equal(antwoord.status(), 200)
  }
  const kop = f.locator('[data-dorpsbeeld] picture img'),
    bron = f.locator('[data-dorpsbeeld] picture source')
  const mobiel = await bron.getAttribute('srcset')
  await kop.click({ position: { x: 90, y: 58 } })
  await dlg.getByLabel('Bijschrift').fill('De getekende dorpscollage')
  await dlg.getByRole('button', { name: 'Beeld toepassen' }).click()
  await f.locator('[data-dorpsbeeld] + [data-wd-bijschrift]').waitFor()
  assert.equal(
    await bron.getAttribute('srcset'),
    mobiel,
    'Bijschrift behoudt de eigen mobiele collage',
  )

  const galerie = await nieuw('galerij', 'Dorpsgezichten')
  for (const naam of ['Beeld één', 'Beeld twee']) {
    await galerie.getByRole('button', { name: 'Beeld kiezen' }).click()
    await dlg.getByRole('radio').first().check()
    await dlg.getByLabel('Alternatieve tekst').fill(naam)
    await dlg.getByLabel('Bijschrift').fill(naam)
    await dlg.getByRole('button', { name: 'Beeld toepassen' }).click()
  }
  await galerie.getByRole('button', { name: 'Toepassen' }).click()
  await blokken.getByRole('heading', { name: 'Dorpsgezichten' }).waitFor()
  const kol = await nieuw('kolommen', 'Naast elkaar')
  await kol.getByLabel('Kolomteksten').fill('Links\n\nRechts')
  await kol.getByRole('button', { name: 'Toepassen' }).click()
  await blokken.getByRole('heading', { name: 'Naast elkaar' }).waitFor()
  const poster = await nieuw('affiche', 'Affiche')
  await poster.getByLabel('Bestemming').fill('/agenda/')
  await poster.getByRole('button', { name: 'Beeld kiezen' }).click()
  await dlg.getByRole('radio').first().check()
  await dlg.getByLabel('Alternatieve tekst').fill('Dorpsaffiche')
  await dlg.getByRole('button', { name: 'Beeld toepassen' }).click()
  await poster.getByRole('button', { name: 'Toepassen' }).click()
  await blokken.getByRole('heading', { name: 'Affiche', exact: true }).waitFor()
  const titels = () => blokken.locator('h2').allTextContents()
  assert.deepEqual(await titels(), [
    'Dorpsgezichten',
    'Naast elkaar',
    'Affiche',
  ])
  assert.equal(await f.locator('.wd-galerij figure').count(), 2)
  assert.deepEqual(await f.locator('.wd-kolomrij p').allTextContents(), [
    'Links',
    'Rechts',
  ])
  assert.equal(
    await f.locator('.wd-affiche a').getAttribute('href'),
    '/agenda/',
  )
  await f.locator('.wd-affiche h2').click()
  const gewijzigd = p.getByRole('dialog', { name: 'Blok · affiche' })
  await gewijzigd.getByLabel('Titel').fill('Winteraffiche')
  await gewijzigd.getByRole('button', { name: 'Toepassen' }).click()
  await blokken.getByRole('heading', { name: 'Winteraffiche' }).waitFor()
  await p.locator('#omhoog').click()
  assert.deepEqual(
    await titels(),
    ['Dorpsgezichten', 'Winteraffiche', 'Naast elkaar'],
    'Selectie blijft op het bewerkte blok',
  )
  await p.locator('#omlaag').click()
  assert.deepEqual(await titels(), [
    'Dorpsgezichten',
    'Naast elkaar',
    'Winteraffiche',
  ])
  await uitvoeren(p.locator('#publiceer'))
  await f
    .locator('.wd-affiche')
    .getByRole('heading', { name: 'Winteraffiche' })
    .waitFor()
  await p.locator('#kijken').click()
  for (const breedte of [1440, 390]) {
    if (breedte === 390) {
      await p.setViewportSize({ width: 390, height: 1000 })
      await p.locator('#apparaat').click()
    }
    const maat = await p.locator('#site').boundingBox()
    await publiek.setViewportSize({
      width: Math.round(maat.width),
      height: Math.round(maat.height),
    })
    await publiek.goto(adres + '/')
    await p.mouse.move(0, 0)
    for (const selector of [
      '.landschap',
      '.kennismaking article:has([data-wd-bijschrift])',
      '.wd-nieuw.wd-galerij',
      '.wd-nieuw.wd-kolommen',
      '.wd-nieuw.wd-affiche',
    ]) {
      const binnen = f.locator(selector),
        buiten = publiek.locator(selector)
      const voorbereid = async (n) => {
        n.scrollIntoView({ block: 'center', behavior: 'instant' })
        await document.fonts.ready
        const zichtbaar = [...document.images].filter(
          (i) =>
            i.getBoundingClientRect().bottom > 0 &&
            i.getBoundingClientRect().top < innerHeight &&
            i.width,
        )
        await Promise.all(
          zichtbaar.map((i) => {
            i.loading = 'eager'
            return i.decode()
          }),
        )
      }
      await Promise.all([
        binnen.evaluate(voorbereid),
        buiten.evaluate(voorbereid),
      ])
      assert.equal(
        await binnen.evaluate((n) => n.outerHTML),
        await buiten.evaluate((n) => n.outerHTML),
      )
      const rechthoek = (n) => n.getBoundingClientRect().toJSON()
      const r = await binnen.evaluate(rechthoek)
      assert.deepEqual(
        r,
        await buiten.evaluate(rechthoek),
        'Gelijke positie en omvang: ' + selector,
      )
      const x = Math.ceil(Math.max(0, r.left)),
        y = Math.ceil(Math.max(0, r.top))
      const width = Math.floor(Math.min(maat.width, r.right)) - x,
        height = Math.floor(Math.min(maat.height, r.bottom)) - y
      const editor = await p.screenshot({
        clip: { x: x + maat.x, y: y + maat.y, width, height },
        animations: 'disabled',
      })
      const site = await publiek.screenshot({
        clip: { x, y, width, height },
        animations: 'disabled',
      })
      if (!editor.equals(site)) {
        // Afgeronde beeldranden kunnen in een iframe één kleurstap anders worden gerasterd.
        const verschil = await publiek.evaluate(
          async (pngs) => {
            const [a, b] = await Promise.all(
              pngs.map(async (png) => {
                const bytes = Uint8Array.from(atob(png), (c) =>
                    c.charCodeAt(0),
                  ),
                  beeld = await createImageBitmap(
                    new Blob([bytes], { type: 'image/png' }),
                  )
                const canvas = new OffscreenCanvas(beeld.width, beeld.height),
                  ctx = canvas.getContext('2d')
                ctx.drawImage(beeld, 0, 0)
                return ctx.getImageData(0, 0, beeld.width, beeld.height).data
              }),
            )
            let max = 0
            for (let i = 0; i < a.length; i++)
              max = Math.max(max, Math.abs(a[i] - b[i]))
            return max
          },
          [editor.toString('base64'), site.toString('base64')],
        )
        assert(
          verschil <= 1,
          'Afwijking van ' +
            verschil +
            ' kleurstappen op ' +
            breedte +
            ' px bij ' +
            selector,
        )
      }
    }
  }
  await p.setViewportSize({ width: 1440, height: 1000 })
  await p.locator('#apparaat').click()
  await p.locator('#kijken').click()
  await f.locator('.wd-affiche h2').click()
  await gewijzigd.getByLabel('Titel').fill('Tijdelijke titel')
  await gewijzigd.getByRole('button', { name: 'Toepassen' }).click()
  await uitvoeren(p.locator('#bewaar'))
  await f.locator('.wd-affiche h2').getByText('Tijdelijke titel').waitFor()
  await p.locator('#historiek').click()
  await uitvoeren(
    p
      .getByRole('dialog', { name: 'Vorige versie herstellen' })
      .getByRole('button')
      .first(),
  )
  await f
    .locator('.wd-affiche')
    .getByRole('heading', { name: 'Winteraffiche' })
    .waitFor()
  assert.deepEqual(await titels(), [
    'Dorpsgezichten',
    'Naast elkaar',
    'Winteraffiche',
  ])
  console.log(
    'Kop- en kaartbijschrift, galerij, affiche, kolommen, omhoog/omlaag en herstel bevestigd. Opgeslagen delen hebben identieke HTML en afmetingen op 1440/390 px; maximaal één kleurstap per kanaal.',
  )
} finally {
  await browser?.close()
  server.kill()
  await rm(dir, { recursive: true, force: true })
}
