import test from 'node:test'
import assert from 'node:assert/strict'
import { behandel } from '../server/redactie.mjs'
import { controleerStructuur, leeg } from '../src/redactie/model.mjs'
import { renderPagina } from '../src/redactie/pagina.mjs'
const home = {
  id: '/',
  bron: '/',
  pad: '/',
  titel: 'Start',
  status: 'openbaar',
  menu: false,
  ouder: null,
}
const intern = {
  ...home,
  id: '/intern-archief/document/',
  bron: '/intern-archief/document/',
  pad: '/intern-archief/document/',
  titel: 'Intern',
  status: 'intern',
}
const cat = { paginas: [home, intern], beelden: [], activiteiten: {} }
const html =
  '<html><head><title>Start</title></head><body><header class="dorpskop"><nav id="hoofdmenu"></nav></header><main><h1>Start</h1><section><p>Voorbeeld</p></section></main><footer><p>Voet</p></footer></body></html>'
function dienst() {
  let db = { documenten: {} },
    versie = '1'
  async function vraag(rol, pad, body) {
    const req = new Request(
      'https://dev.example' + pad,
      body
        ? {
            method: 'POST',
            headers: {
              origin: 'https://dev.example',
              'content-type': 'application/json',
            },
            body: JSON.stringify(body),
          }
        : {},
    )
    return behandel(req, {
      rol,
      catalogus: async () => cat,
      asset: async () => new Response(html),
      opslag: {
        lees: async () => ({ db: structuredClone(db), versie }),
        schrijf: async (n) => {
          db = n
          versie = String(+versie + 1)
          return versie
        },
      },
    })
  }
  return vraag
}
test('Concept, publicatie, herstel en twee gelijktijdige redacteurs', async () => {
  const vraag = dienst(),
    id = '/api/document?id=%2F',
    inhoud = leeg()
  inhoud.teksten['p-t1'] = 'Een wijziging'
  const schrijf = (actie, versie, overig = {}) =>
    vraag('redacteur', id, { actie, versie, inhoud, ...overig })
  assert.equal((await schrijf('bewaren', '1')).status, 200)
  assert.equal((await schrijf('publiceren', '1')).status, 409)
  assert.equal((await schrijf('publiceren', '2')).status, 200)
  const doc = await (await vraag('redacteur', id)).json()
  assert.equal(doc.inhoud.teksten['p-t1'], 'Een wijziging')
  assert.equal(
    (await schrijf('herstellen', '3', { herstel: doc.historiek[0].id })).status,
    200,
  )
  assert.deepEqual((await (await vraag('redacteur', id)).json()).inhoud, leeg())
})
test('Hoofdredactie, afgeschermde bronnen en geweigerde sitebrede wijzigingen', async () => {
  const vraag = dienst()
  assert.equal((await vraag(null, '/')).status, 403)
  assert.equal((await vraag('redacteur', '/_basis/index.html')).status, 404)
  assert.equal(
    (await vraag('redacteur', '/_interne-media/test.webp')).status,
    404,
  )
  assert.equal(
    (
      await vraag(
        'redacteur',
        '/api/document?id=' + encodeURIComponent(intern.id),
      )
    ).status,
    404,
  )
  assert.equal(
    (
      await vraag(
        'hoofdredacteur',
        '/api/document?id=' + encodeURIComponent(intern.id),
      )
    ).status,
    200,
  )
  assert.equal(
    (
      await vraag('redacteur', '/api/document?id=structuur', {
        actie: 'publiceren',
        versie: '1',
        inhoud: {},
      })
    ).status,
    403,
  )
  assert.deepEqual(
    (await (await vraag('redacteur', '/api/sessie')).json()).paginas,
    [home],
  )
  const gevaar = leeg()
  gevaar.teksten['v-t1'] = 'Wijzig voettekst'
  assert.equal(
    (
      await vraag('redacteur', '/api/document', {
        actie: 'bewaren',
        versie: '1',
        inhoud: gevaar,
      })
    ).status,
    422,
  )
  assert.throws(() =>
    controleerStructuur(
      { paginas: [home, { ...intern, status: 'openbaar' }], globaal: leeg() },
      cat.paginas,
    ),
  )
})
test('Webadres en menupositie blijven onafhankelijk en kringverwijzingen worden geweigerd', () => {
  const p = {
    ...home,
    id: 'nieuw',
    bron: null,
    pad: '/collectie/',
    titel: 'Collectie',
    menu: true,
  }
  const structuur = { paginas: [home, intern, p], globaal: leeg() }
  assert.equal(
    controleerStructuur(structuur, cat.paginas).paginas[2].pad,
    '/collectie/',
  )
  assert.match(
    renderPagina(html, home, leeg(), structuur, cat, { documenten: {} }),
    /href="\/collectie\/"/,
  )
  p.ouder = 'nieuw'
  assert.throws(() => controleerStructuur(structuur, cat.paginas))
})
