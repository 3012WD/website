import { createServer } from 'node:http'
import { randomBytes, createPrivateKey, sign } from 'node:crypto'
import { readFile, writeFile, mkdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
const rollen = {
  inrichting: {
    naam: '3012WD Projectinrichting',
    repos: ['website', 'website-inhoud'],
    rechten: {
      contents: 'write',
      workflows: 'write',
      actions: 'write',
      secrets: 'write',
      environments: 'write',
      pages: 'write',
    },
  },
  redactie: {
    naam: '3012WD Webredactie',
    repos: ['website-inhoud'],
    rechten: { contents: 'write' },
  },
  publicatie: {
    naam: '3012WD Publicatie',
    repos: ['website'],
    rechten: { actions: 'write' },
  },
}
const map = join(process.env.LOCALAPPDATA || '.', '3012WD', 'beheer')
const kop = {
  'User-Agent': '3012WD-verenigingsbeheer',
  Accept: 'application/vnd.github+json',
  'Content-Type': 'application/json',
}
export function dpapi(waarde, lezen = false) {
  const script = lezen
    ? "$s=ConvertTo-SecureString ([Console]::In.ReadToEnd().Trim()); [Console]::Write(([System.Net.NetworkCredential]::new('', $s)).Password)"
    : '$s=ConvertTo-SecureString ([Console]::In.ReadToEnd()) -AsPlainText -Force; [Console]::Write((ConvertFrom-SecureString $s))'
  const p = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    {
      input: waarde,
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, PSModulePath: '' },
    },
  )
  if (p.status !== 0)
    throw Error('Windows kon de beheersleutel niet beveiligen.')
  return p.stdout.trim()
}
export async function configuratie(rol) {
  if (!rollen[rol]) throw Error('Onbekende toepassing')
  return JSON.parse(
    Buffer.from(
      dpapi(await readFile(join(map, rol + '.dpapi'), 'utf8'), true),
      'base64',
    ).toString(),
  )
}
async function registreer(rol) {
  const doel = rollen[rol]
  if (!doel) throw Error('Kies inrichting, redactie of publicatie.')
  await mkdir(map, { recursive: true })
  if (dpapi(dpapi('controle'), true) !== 'controle')
    throw Error('De lokale beveiligde opslag werkt niet.')
  try {
    await configuratie(rol)
    throw Error('Er is al een registratie voor ' + rol)
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  const nonce = randomBytes(24).toString('hex')
  const server = createServer(async (req, res) => {
    const host = '127.0.0.1:' + server.address().port,
      origin = 'http://' + host
    if (req.headers.host !== host) {
      res.writeHead(403)
      res.end()
      return
    }
    const u = new URL(req.url, origin)
    if (u.pathname === '/') {
      const manifest = JSON.stringify({
        name: doel.naam,
        url: 'https://github.com/3012WD/website',
        redirect_url: origin + '/ontvangst',
        public: false,
        hook_attributes: {
          active: false,
          url: 'https://redactie.3012wd.be/github-events',
        },
        default_events: [],
        default_permissions: doel.rechten,
      })
      res.writeHead(200, {
        'content-type': 'text/html;charset=utf-8',
        'cache-control': 'no-store',
      })
      res.end(
        '<html lang="nl"><title>3012WD · GitHub-koppeling</title><h1>' +
          doel.naam +
          '</h1><p>Organisatie 3012WD · ' +
          doel.repos.join(', ') +
          '</p><form method="post" action="https://github.com/organizations/3012WD/settings/apps/new?state=' +
          nonce +
          '"><input type="hidden" name="manifest" value="' +
          manifest.replaceAll('&', '&amp;').replaceAll('"', '&quot;') +
          '"><button>Registreren bij GitHub</button></form></html>',
      )
      return
    }
    if (u.pathname === '/klaar') {
      res.writeHead(200, { 'content-type': 'text/plain;charset=utf-8' })
      res.end(
        'Registratie bij 3012WD bevestigd. De toepassing kan in de geselecteerde repositories worden geïnstalleerd.',
      )
      server.close()
      return
    }
    if (
      u.pathname !== '/ontvangst' ||
      u.searchParams.get('state') !== nonce ||
      !u.searchParams.get('code')
    ) {
      res.writeHead(404)
      res.end()
      return
    }
    try {
      const r = await fetch(
        'https://api.github.com/app-manifests/' +
          encodeURIComponent(u.searchParams.get('code')) +
          '/conversions',
        { method: 'POST', headers: kop },
      )
      if (!r.ok) throw Error('GitHub weigerde de registratie: ' + r.status)
      const app = await r.json()
      if (app.owner?.login !== '3012WD' || app.name !== doel.naam)
        throw Error('Onverwachte eigenaar of toepassing.')
      const config = {
        id: app.id,
        slug: app.slug,
        pem: app.pem,
        client_id: app.client_id,
      }
      await writeFile(
        join(map, rol + '.dpapi'),
        dpapi(Buffer.from(JSON.stringify(config)).toString('base64')),
        { flag: 'wx' },
      )
      console.log('Geregistreerd bij 3012WD: ' + app.slug)
      res.writeHead(303, { location: '/klaar', 'cache-control': 'no-store' })
      res.end()
    } catch (e) {
      console.error(e.message)
      res.writeHead(502)
      res.end('Registratie kon niet worden afgerond.')
    }
  })
  server.listen(Number(process.env.WD_APP_POORT) || 0, '127.0.0.1', () =>
    console.log('Open http://127.0.0.1:' + server.address().port + '/'),
  )
}
export async function projectToken(rol, repo, rechten) {
  const keuze = rollen[rol]
  if (!keuze?.repos.includes(repo))
    throw Error('Repository buiten dit project.')
  const app = await configuratie(rol),
    nu = Math.floor(Date.now() / 1000),
    b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const data =
    b64({ alg: 'RS256', typ: 'JWT' }) +
    '.' +
    b64({ iat: nu - 30, exp: nu + 500, iss: app.id })
  const jwt =
    data +
    '.' +
    sign('RSA-SHA256', Buffer.from(data), createPrivateKey(app.pem)).toString(
      'base64url',
    )
  const headers = { ...kop, Authorization: 'Bearer ' + jwt }
  const resp = await fetch('https://api.github.com/orgs/3012WD/installation', {
    headers,
  })
  if (!resp.ok)
    throw Error('De toepassing is niet geïnstalleerd (' + resp.status + ').')
  const installatie = await resp.json()
  if (
    installatie.repository_selection !== 'selected' ||
    installatie.account.login !== '3012WD'
  )
    throw Error('Beperk de installatie tot de gekozen repositories.')
  const url =
    'https://api.github.com/app/installations/' +
    installatie.id +
    '/access_tokens'
  const r = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ repositories: [repo], permissions: rechten }),
  })
  if (!r.ok) throw Error('Projecttoken geweigerd (' + r.status + ').')
  const v = await r.json()
  if (
    v.repositories?.length !== 1 ||
    v.repositories[0].full_name !== '3012WD/' + repo
  )
    throw Error('Projecttoken heeft onverwachte toegang.')
  return { token: v.token, installatie: installatie.id }
}
async function bewaarDownload(rol, id, download) {
  if (!['redactie', 'publicatie'].includes(rol) || !/^\d+$/.test(id))
    throw Error('Onbekende registratie.')
  const pem = await readFile(download, 'utf8'),
    now = Math.floor(Date.now() / 1000)
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const begin =
    b64({ alg: 'RS256', typ: 'JWT' }) +
    '.' +
    b64({ iat: now - 30, exp: now + 500, iss: id })
  const jwt =
    begin +
    '.' +
    sign('RSA-SHA256', Buffer.from(begin), createPrivateKey(pem)).toString(
      'base64url',
    )
  const r = await fetch('https://api.github.com/app', {
    headers: { ...kop, Authorization: 'Bearer ' + jwt },
  })
  if (!r.ok) throw Error('Sleutel en app komen niet overeen.')
  const app = await r.json()
  if (app.owner.login !== '3012WD' || app.name !== rollen[rol].naam)
    throw Error('Onverwachte eigenaar.')
  const bestand = join(map, rol + '.dpapi')
  const cfg = { id: app.id, slug: app.slug, pem, client_id: app.client_id }
  await writeFile(
    bestand,
    dpapi(Buffer.from(JSON.stringify(cfg)).toString('base64')),
    { flag: 'wx' },
  )
  if ((await configuratie(rol)).pem !== pem)
    throw Error('Controle van de beveiligde kopie mislukt.')
  await unlink(download)
  console.log('Projectsleutel gecontroleerd en beschermd onder Windows: ' + rol)
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (process.argv[2] === 'bewaar-download')
    await bewaarDownload(...process.argv.slice(3))
  else await registreer(process.argv[2])
}
