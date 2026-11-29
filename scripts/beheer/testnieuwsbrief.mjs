import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { verbinding } from './cloud-omgeving.mjs'
const bron = 'diensten/nieuwsbrief/',
  host = '127.0.0.1:58121',
  origin = 'http://' + host
const nonce = randomBytes(24).toString('hex')
createServer(async (req, res) => {
  if (req.headers.host !== host) {
    res.writeHead(403)
    res.end()
    return
  }
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'GET' && req.url === '/code') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end(
      (
        await Promise.all(
          ['inschrijving/Inschrijving.gs', 'ontwikkeling/Register.gs'].map(
            (f) => readFile(bron + f, 'utf8'),
          ),
        )
      ).join('\n'),
    )
    return
  }
  if (req.method === 'GET' && req.url === '/sleutel') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(
      '<h1>Nieuwsbriefkoppeling · dev</h1><form method="post"><input type="hidden" name="nonce" value="' +
        nonce +
        '"><label>Dienstsleutel <input type="password" name="sleutel" autocomplete="off" required></label><button>Beveiligd koppelen</button></form>',
    )
    return
  }
  if (
    req.method !== 'POST' ||
    req.url !== '/sleutel' ||
    req.headers.origin !== origin
  ) {
    res.writeHead(403)
    res.end()
    return
  }
  try {
    let invoer = ''
    for await (const stuk of req) {
      invoer += stuk
      if (invoer.length > 8192) throw Error()
    }
    const velden = new URLSearchParams(invoer),
      sleutel = velden.get('sleutel')
    if (velden.get('nonce') !== nonce || !/^[a-f0-9]{64}$/.test(sleutel))
      throw Error()
    const { wrangler } = await verbinding()
    wrangler(['secret', 'bulk', '--env', 'dev'], {
      input: JSON.stringify({ NIEUWSBRIEF_SLEUTEL: sleutel }),
    })
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end('<h1>Nieuwsbriefsleutel gekoppeld aan dev</h1>')
  } catch {
    res.statusCode = 422
    res.end('De koppeling is niet opgeslagen.')
  }
}).listen(58121, '127.0.0.1', () => console.log(origin + '/code'))
