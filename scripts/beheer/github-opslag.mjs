import { projectToken, configuratie } from './github-app.mjs'
import { cloudflare } from './cloudflare.mjs'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import sodium from 'libsodium-wrappers'
const [actie, repo, map] = process.argv.slice(2)
if (!['website', 'website-inhoud'].includes(repo))
  throw Error('Kies een verenigingsrepository.')
const rechten =
  actie === 'schrijven'
    ? { contents: 'write', workflows: 'write' }
    : actie === 'instellen'
      ? { secrets: 'write', contents: 'read' }
      : { contents: 'read', actions: 'read' }
const { token } = await projectToken('inrichting', repo, rechten)
const base = 'https://api.github.com/repos/3012WD/' + repo,
  headers = {
    Authorization: 'Bearer ' + token,
    'User-Agent': '3012WD-beheer',
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  }
async function vraag(p, m = 'GET', body) {
  const r = await fetch(base + p, {
    method: m,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (!r.ok) throw Error('GitHub ' + r.status + ' · ' + p)
  return r.status === 204 ? null : r.json()
}
try {
  const r = await vraag('')
  if (r.owner.login !== '3012WD' || r.private !== (repo === 'website-inhoud'))
    throw Error('Verkeerde eigenaar of zichtbaarheid.')
  if (actie === 'instellen') {
    await sodium.ready
    const sleutel = await vraag('/actions/secrets/public-key')
    const geheim = async (k, v) => {
      const cipher = sodium.crypto_box_seal(
        sodium.from_string(String(v)),
        sodium.from_base64(sleutel.key, sodium.base64_variants.ORIGINAL),
      )
      await vraag('/actions/secrets/' + k, 'PUT', {
        key_id: sleutel.key_id,
        encrypted_value: sodium.to_base64(
          cipher,
          sodium.base64_variants.ORIGINAL,
        ),
      })
      console.log('GitHub-instelling gereed: ' + k)
    }
    const app = await configuratie(
      repo === 'website' ? 'redactie' : 'publicatie',
    )
    if (repo === 'website') {
      await geheim('INHOUD_APP_ID', app.id)
      await geheim('INHOUD_APP_SLEUTEL', app.pem)
      const cf = await cloudflare('uitrol')
      await geheim('CLOUDFLARE_API_TOKEN', cf.token)
      await geheim('CLOUDFLARE_ACCOUNT_ID', cf.account)
    } else {
      await geheim('PUBLICATIE_APP_ID', app.id)
      await geheim('PUBLICATIE_APP_SLEUTEL', app.pem)
    }
  } else if (actie === 'schrijven') {
    const cwd = resolve(map),
      url = 'https://github.com/3012WD/' + repo + '.git'
    const git = (args, env = {}) =>
      spawnSync('git', args, {
        cwd,
        env: { ...process.env, ...env },
        encoding: 'utf8',
        windowsHide: true,
      })
    if (git(['remote', 'get-url', 'origin']).stdout.trim() !== url)
      throw Error('Onverwachte Git-bestemming.')
    const gitEnv = {
      GIT_CONFIG_COUNT: '2',
      GIT_CONFIG_KEY_0: 'http.' + url + '.extraheader',
      GIT_CONFIG_VALUE_0:
        'Authorization: Basic ' +
        Buffer.from('x-access-token:' + token).toString('base64'),
      GIT_CONFIG_KEY_1: 'credential.helper',
      GIT_CONFIG_VALUE_1: '',
      GIT_TERMINAL_PROMPT: '0',
    }
    for (const tak of ['main', 'dev']) {
      const x = git(['push', '-u', 'origin', tak], gitEnv)
      if (x.status !== 0)
        throw Error(
          'Push geweigerd: ' + x.stderr.replaceAll(token, '[afgeschermd]'),
        )
      console.log(repo + ' ' + tak + ' is overgebracht.')
    }
  } else if (actie === 'status') {
    const branches = await vraag('/branches')
    console.log(
      JSON.stringify({
        repository: r.full_name,
        privaat: r.private,
        takken: branches.map((b) => [b.name, b.commit.sha]),
      }),
    )
    const runs = await vraag('/actions/runs?per_page=3')
    console.log(
      runs.workflow_runs.map((o) => [
        o.name,
        o.status,
        o.conclusion,
        o.html_url,
      ]),
    )
  } else throw Error('Onbekende handeling.')
} finally {
  await fetch('https://api.github.com/installation/token', {
    method: 'DELETE',
    headers,
  })
}
