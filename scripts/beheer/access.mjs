import { writeFile, mkdir } from 'node:fs/promises'
import { verbinding } from './cloud-omgeving.mjs'
const { vraag } = await verbinding()
const team = (await vraag('access/organizations')).auth_domain
const providers = await vraag('access/identity_providers')
const pin =
  providers.find((p) => p.type === 'onetimepin') ||
  (await vraag('access/identity_providers', 'POST', {
    type: 'onetimepin',
    name: 'Aanmelden per e-mail',
    config: {},
  }))
const apps = await vraag('access/apps'),
  resultaat = {}
for (const [tak, domein] of [
  ['dev', '3012wd-ontwikkeling.3012wd.workers.dev'],
  ['main', '3012wd-redactie.3012wd.workers.dev'],
]) {
  const w =
    apps.find((a) => a.domain === domein) ||
    (await vraag('access/apps', 'POST', {
      type: 'self_hosted',
      name: '3012WD ' + (tak === 'dev' ? 'ontwikkeling' : 'redactie'),
      domain: domein,
      session_duration: '8h',
      allowed_idps: [pin.id],
      auto_redirect_to_identity: false,
    }))
  const policies = await vraag('access/apps/' + w.id + '/policies')
  if (!policies.some((p) => p.name === 'Verenigingsredactie'))
    await vraag('access/apps/' + w.id + '/policies', 'POST', {
      name: 'Verenigingsredactie',
      decision: 'allow',
      precedence: 1,
      include: [{ email: { email: '3012wd@gmail.com' } }],
      exclude: [],
      require: [],
    })
  resultaat[tak] = { team, aud: w.aud, app: w.id, domein }
  console.log(tak + ' · ' + domein + ' · verenigingsidentiteit toegestaan')
}
await mkdir('.wd', { recursive: true })
await writeFile('.wd/access.json', JSON.stringify(resultaat))
