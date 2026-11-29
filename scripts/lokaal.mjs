import { createServer } from 'node:http'
import { readFile, writeFile, rename, mkdir, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { behandel, Fout } from '../server/redactie.mjs'
import {
  renderPagina,
  structuurVan,
  paginaVan,
  statusVoorBezoeker,
} from '../src/redactie/pagina.mjs'
const basis = resolve('.wd/werkplaats'),
  bestand = resolve(process.env.WD_LOKAAL_BESTAND || '.wd/lokaal.json')
const cat = JSON.parse(
  await readFile(resolve(basis, '_redactie/catalogus.json'), 'utf8'),
)
const rol = process.env.WD_LOKALE_ROL || 'hoofdredacteur'
const poort = Number(process.env.PORT || 4321),
  origin = 'http://127.0.0.1:' + poort
const hash = (s) => createHash('sha256').update(s).digest('hex')
let slot = Promise.resolve()
const opslag = {
  async lees() {
    let s
    try {
      s = await readFile(bestand, 'utf8')
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
      s = '{"documenten":{}}'
    }
    return { db: JSON.parse(s), versie: hash(s) }
  },
  schrijf(db, oud) {
    const werk = slot.then(async () => {
      if ((await this.lees()).versie !== oud)
        throw new Fout(409, 'Deze versie is intussen gewijzigd.')
      const s = JSON.stringify(db)
      await mkdir(resolve(bestand, '..'), { recursive: true })
      await writeFile(bestand + '.nieuw', s)
      await rename(bestand + '.nieuw', bestand)
      return hash(s)
    })
    slot = werk.catch(() => {})
    return werk
  },
}
const typen = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.ics': 'text/calendar',
  '.mp3': 'audio/mpeg',
}
async function asset(p) {
  let f = resolve(basis, '.' + p)
  if (f !== basis && !f.startsWith(basis + sep))
    return new Response(null, { status: 404 })
  try {
    if ((await stat(f)).isDirectory()) f = resolve(f, 'index.html')
    return new Response(await readFile(f), {
      headers: {
        'Content-Type': typen[extname(f)] || 'application/octet-stream',
      },
    })
  } catch {
    return new Response('Niet gevonden', { status: 404 })
  }
}
const server = createServer(async (req, res) => {
  try {
    if (req.headers.host !== '127.0.0.1:' + poort) {
      res.writeHead(403)
      res.end()
      return
    }
    const url = new URL(req.url, origin)
    let r
    if (
      !url.pathname.startsWith('/api/') &&
      url.pathname.endsWith('/') &&
      !url.pathname.startsWith('/beheer')
    ) {
      const { db } = await opslag.lees(),
        s = structuurVan(db, cat)
      const p = s.paginas.find((p) => p.pad === url.pathname)
      if (
        p &&
        statusVoorBezoeker(
          p,
          new Map(s.paginas.map((k) => [k.bron, k])),
          cat,
        ) === 'openbaar'
      ) {
        const html = await asset(
          '/_basis' + (p.bron || '/') + 'index.html',
        ).then((x) => x.text())
        r = new Response(
          renderPagina(html, p, paginaVan(db, p.id), s, cat, db),
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        )
      } else if (p || cat.paginas.some((p) => p.pad === url.pathname))
        r = new Response('Niet gevonden', { status: 404 })
    }
    if (!r) {
      const chunks = []
      let grootte = 0
      for await (const chunk of req) {
        grootte += chunk.length
        if (grootte > 1500000) {
          res.writeHead(413)
          res.end()
          return
        }
        chunks.push(chunk)
      }
      r = await behandel(
        new Request(url, {
          method: req.method,
          headers: req.headers,
          ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
        }),
        {
          rol,
          opslag,
          catalogus: async () => cat,
          asset,
          omgeving: 'lokale ontwikkeling',
        },
      )
    }
    res.writeHead(r.status, Object.fromEntries(r.headers))
    res.end(
      req.method === 'HEAD' ? undefined : Buffer.from(await r.arrayBuffer()),
    )
  } catch (err) {
    console.error(err.message)
    res.writeHead(500)
    res.end('De lokale dienst kon de pagina niet openen.')
  }
})
server.listen(poort, '127.0.0.1', () =>
  console.log('3012WD: ' + origin + '/beheer/werkplaats/'),
)
