import { cloudflare } from './cloudflare.mjs'
import { spawnSync } from 'node:child_process'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
export async function verbinding(soort = 'beheer') {
  const c = await cloudflare(soort)
  async function vraag(pad, method = 'GET', body) {
    const r = await fetch(
      'https://api.cloudflare.com/client/v4/accounts/' + c.account + '/' + pad,
      {
        method,
        headers: {
          Authorization: 'Bearer ' + c.token,
          'Content-Type': 'application/json',
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      },
    )
    const j = await r.json()
    if (!r.ok || !j.success)
      throw Error(
        pad +
          ' · ' +
          r.status +
          ' · ' +
          (j.errors || []).map((e) => e.message).join(', '),
      )
    return j.result
  }
  function wrangler(args, opt = {}) {
    const r = spawnSync(
      process.execPath,
      [resolve('node_modules/wrangler/bin/wrangler.js'), ...args],
      {
        ...opt,
        env: {
          ...process.env,
          ...opt.env,
          CLOUDFLARE_API_TOKEN: c.token,
          CLOUDFLARE_ACCOUNT_ID: c.account,
          WRANGLER_SEND_METRICS: 'false',
        },
        stdio: opt.input ? ['pipe', 'inherit', 'inherit'] : 'inherit',
        windowsHide: true,
      },
    )
    if (r.status !== 0) throw Error('Wrangler is gestopt.')
  }
  return { vraag, wrangler, account: c.account }
}
if (process.argv[2] === 'databanken') {
  const { vraag, wrangler } = await verbinding()
  const huidig = await vraag('d1/database')
  const resultaat = {}
  await mkdir('.wd', { recursive: true })
  for (const tak of ['dev', 'main']) {
    const naam = '3012wd-portaal-' + tak
    let db = huidig.find((x) => x.name === naam)
    if (!db)
      db = await vraag('d1/database', 'POST', {
        name: naam,
        jurisdiction: 'eu',
      })
    resultaat[tak] = db.uuid
    const config = {
      name: '3012wd-portaal-' + tak,
      main: resolve('diensten/buurtportaal/worker.mjs'),
      compatibility_date: '2026-11-20',
      workers_dev: false,
      preview_urls: false,
      d1_databases: [
        {
          binding: 'DB',
          database_name: naam,
          database_id: db.uuid,
          jurisdiction: 'eu',
        },
      ],
    }
    const f = '.wd/portaal-' + tak + '.json'
    await writeFile(f, JSON.stringify(config))
    wrangler([
      'd1',
      'execute',
      'DB',
      '--config',
      f,
      '--remote',
      '--file',
      'diensten/buurtportaal/schema.sql',
      '--yes',
    ])
    console.log(naam + ' ingericht.')
  }
  await writeFile('.wd/databanken.json', JSON.stringify(resultaat))
}
