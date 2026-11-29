import { createServer } from 'node:http'
import { writeFile, mkdir } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
const poort = 58086,
  origin = 'http://127.0.0.1:' + poort,
  nonce = randomBytes(20).toString('hex')
const s = createServer(async (q, r) => {
  if (q.headers.host !== '127.0.0.1:' + poort) {
    r.writeHead(403)
    r.end()
    return
  }
  r.setHeader('Content-Type', 'text/html;charset=utf-8')
  r.setHeader('Cache-Control', 'no-store')
  if (q.method === 'GET' && q.url === '/') {
    r.end(
      '<h1>Firebase-webconfiguratie van 3012WD</h1><form method="post"><input type="hidden" name="nonce" value="' +
        nonce +
        '"><label>Webconfiguratie <input name="config" type="password"></label><button>Opslaan</button></form>',
    )
    return
  }
  if (q.method !== 'POST' || q.headers.origin !== origin || q.url !== '/') {
    r.writeHead(403)
    r.end()
    return
  }
  try {
    let raw = ''
    for await (const b of q) {
      raw += b
      if (raw.length > 3000) throw Error()
    }
    const p = new URLSearchParams(raw),
      c = JSON.parse(p.get('config'))
    if (
      p.get('nonce') !== nonce ||
      !['wd-productie', 'wd-ontwikkeling'].includes(c.projectId) ||
      !/^AIza[A-Za-z0-9_-]{35}$/.test(c.apiKey)
    )
      throw Error()
    await mkdir('.wd', { recursive: true })
    await writeFile(
      '.wd/' + c.projectId + '.json',
      JSON.stringify({ projectId: c.projectId, apiKey: c.apiKey }),
    )
    r.end('<h1>Appconfiguratie opgeslagen voor ' + c.projectId + '</h1>')
  } catch {
    r.statusCode = 422
    r.end('Ongeldige projectconfiguratie.')
  }
})
s.listen(poort, '127.0.0.1', () => console.log(origin + '/'))
