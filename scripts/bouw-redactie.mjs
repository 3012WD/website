import { readFile, writeFile, mkdir, readdir, cp, rm } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { interneBronnen } from './interne-bronnen.mjs'
import { pasPublicatiebijlagenToe } from './publicatiebijlagen.mjs'
import { parseHTML } from 'linkedom'
import {
  maakCatalogus,
  renderPagina,
  structuurVan,
  paginaVan,
  statusVoorBezoeker,
} from '../src/redactie/pagina.mjs'
import { controleerStructuur, paginaSchema } from '../src/redactie/model.mjs'
const uit = resolve('dist'),
  werk = resolve('.wd/werkplaats')
const lees = async (f) => JSON.parse(await readFile(f, 'utf8'))
async function bestanden(dir) {
  return (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((d) => d.isFile())
    .map((d) => join(d.parentPath, d.name))
}
async function schrijf(f, s) {
  await mkdir(join(f, '..'), { recursive: true })
  await writeFile(f, s)
}
const db = process.env.WD_STAAT
  ? await lees(process.env.WD_STAAT)
  : { documenten: {} }
const bronnen = new Map(),
  beelden = new Map()
for (const f of await bestanden(uit)) {
  const route = '/' + relative(uit, f).replaceAll('\\', '/')
  if (
    /^\/(illustraties|media|affiches)\/.*\.(webp|png|jpeg|jpg|avif)$/i.test(
      route,
    )
  )
    beelden.set(route, { bestand: route, alt: '' })
  if (!route.endsWith('/index.html') || route.startsWith('/beheer/')) continue
  const html = await readFile(f, 'utf8')
  if (!html.includes('id="hoofdmenu"')) continue
  bronnen.set(route.slice(0, -10), html)
}
for (const html of bronnen.values()) {
  const { document } = parseHTML(html)
  for (const img of document.querySelectorAll('img[src][alt]')) {
    const b = beelden.get(img.getAttribute('src').split('?')[0])
    if (b && !b.alt) b.alt = img.getAttribute('alt')
  }
}
const activiteiten = {}
for (const f of await bestanden('redactie/activiteiten'))
  if (f.endsWith('.json')) {
    const { titel, datum, aanvang, locatie, intro, oefening } = await lees(f)
    if (!oefening)
      activiteiten['/agenda/' + f.split(/[\\/]/).at(-1).replace('.json', '/')] =
        { titel, datum, aanvang, locatie, intro }
  }
const cat = maakCatalogus(bronnen, [...beelden.values()], activiteiten)
const interneMap = process.env.WD_INHOUD
const intern = interneMap
  ? await interneBronnen(interneMap, bronnen.get('/dorp/3012wd/'))
  : { paginas: [], bronnen: new Map(), media: new Map() }
cat.paginas.push(...intern.paginas)
const structuur = controleerStructuur(structuurVan(db, cat), cat.paginas)
await rm(werk, { recursive: true, force: true })
await mkdir(werk, { recursive: true })
for (const [bron, html] of bronnen) {
  await schrijf(join(werk, '_basis', bron, 'index.html'), html)
  await rm(join(uit, bron, 'index.html'))
}
for (const [bron, html] of intern.bronnen)
  await schrijf(join(werk, '_basis', bron, 'index.html'), html)
for (const [pad, f] of intern.media)
  await schrijf(join(werk, pad), await readFile(f))
const perBron = new Map(
  structuur.paginas.filter((p) => p.bron).map((p) => [p.bron, p]),
)
for (const p of structuur.paginas) {
  if (!p.pad || statusVoorBezoeker(p, perBron, cat) !== 'openbaar') continue
  const inhoud = paginaSchema.parse(paginaVan(db, p.id))
  const html = renderPagina(
    bronnen.get(p.bron || '/'),
    p,
    inhoud,
    structuur,
    cat,
    db,
  )
  await schrijf(join(uit, p.pad, 'index.html'), html)
}
await pasPublicatiebijlagenToe({ uit, werk, bronnen, structuur, cat })
await schrijf(join(werk, '_redactie/catalogus.json'), JSON.stringify(cat))
await cp(uit, werk, { recursive: true })
await mkdir(join(werk, 'beheer/werkplaats'), { recursive: true })
for (const naam of [
  'werkplaats.html',
  'editor.mjs',
  'boom.mjs',
  'weergave.mjs',
  'beeldkiezer.mjs',
  'editor.css',
]) {
  await cp(
    join('src/redactie', naam),
    join(
      werk,
      'beheer/werkplaats',
      naam === 'werkplaats.html' ? 'index.html' : naam,
    ),
  )
}
console.log(
  cat.paginas.filter((p) => p.bron).length +
    ' bronpagina’s en ' +
    cat.beelden.length +
    ' vrijgegeven beelden. Publieke uitvoer: dist. Afgeschermde editor: .wd/werkplaats.',
)

if (process.env.WD_OMGEVING === 'ontwikkeling')
  await schrijf(
    join(werk, '_redactie/nieuwsbrief.json'),
    JSON.stringify({ adres: process.env.PUBLIC_NIEUWSBRIEF_FORMULIER || '' }),
  )
