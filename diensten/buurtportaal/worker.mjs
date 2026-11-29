import { Opslag } from './opslag.mjs';
import { eis, isId, Portaalfout } from './model.mjs';
import { aanmeldPagina, aanmeldScript } from './aanmelden.mjs';
import { uploadFoto, leesFoto } from './fotos.mjs';
const lijst = (waarde) =>
  (waarde || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

async function gebruiker(request, env) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
  eis(token && token.length < 10000, 401, 'Log in met een bevestigd buurtaccount.');
  eis(env.FIREBASE_PROJECT && env.FIREBASE_API_KEY, 503, 'De aanmelding is nog niet geactiveerd.');
  let claims;
  try {
    claims = JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')));
  } catch {}
  eis(
    claims &&
      claims.aud === env.FIREBASE_PROJECT &&
      claims.iss === 'https://securetoken.google.com/' + env.FIREBASE_PROJECT &&
      claims.exp > Date.now() / 1000 &&
      claims.email_verified === true,
    401,
    'Je aanmelding is verlopen of je adres is nog niet bevestigd.',
  );
  // Firebase valideert de ondertekening en geeft het actuele account bij dit token.
  const r = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' +
      encodeURIComponent(env.FIREBASE_API_KEY),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
    },
  );
  eis(r.ok, r.status >= 500 ? 503 : 401, 'De aanmelding kon niet worden bevestigd.');
  const account = (await r.json()).users?.[0];
  eis(
    account &&
      account.localId === claims.sub &&
      account.emailVerified &&
      !account.disabled &&
      (!account.validSince || claims.auth_time >= Number(account.validSince)),
    401,
    'Dit account is niet actief of moet opnieuw inloggen.',
  );
  if (env.MODUS === 'interne-proef')
    eis(
      lijst(env.PROEF_UIDS).includes(account.localId),
      403,
      'Dit portaal is alleen beschikbaar voor de aangeduide proefaccounts.',
    );
  return {
    uid: account.localId,
    email: account.email,
    redacteur: lijst(env.REDACTIE_UIDS).includes(account.localId),
  };
}
async function leesInvoer(request) {
  eis(
    request.headers.get('Content-Type')?.split(';')[0] === 'application/json',
    415,
    'Gebruik JSON voor deze aanvraag.',
  );
  const lezer = request.body?.getReader();
  eis(lezer, 400, 'De bijdrage ontbreekt.');
  const delen = [];
  let grootte = 0;
  while (true) {
    const { done, value } = await lezer.read();
    if (done) break;
    grootte += value.byteLength;
    if (grootte > 65536) {
      await lezer.cancel();
      throw new Portaalfout(413, 'De bijdrage is te lang.');
    }
    delen.push(value);
  }
  let data;
  try {
    data = JSON.parse(await new Blob(delen).text());
  } catch {}
  eis(data && typeof data === 'object' && !Array.isArray(data), 400, 'Ongeldige bijdrage.');
  return data;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url),
      oorsprong = request.headers.get('Origin') ?? '';
    const toegestaan = lijst(env.SITE_ORIGINS);
    const headers = {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      Vary: 'Origin',
    };
    if (toegestaan.includes(oorsprong))
      Object.assign(headers, {
        'Access-Control-Allow-Origin': oorsprong,
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      });
    const antwoord = (data, status = 200) => Response.json(data, { status, headers });
    try {
      eis(
        ['interne-proef', 'publiek'].includes(env.MODUS) &&
          env.DB &&
          (env.MODUS === 'interne-proef' || (env.FIREBASE_PROJECT && env.FIREBASE_API_KEY)) &&
          toegestaan.length,
        503,
        'Het buurtportaal is nog niet geactiveerd.',
      );
      eis(
        !oorsprong || oorsprong === url.origin || toegestaan.includes(oorsprong),
        403,
        'Deze site heeft geen toegang tot het buurtportaal.',
      );
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      const opslag = new Opslag(env.DB);
      if (request.method === 'GET' && url.pathname === '/publiek') {
        return antwoord(
          env.MODUS === 'interne-proef' && url.searchParams.get('proef') !== '1'
            ? []
            : await opslag.publiek(),
        );
      }
      const fotopad = url.pathname.match(/^\/foto\/([a-f0-9-]+)$/);
      if (request.method === 'GET' && fotopad && !url.searchParams.has('concept')) {
        eis(isId(fotopad[1]), 404, 'Foto niet beschikbaar.');
        if (env.MODUS === 'interne-proef')
          eis(url.searchParams.get('proef') === '1', 404, 'Foto niet beschikbaar.');
        const beeld = await leesFoto(env.DB, fotopad[1], url.searchParams.get('maat') === 'klein');
        return new Response(beeld, { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
      }
      if (request.method === 'GET' && url.pathname === '/aanmelden.js')
        return new Response(aanmeldScript, {
          headers: { ...headers, 'Content-Type': 'text/javascript;charset=utf-8' },
        });
      if (request.method === 'GET' && url.pathname === '/aanmelden') {
        eis(env.FIREBASE_PROJECT && env.FIREBASE_API_KEY, 503, 'De aanmelding is nog niet geactiveerd.');
        const origin = url.searchParams.get('oorsprong'),
          nonce = url.searchParams.get('nonce');
        eis(toegestaan.includes(origin) && isId(nonce), 400, 'Open Inloggen vanuit het buurtportaal.');
        return new Response(
          aanmeldPagina({
            sleutel: env.FIREBASE_API_KEY,
            registratie: env.MODUS === 'publiek',
            voorkeur: url.searchParams.get('actie'),
            oorsprong: origin,
            nonce,
          }),
          {
            headers: {
              ...headers,
              'Content-Type': 'text/html;charset=utf-8',
              'Content-Security-Policy':
                "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src https://identitytoolkit.googleapis.com; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
            },
          },
        );
      }
      const u = await gebruiker(request, env);
      if (fotopad && request.method === 'GET' && url.searchParams.has('concept')) {
        const beeld = await leesFoto(env.DB, fotopad[1], url.searchParams.get('maat') === 'klein', u);
        return new Response(beeld, { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
      }
      if (url.pathname === '/foto' && request.method === 'POST') {
        return antwoord(
          { id: await uploadFoto(env.DB, opslag, u, url.searchParams.get('profiel'), request) },
          201,
        );
      }
      if (url.pathname === '/overzicht' && request.method === 'GET')
        return antwoord({
          gebruiker: u,
          interneProef: env.MODUS === 'interne-proef',
          rijen: await opslag.overzicht(u),
        });
      if (url.pathname === '/bijdragen' && request.method === 'POST') {
        const rij = await opslag.opslaan(u, await leesInvoer(request));
        return antwoord({ id: rij.id, fase: rij.fase });
      }
      if (url.pathname === '/beoordeling' && request.method === 'POST') {
        await opslag.beslis(u, await leesInvoer(request));
        return antwoord({ ok: true });
      }
      return antwoord({ melding: 'Deze route bestaat niet.' }, 404);
    } catch (fout) {
      return antwoord(
        {
          melding:
            fout instanceof Portaalfout
              ? fout.message
              : 'Het buurtportaal is tijdelijk niet beschikbaar.',
        },
        fout instanceof Portaalfout ? fout.status : 503,
      );
    }
  },
};
