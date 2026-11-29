import { nieuwsbrieftest } from './nieuwsbrief.mjs'
import { createRemoteJWKSet, jwtVerify, importPKCS8, SignJWT } from 'jose'
import { behandel, Fout } from './redactie.mjs'
const sleutels = new Map()
async function identiteit(req, env) {
  if (
    !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_TEAM || '') ||
    !env.ACCESS_AUD
  )
    return null
  const token = req.headers.get('Cf-Access-Jwt-Assertion')
  if (!token) return null
  const issuer = 'https://' + env.ACCESS_TEAM
  if (!sleutels.has(issuer))
    sleutels.set(
      issuer,
      createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs')),
    )
  const { payload } = await jwtVerify(token, sleutels.get(issuer), {
    issuer,
    audience: env.ACCESS_AUD,
    algorithms: ['RS256'],
  })
  const email = String(payload.email || '').toLowerCase()
  if (!email) return null
  const leden = (s) =>
    (s || '')
      .toLowerCase()
      .split(',')
      .map((t) => t.trim())
  return leden(env.HOOFDREDACTIE).includes(email)
    ? 'hoofdredacteur'
    : leden(env.REDACTIE).includes(email)
      ? 'redacteur'
      : null
}
const enc = (v) =>
  btoa(
    Array.from(new TextEncoder().encode(v), (n) => String.fromCharCode(n)).join(
      '',
    ),
  )
const dec = (v) =>
  new TextDecoder().decode(Uint8Array.from(atob(v), (x) => x.charCodeAt(0)))
async function opslag(env) {
  if (
    !['main', 'dev'].includes(env.INHOUD_TAK) ||
    env.INHOUD_REPO !== '3012WD/website-inhoud'
  )
    throw Error('Ongeldige inhoudsconfiguratie')
  const ondertekening = await importPKCS8(
    env.GH_APP_PKCS8.replaceAll('\\n', '\n'),
    'RS256',
  )
  const nu = Math.floor(Date.now() / 1000)
  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuedAt(nu - 30)
    .setExpirationTime(nu + 540)
    .setIssuer(env.GH_APP_ID)
    .sign(ondertekening)
  const headers = {
    'User-Agent': '3012WD-redactie',
    'Content-Type': 'application/json',
    Accept: 'application/vnd.github+json',
  }
  const auth = await fetch(
    'https://api.github.com/app/installations/' +
      env.GH_INSTALLATIE +
      '/access_tokens',
    {
      method: 'POST',
      headers: { ...headers, Authorization: 'Bearer ' + jwt },
      body: JSON.stringify({
        repositories: ['website-inhoud'],
        permissions: { contents: 'write' },
      }),
    },
  )
  if (!auth.ok) throw Error('De installatieaanmelding mislukte.')
  headers.Authorization = 'Bearer ' + (await auth.json()).token
  const adres =
    'https://api.github.com/repos/' +
    env.INHOUD_REPO +
    '/contents/redactie/toestand.json'
  return {
    async lees() {
      const r = await fetch(adres + '?ref=' + env.INHOUD_TAK, {
        headers,
        cache: 'no-store',
      })
      if (r.status === 404) return { db: { documenten: {} }, versie: 'leeg' }
      if (!r.ok) throw Error('Leesfout')
      const f = await r.json()
      let tekst
      if (f.content) tekst = dec(f.content)
      else {
        const raw = await fetch(
          'https://api.github.com/repos/' +
            env.INHOUD_REPO +
            '/git/blobs/' +
            f.sha,
          {
            headers: { ...headers, Accept: 'application/vnd.github.raw+json' },
            cache: 'no-store',
          },
        )
        if (!raw.ok) throw Error('Leesfout')
        tekst = await raw.text()
      }
      return { db: JSON.parse(tekst), versie: f.sha }
    },
    async schrijf(db, oud, actie) {
      const r = await fetch(adres, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          message: 'Webredactie · ' + actie,
          branch: env.INHOUD_TAK,
          content: enc(JSON.stringify(db)),
          ...(oud === 'leeg' ? {} : { sha: oud }),
        }),
      })
      if (r.status === 409 || r.status === 422)
        throw new Fout(
          409,
          'Een andere redacteur heeft net opgeslagen. Herlaad de nieuwste versie.',
        )
      if (!r.ok) throw Error('Schrijffout')
      return (await r.json()).content.sha
    },
  }
}
export default {
  async fetch(req, env) {
    let rol
    try {
      rol = await identiteit(req, env)
    } catch {}
    if (!rol)
      return new Response('Persoonlijke redactietoegang vereist.', {
        status: 403,
      })
    const url = new URL(req.url)
    const asset = (p) =>
      env.ASSETS.fetch(
        new Request(
          new URL(p.endsWith('/') ? p + 'index.html' : p, url.origin),
        ),
      )
    const pad = url.pathname
    if (env.INHOUD_TAK === 'dev' && pad.startsWith('/buurtapi/')) {
      const doel = new URL(req.url)
      doel.pathname = pad.slice('/buurtapi'.length)
      if (req.method === 'GET' && (doel.pathname === '/publiek' || doel.pathname.startsWith('/foto/')))
        doel.searchParams.set('proef', '1')
      const intern = new Request(doel, req)
      intern.headers.delete('Cookie')
      intern.headers.delete('Cf-Access-Jwt-Assertion')
      return env.PORTAAL.fetch(intern)
    }
    if (pad === '/_nieuwsbrief') return nieuwsbrieftest(req, env, asset)
    if (pad === '/' && env.INHOUD_TAK === 'main')
      return Response.redirect(url.origin + '/beheer/werkplaats/', 302)
    try {
      const r = await behandel(req, {
        rol,
        opslag: pad.startsWith('/api/') ? await opslag(env) : null,
        asset,
        catalogus: async () =>
          await (await asset('/_redactie/catalogus.json')).json(),
        omgeving: env.INHOUD_TAK === 'main' ? 'productie' : 'ontwikkeling',
      })
      const uitvoer = new Response(r.body, r)
      uitvoer.headers.set('Cache-Control', 'private, no-store')
      uitvoer.headers.set('X-Robots-Tag', 'noindex')
      return uitvoer
    } catch {
      return new Response('De redactie is tijdelijk niet beschikbaar.', {
        status: 503,
      })
    }
  },
}
