import test from 'node:test'
import assert from 'node:assert/strict'
import { nieuwsbrieftest } from '../server/nieuwsbrief.mjs'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
const oorsprong = 'https://3012wd-ontwikkeling.3012wd.workers.dev'
const env = { INHOUD_TAK: 'dev', NIEUWSBRIEF_SLEUTEL: 'test' }
const backend = async () =>
  Response.json({ adres: 'https://script.google.com/macros/s/dev-dienst/exec' })
test('Het formulier vereist dev, dezelfde oorsprong en een ondertekende serveraanvraag', async () => {
  const post = (origin) =>
    new Request(oorsprong + '/_nieuwsbrief', {
      method: 'POST',
      headers: { origin },
      body: new URLSearchParams({
        actie: 'aanvragen',
        adres: 'redactie@example.invalid',
        toestemming: 'ja',
        dienstsleutel: 'genegeerd',
      }),
    })
  assert.equal(
    (
      await nieuwsbrieftest(
        post(oorsprong),
        { ...env, INHOUD_TAK: 'main' },
        backend,
      )
    ).status,
    404,
  )
  assert.equal(
    (await nieuwsbrieftest(post('https://elders.invalid'), env, backend))
      .status,
    403,
  )
  const r = await nieuwsbrieftest(
    post(oorsprong),
    env,
    backend,
    async (url, opts) => {
      assert.match(url, /\/dev-dienst\/exec$/)
      assert.equal(opts.body.get('dienstsleutel'), 'test')
      return Response.json({ uitkomst: 'aanvragen' })
    },
  )
  assert.equal(r.status, 200)
  const get = await nieuwsbrieftest(
    new Request(
      oorsprong + '/_nieuwsbrief?actie=afmelden&code=' + 'a'.repeat(64),
    ),
    env,
    backend,
    () => {
      throw Error('GET mag nooit wijzigen')
    },
  )
  assert.equal(get.headers.get('referrer-policy'), 'strict-origin')
  assert.match(await get.text(), /method="post"/)
})
test('Sheets wordt eenmaal aangemaakt met Brusselse tijdzone en een ondersteunde standaardlandinstelling', async () => {
  const bron = await readFile(
    new URL(
      '../diensten/nieuwsbrief/ontwikkeling/Register.gs',
      import.meta.url,
    ),
    'utf8',
  )
  const props = new Map()
  let kop = null,
    boeken = 0
  const context = vm.createContext({
    kolommen: ['E-mailadres', 'Status'],
    code_: () => 'a'.repeat(64),
    instellingen_: () => ({
      getProperty: (k) => props.get(k),
      setProperty: (k, v) => props.set(k, v),
    }),
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Sheets: {
      Spreadsheets: {
        create(boek) {
          boeken++
          assert.equal(boek.properties.timeZone, 'Europe/Brussels')
          assert.equal(boek.properties.locale, undefined)
          return { spreadsheetId: 'intern' }
        },
        Values: {
          get: () => ({ values: kop }),
          update: (v) => {
            kop = v.values
          },
        },
      },
    },
  })
  vm.runInContext(bron, context)
  context.initialiseerOntwikkeling()
  context.initialiseerOntwikkeling()
  assert.equal(boeken, 1)
  assert.equal(props.get('TESTADRESSEN'), '3012wd@gmail.com')
  assert.equal(context.isPubliek_(), false)
})
