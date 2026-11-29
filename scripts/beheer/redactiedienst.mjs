import { configuratie, projectToken } from './github-app.mjs'
import { verbinding } from './cloud-omgeving.mjs'
import { readFile } from 'node:fs/promises'
import { createPrivateKey } from 'node:crypto'
const tak = process.argv[2]
if (!['dev', 'main'].includes(tak)) throw Error('Kies dev of main.')
const { wrangler } = await verbinding()
const registratie = await configuratie('redactie')
const { token, installatie } = await projectToken(
  'redactie',
  'website-inhoud',
  { contents: 'read' },
)
await fetch('https://api.github.com/installation/token', {
  method: 'DELETE',
  headers: { Authorization: 'Bearer ' + token, 'User-Agent': '3012WD-beheer' },
})
const access = JSON.parse(await readFile('.wd/access.json', 'utf8'))[tak]
const waarden = {
  GH_APP_ID: String(registratie.id),
  GH_INSTALLATIE: String(installatie),
  GH_APP_PKCS8: createPrivateKey(registratie.pem).export({
    format: 'pem',
    type: 'pkcs8',
  }),
  ACCESS_TEAM: access.team,
  ACCESS_AUD: access.aud,
  HOOFDREDACTIE: '3012wd@gmail.com',
}
wrangler(['secret', 'bulk', '--env', tak === 'main' ? 'productie' : 'dev'], {
  input: JSON.stringify(waarden),
})
