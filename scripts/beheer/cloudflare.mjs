import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { dpapi } from './github-app.mjs'
const map = join(process.env.LOCALAPPDATA || '.', '3012WD', 'beheer')
export async function cloudflare(soort) {
  if (!['beheer', 'uitrol'].includes(soort)) throw Error('Ongeldige omgeving')
  return JSON.parse(
    Buffer.from(
      dpapi(await readFile(join(map, 'cf-' + soort + '.dpapi'), 'utf8'), true),
      'base64',
    ).toString(),
  )
}
async function ontvang(soort, account, port) {
  if (!['beheer', 'uitrol'].includes(soort) || !/^[a-f0-9]{32}$/.test(account))
    throw Error('Geef een geverifieerd account op.')
  if (dpapi(dpapi('controle'), true) !== 'controle')
    throw Error('De beveiligde opslag werkt niet.')
  const nonce = randomBytes(20).toString('hex'),
    o = 'http://127.0.0.1:' + port
  const s = createServer(async (req, res) => {
    if (req.headers.host !== new URL(o).host) {
      res.writeHead(403)
      res.end()
      return
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    if (req.method === 'GET' && req.url === '/') {
      res.end(
        '<html lang="nl"><h1>3012WD · Cloudflare ' +
          soort +
          '</h1><form method="post"><input type="hidden" name="controle" value="' +
          nonce +
          '"><label>Cloudflare-projecttoken <input type="password" name="token" autocomplete="off" required></label> <button>Beveiligd opslaan</button></form></html>',
      )
      return
    }
    if (req.method !== 'POST' || req.headers.origin !== o || req.url !== '/') {
      res.writeHead(403)
      res.end()
      return
    }
    try {
      const data = []
      let bytes = 0
      for await (const buf of req) {
        bytes += buf.length
        if (bytes > 8192) throw Error()
        data.push(buf)
      }
      const q = new URLSearchParams(Buffer.concat(data).toString())
      if (q.get('controle') !== nonce) throw Error()
      const token = q.get('token').trim()
      const test = await fetch(
        'https://api.cloudflare.com/client/v4/accounts/' +
          account +
          '/workers/scripts',
        { headers: { Authorization: 'Bearer ' + token } },
      )
      if (!test.ok) throw Error()
      const cfg = Buffer.from(JSON.stringify({ account, token })).toString(
        'base64',
      )
      await mkdir(map, { recursive: true })
      await writeFile(join(map, 'cf-' + soort + '.dpapi'), dpapi(cfg), {
        flag: 'wx',
      })
      res.end(
        '<h1>Verenigingsaccount gecontroleerd</h1><p>Het projecttoken staat in de beveiligde lokale opslag.</p>',
      )
      s.close()
    } catch {
      res.statusCode = 422
      res.end('Het token kon niet worden geverifieerd of is al opgeslagen.')
    }
  })
  s.listen(Number(port), '127.0.0.1', () => console.log('Open ' + o + '/'))
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await ontvang(...process.argv.slice(2))
