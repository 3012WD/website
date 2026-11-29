import {
  controleerStructuur,
  paginaSchema,
  leeg,
} from '../src/redactie/model.mjs'
import {
  structuurVan,
  paginaVan,
  renderPagina,
  statusVoorBezoeker,
} from '../src/redactie/pagina.mjs'
export class Fout extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
const antwoord = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  })
export async function behandel(
  req,
  { rol, opslag, asset, catalogus, omgeving },
) {
  try {
    if (!['hoofdredacteur', 'redacteur'].includes(rol))
      throw new Fout(403, 'Een persoonlijk redactieaccount is vereist.')
    const url = new URL(req.url),
      hoofd = rol === 'hoofdredacteur',
      api = url.pathname.startsWith('/api/')
    if (!api) {
      if (!['GET', 'HEAD'].includes(req.method))
        throw new Fout(405, 'Onbekende handeling.')
      if (
        (/^\/_interne-media/i.test(url.pathname) && !hoofd) ||
        /^\/_(basis|redactie)/i.test(url.pathname) ||
        /%|\\/.test(url.pathname)
      )
        throw new Fout(404, 'Niet gevonden.')
      // Only the published tree is accessible as static content. Source templates use /api/voorbeeld.
      return asset(url.pathname)
    }
    const { db, versie } = await opslag.lees(),
      cat = await catalogus()
    const structuur = structuurVan(db, cat, true),
      live = structuurVan(db, cat)
    const id = url.searchParams.get('id') || '/'
    const p = structuur.paginas.find((p) => p.id === id)
    const conceptBronnen = new Map(structuur.paginas.map((k) => [k.bron, k])),
      liveBronnen = new Map(live.paginas.map((k) => [k.bron, k]))
    const toegestaan = (k) =>
      k &&
      (hoofd ||
        (statusVoorBezoeker(k, conceptBronnen, cat) !== 'intern' &&
          !live.paginas.some(
            (v) =>
              v.id === k.id &&
              statusVoorBezoeker(v, liveBronnen, cat) === 'intern',
          )))
    if (req.method === 'GET') {
      if (url.pathname === '/api/sessie')
        return antwoord({
          rol,
          omgeving,
          versie,
          paginas: structuur.paginas.filter(toegestaan),
          beelden: cat.beelden,
        })
      if (id === 'structuur' && !hoofd)
        throw new Fout(403, 'Alleen voor hoofdredacteurs.')
      if (id !== 'structuur' && !toegestaan(p))
        throw new Fout(404, 'Pagina onbekend.')
      const r = db.documenten[id] || {}
      const inhoud = id === 'structuur' ? structuur : paginaVan(db, id, true)
      if (url.pathname === '/api/document')
        return antwoord({
          versie,
          inhoud,
          activiteit: cat.activiteiten[id],
          historiek: (r.historiek || []).map((h) => ({
            tijd: h.tijd,
            id: h.id,
          })),
        })
      if (url.pathname === '/api/voorbeeld' && p?.pad) {
        const basis = await asset('/_basis' + (p.bron || '/') + 'index.html')
        if (!basis.ok)
          throw new Fout(503, 'De bronpagina is nog niet beschikbaar.')
        const html = renderPagina(
          await basis.text(),
          p,
          inhoud,
          structuur,
          cat,
          db,
          true,
        )
        return new Response(html, {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex',
            'Content-Security-Policy':
              "frame-ancestors 'self'; form-action 'none'",
          },
        })
      }
      throw new Fout(404, 'Onbekende handeling.')
    }
    if (req.method !== 'POST' || url.pathname !== '/api/document')
      throw new Fout(405, 'Onbekende handeling.')
    if (
      req.headers.get('origin') !== url.origin ||
      !req.headers.get('content-type')?.startsWith('application/json')
    )
      throw new Fout(403, 'Ongeldige aanvraag.')
    if (id === 'structuur' && !hoofd)
      throw new Fout(403, 'Alleen de hoofdredactie beheert de structuur.')
    if (id !== 'structuur' && !toegestaan(p))
      throw new Fout(404, 'Pagina onbekend.')
    const raw = await req.text()
    if (raw.length > 1200000) throw new Fout(413, 'Deze wijziging is te groot.')
    const body = JSON.parse(raw)
    if (body.versie !== versie)
      throw new Fout(
        409,
        'Iemand heeft intussen opgeslagen. Je eigen wijzigingen staan nog in beeld. Herlaad de laatste versie vóór je verdergaat.',
      )
    const r = db.documenten[id] || { historiek: [] }
    if (!['bewaren', 'publiceren', 'herstellen'].includes(body.actie))
      throw new Fout(400, 'Onbekende handeling.')
    let waarde = body.inhoud
    if (body.actie === 'herstellen') {
      const h = r.historiek.find((h) => h.id === body.herstel)
      if (!h) throw new Fout(404, 'Versie onbekend.')
      waarde = h.inhoud
    }
    try {
      waarde =
        id === 'structuur'
          ? controleerStructuur(waarde, cat.paginas)
          : paginaSchema.parse(waarde)
      if (id !== 'structuur') {
        if (waarde.activiteit && !cat.activiteiten[id])
          throw Error('Geen gedeelde activiteit.')
        for (const map of [
          waarde.teksten,
          waarde.beelden,
          waarde.links,
          waarde.volgorde,
        ]) {
          if (Object.keys(map).some((k) => !k.startsWith('p-')))
            throw Error('Dit onderdeel hoort bij de hoofdredactie.')
        }
      }
    } catch {
      throw new Fout(
        422,
        'Controleer de velden, de paginaboom en de toegestane huisstijlkeuzes.',
      )
    }
    const vorige =
      r.concept ??
      r.publicatie ??
      (id === 'structuur' ? { paginas: cat.paginas, globaal: leeg() } : leeg())
    if (JSON.stringify(vorige) !== JSON.stringify(waarde))
      r.historiek = [
        {
          id: crypto.randomUUID(),
          tijd: new Date().toISOString(),
          inhoud: vorige,
        },
        ...r.historiek,
      ].slice(0, 20)
    r.concept = waarde
    if (body.actie === 'publiceren') r.publicatie = waarde
    db.documenten[id] = r
    const nieuw = await opslag.schrijf(db, versie, body.actie)
    return antwoord({
      versie: nieuw,
      bericht:
        body.actie === 'publiceren'
          ? 'Publicatie opgeslagen. De website wordt opgebouwd.'
          : body.actie === 'herstellen'
            ? 'Eerdere versie hersteld als concept.'
            : 'Concept bewaard.',
    })
  } catch (e) {
    return antwoord(
      {
        fout:
          e instanceof Fout
            ? e.message
            : 'De dienst kon de aanvraag niet verwerken.',
      },
      e instanceof Fout ? e.status : 500,
    )
  }
}
