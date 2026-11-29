import { readFile, writeFile, access } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { paginaSchema } from '../src/redactie/model.mjs'
// CI uses a fresh working tree, following the checked release list from the private repository.
const branch = process.env.GITHUB_REF_NAME,
  omgeving = process.env.WD_OMGEVING
if (
  !['dev', 'main'].includes(branch) ||
  omgeving !== (branch === 'main' ? 'productie' : 'ontwikkeling')
)
  throw Error('Tak en omgeving komen niet overeen.')
const dev = branch === 'dev'
if (
  (!dev || process.env.PUBLIC_BUURTPORTAAL_API) &&
  process.env.PUBLIC_BUURTPORTAAL_API !==
    (dev
      ? 'https://3012wd-ontwikkeling.3012wd.workers.dev/buurtapi'
      : 'https://3012wd-portaal-main.3012wd.workers.dev')
)
  throw Error('Onjuiste portaalomgeving.')
if (
  (!dev && !process.env.PUBLIC_NIEUWSBRIEF_FORMULIER) ||
  !process.env.WD_INHOUD
)
  throw Error('Inhoud en nieuwsbriefkoppeling ontbreken.')
const bron = resolve(process.env.WD_INHOUD)
const invoer = spawnSync(
  process.execPath,
  ['scripts/importeer-inhoud.mjs', bron],
  { stdio: 'inherit' },
)
if (invoer.status !== 0) process.exit(1)
const f = join(bron, 'redactie/toestand.json')
let db = { documenten: {} }
try {
  await access(f)
  db = JSON.parse(await readFile(f, 'utf8'))
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}
await writeFile(process.env.WD_STAAT, JSON.stringify(db))
for (const [id, r] of Object.entries(db.documenten)) {
  const match = /^\/agenda\/([a-z0-9-]+)\/$/.exec(id)
  if (!match || !r.publicatie?.activiteit) continue
  const pagina = paginaSchema.parse(r.publicatie)
  const pad = 'redactie/activiteiten/' + match[1] + '.json'
  const basis = JSON.parse(await readFile(pad, 'utf8'))
  await writeFile(
    pad,
    JSON.stringify({ ...basis, ...pagina.activiteit }, null, 2) + '\n',
  )
}
