const codepatroon = /^[a-f0-9]{64}$/
const terug =
  '<p><a href="/nieuwsbrief/">Terug naar de nieuwsbriefpagina</a></p>'
function pagina(titel, inhoud, status = 200) {
  return new Response(
    '<!doctype html><html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' +
      titel +
      ' · 3012WD</title><style>body{max-width:44rem;margin:3rem auto;padding:1rem;font:18px/1.55 system-ui;color:#244b3f}button{font:inherit;padding:.4rem 1rem}</style></head><body><main><h1>' +
      titel +
      '</h1>' +
      inhoud +
      terug +
      '</main></body></html>',
    {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'Referrer-Policy': 'strict-origin',
        'X-Robots-Tag': 'noindex',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'self'",
      },
    },
  )
}
const meldingen = {
  aanvragen:
    'Als je inschrijving nog moet worden bevestigd, ontvang je hiervoor een e-mail.',
  uitschrijflink:
    'Als dit adres een actieve inschrijving heeft, ontvang je een persoonlijke afmeldlink.',
  bevestigen: 'Je inschrijving is bevestigd.',
  afmelden: 'Je bent uitgeschreven.',
  ongeldig: 'Deze link is verlopen of al verwerkt.',
  bezet: 'Probeer het over een ogenblik opnieuw.',
}
export async function nieuwsbrieftest(req, env, asset, verstuur = fetch) {
  if (env.INHOUD_TAK !== 'dev') return new Response(null, { status: 404 })
  const url = new URL(req.url)
  if (req.method === 'GET') {
    const actie = url.searchParams.get('actie'),
      code = url.searchParams.get('code') || ''
    if (!['bevestigen', 'afmelden'].includes(actie) || !codepatroon.test(code))
      return pagina('Nieuwsbrief', '<p>Deze link is ongeldig.</p>', 400)
    const knop =
      actie === 'bevestigen' ? 'Inschrijving bevestigen' : 'Uitschrijven'
    return pagina(
      knop,
      '<form method="post" action="/_nieuwsbrief"><input type="hidden" name="actie" value="' +
        actie +
        '"><input type="hidden" name="code" value="' +
        code +
        '"><button>' +
        knop +
        '</button></form>',
    )
  }
  if (req.method !== 'POST' || req.headers.get('origin') !== url.origin)
    return new Response(null, { status: 403 })
  if (
    !req.headers
      .get('content-type')
      ?.startsWith('application/x-www-form-urlencoded')
  )
    return new Response(null, { status: 415 })
  const invoer = await req.text()
  if (invoer.length > 2048) return new Response(null, { status: 413 })
  const p = new URLSearchParams(invoer),
    actie = p.get('actie')
  if (
    !['aanvragen', 'uitschrijflink', 'bevestigen', 'afmelden'].includes(actie)
  )
    return new Response(null, { status: 400 })
  const data = new URLSearchParams({ actie })
  if (actie === 'bevestigen' || actie === 'afmelden') {
    if (!codepatroon.test(p.get('code') || ''))
      return pagina('Nieuwsbrief', '<p>Ongeldige code.</p>', 400)
    data.set('code', p.get('code'))
  } else {
    const adres = (p.get('adres') || '').trim()
    if (
      !adres ||
      adres.length > 254 ||
      (actie === 'aanvragen' && p.get('toestemming') !== 'ja')
    )
      return pagina(
        'Nieuwsbrief',
        '<p>Controleer het adres en je keuze.</p>',
        400,
      )
    data.set('adres', adres)
    if (actie === 'aanvragen') data.set('toestemming', 'ja')
  }
  try {
    const { adres } = await (await asset('/_redactie/nieuwsbrief.json')).json()
    if (
      !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(adres) ||
      !env.NIEUWSBRIEF_SLEUTEL
    )
      throw Error()
    data.set('dienstsleutel', env.NIEUWSBRIEF_SLEUTEL)
    const response = await verstuur(adres, {
      method: 'POST',
      body: data,
      redirect: 'follow',
      signal: AbortSignal.timeout(25000),
    })
    if (!response.ok) throw Error()
    const uit = await response.json()
    if (!Object.hasOwn(meldingen, uit.uitkomst)) throw Error()
    return pagina(
      'Nieuwsbrief',
      '<p>' + meldingen[uit.uitkomst] + '</p>',
      uit.uitkomst === 'bezet' ? 503 : 200,
    )
  } catch {
    return pagina(
      'Nieuwsbrief',
      '<p>De nieuwsbriefdienst is tijdelijk niet beschikbaar.</p>',
      503,
    )
  }
}
