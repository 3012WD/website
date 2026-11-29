import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { verbinding } from './cloud-omgeving.mjs'
const tak = process.argv[2]
if (!['dev', 'main'].includes(tak)) throw Error('Kies een omgeving.')
if (tak === 'main' && process.env.WD_PRODUCTIE_VRIJGEGEVEN !== 'ja')
  throw Error('De vereniging moet de productie-uitrol eerst vrijgeven.')
const test = tak === 'dev',
  id = test ? 'wd-ontwikkeling' : 'wd-productie'
const firebase = JSON.parse(await readFile('.wd/' + id + '.json', 'utf8'))
if (id !== firebase.projectId) throw Error('Onjuist Firebase-project.')
const { wrangler } = await verbinding()
const db = JSON.parse(await readFile('.wd/databanken.json', 'utf8'))[tak]
const naam = '3012wd-portaal-' + tak,
  f = '.wd/portaal-' + tak + '.json'
const cfg = {
  name: naam,
  main: resolve('diensten/buurtportaal/worker.mjs'),
  compatibility_date: '2026-11-20',
  workers_dev: !test,
  preview_urls: false,
  d1_databases: [
    { binding: 'DB', database_name: naam, database_id: db, jurisdiction: 'eu' },
  ],
  vars: {
    MODUS: test ? 'interne-proef' : 'publiek',
    SITE_ORIGINS: test
      ? 'https://3012wd-ontwikkeling.3012wd.workers.dev'
      : 'https://www.3012wd.be',
    FIREBASE_PROJECT: id,
  },
}
await writeFile(f, JSON.stringify(cfg))
wrangler(['deploy', '--config', f])
wrangler(['secret', 'bulk', '--config', f], {
  input: JSON.stringify({ FIREBASE_API_KEY: firebase.apiKey }),
})
