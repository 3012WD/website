import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { eis, isId, voorstel } from '../diensten/buurtportaal/model.mjs';

export function publieksarchief(data) {
  eis(Array.isArray(data), 400, 'Het publieke overzicht is geen lijst.');
  const gezien = new Set();
  const veilig = data
    .map((r) => {
      eis(r && isId(r.id) && !gezien.has(r.id), 400, 'Ongeldige of dubbele bijdrage.');
      gezien.add(r.id);
      const inhoud = voorstel(r.soort, r);
      if (r.soort === 'activiteit')
        return {
          id: r.id,
          soort: r.soort,
          ...(isId(r.organisatie) ? { organisatie: r.organisatie } : {}),
          ...inhoud,
        };
      // Vrijgegeven contactgegevens en foto's worden vanuit D1 beheerd zodat
      // de vereniging ze van de website kan halen zonder Git-geschiedenis te herschrijven.
      return {
        id: r.id,
        soort: r.soort,
        titel: inhoud.titel,
        intro: inhoud.intro,
        categorie: inhoud.categorie,
        website: inhoud.website,
        logo: inhoud.logo,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  return JSON.stringify(veilig, null, 2) + '\n';
}
async function archiveer() {
  const url = new URL(process.env.PUBLIC_BUURTPORTAAL_API);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw Error('Geef de HTTPS-oorsprong van het eigen buurtportaal.');
  const token = process.env.BUURT_ARCHIEFTOKEN;
  if (!token) throw Error('Het beperkte archieftoken ontbreekt.');
  const feed = await fetch(new URL('/publiek', url), {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!feed.ok) throw Error('Het portaal is niet bereikbaar; de vorige versie blijft staan.');
  const bestand = Buffer.from(publieksarchief(await feed.json()));
  const hash = createHash('sha1')
    .update('blob ' + bestand.length + '\0')
    .update(bestand)
    .digest('hex');
  const doel =
    'https://api.github.com/repos/3012WD/website-inhoud/contents/publicaties/buurtbijdragen.json';
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + token,
    'User-Agent': '3012WD-publicatiearchief',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const vorige = await fetch(doel + '?ref=main', {
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!vorige.ok && vorige.status !== 404)
    throw Error('Het inhoudsarchief kon niet worden gecontroleerd.');
  const sha = vorige.ok ? (await vorige.json()).sha : undefined;
  if (sha === hash) {
    console.log('Het publieke archief is actueel.');
    return;
  }
  const schrijf = await fetch(doel, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      branch: 'main',
      message: 'Werk vrijgegeven buurtbijdragen bij',
      content: bestand.toString('base64'),
      sha,
    }),
  });
  if (!schrijf.ok)
    throw Error(
      'Het archief kon niet worden bijgewerkt (' +
        schrijf.status +
        '). Een volgende uitvoering probeert opnieuw.',
    );
  console.log('Het publieke archief is bijgewerkt.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await archiveer();
