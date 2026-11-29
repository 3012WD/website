import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), '3012wd-redactie-')),
  port = process.env.WD_TESTPORT || '4398',
  basis = 'http://127.0.0.1:' + port
const server = spawn(process.execPath, ['scripts/lokaal.mjs'], {
  env: {
    ...process.env,
    PORT: port,
    WD_LOKAAL_BESTAND: join(dir, 'concept.json'),
  },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  await new Promise((ok, fout) => {
    server.stdout.once('data', ok)
    server.once('exit', (code) => fout(Error('Server stopte met ' + code)))
  })
  browser = await chromium.launch({
    ...(process.env.WD_CHROME ? { executablePath: process.env.WD_CHROME } : {}),
  })
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(9000)
  const fouten = []
  p.on('pageerror', (e) => fouten.push(e.message))
  await p.goto(basis + '/beheer/werkplaats/')
  const f = p.frameLocator('#site'),
    titel = f.locator('.begroeting h2 [data-wd-tekst]').first()
  await titel.click()
  await titel.fill('Welkom op de dorpssite ')
  await p.getByRole('button', { name: 'Concept bewaren' }).click()
  await p.getByRole('status').filter({ hasText: 'Concept bewaard' }).waitFor()
  const bezoek = await browser.newPage()
  await bezoek.goto(basis)
  assert(
    !(await bezoek.locator('main').innerText()).includes(
      'Welkom op de dorpssite',
    ),
  )
  await p.getByRole('button', { name: 'Publiceren', exact: true }).click()
  await p
    .getByRole('status')
    .filter({ hasText: 'Publicatie opgeslagen' })
    .waitFor()
  await bezoek.reload()
  assert(
    (await bezoek.locator('main').innerText()).includes(
      'Welkom op de dorpssite',
    ),
  )
  await p.getByRole('button', { name: 'Vorige versie herstellen' }).click()
  await p.getByRole('dialog').getByRole('button').first().click()
  await p
    .getByRole('status')
    .filter({ hasText: 'hersteld als concept' })
    .waitFor()
  await titel.click()
  await p.locator('#toevoegen').click()
  await p
    .getByRole('button', { name: 'tekst', exact: false })
    .filter({ hasText: 'tekst' })
    .last()
    .click()
  await p
    .getByRole('dialog')
    .getByLabel('Titel', { exact: true })
    .fill('Nieuwe sectie')
  await p
    .getByRole('dialog')
    .getByLabel('Tekst', { exact: true })
    .fill('Een fictieve alinea.')
  await p.getByRole('button', { name: 'Toepassen' }).click()
  await f.getByRole('heading', { name: 'Nieuwe sectie' }).waitFor()
  await p.locator('#omhoog').click()
  await p.locator('#bewaar').click()
  await p.getByRole('status').filter({ hasText: 'Concept bewaard' }).waitFor()
  await p.locator('#apparaat').click()
  assert.equal(await p.locator('#site').evaluate((n) => n.offsetWidth), 390)
  await p.locator('#kijken').click()
  assert.equal(
    await f
      .locator('html')
      .evaluate((n) => n.classList.contains('wd-bewerken')),
    false,
  )
  await p.locator('#kijken').click()
  await p.locator('#boom').click()
  await p.getByRole('button', { name: 'Pagina toevoegen' }).click()
  const form = p.getByRole('dialog', { name: 'Pagina toevoegen' })
  await form.getByLabel('Titel').fill('Nieuwe buurtpagina')
  await form.getByLabel('Webadres').fill('/buurtpagina/')
  await form.getByLabel('Publicatie').selectOption('openbaar')
  await form.getByLabel('Tonen in menu').check()
  await form.getByRole('button', { name: 'Toepassen' }).click()
  await p
    .getByRole('dialog', { name: 'Pagina’s en menu’s' })
    .getByRole('button', { name: 'Toepassen' })
    .click()
  await p.locator('#publiceer').click()
  await p
    .getByRole('status')
    .filter({ hasText: 'Publicatie opgeslagen' })
    .waitFor()
  await bezoek.goto(basis + '/buurtpagina/')
  assert.equal(
    await bezoek.locator('main h1').innerText(),
    'Nieuwe buurtpagina',
  )
  assert.deepEqual(fouten, [])
  console.log(
    'Browsertest geslaagd: inline tekst, concept, publiceren, herstellen, blok toevoegen en verplaatsen, telefoon, bezoekersstand en paginaboom.',
  )
} finally {
  await browser?.close()
  server.kill()
  await rm(dir, { recursive: true, force: true })
}
