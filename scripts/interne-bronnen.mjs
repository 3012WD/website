import { createHash } from 'node:crypto';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';
import { parseHTML } from 'linkedom';
import { z } from 'zod';
import { maakDorpsweergave } from '../src/lib/dorp-markdown.mjs';

const recordpad = /^redactie\/privaat-dorp\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/;
const beeldpad = /^\/intern\/beeld\/[a-zA-Z0-9_-]+\.webp$/;
const archiefschema = z.object({
  titel: z.string().trim().min(1).max(180),
  oudpad: z.string().regex(/^\/(?:[\p{L}\p{N}-]+\/)*[\p{L}\p{N}-]+$/u),
  inhoud: z.string(),
  beelden: z.array(z.object({ bestand: z.string().regex(beeldpad), beschrijving: z.string() })),
  bronnen: z.array(z.object({ soort: z.string(), titel: z.string(), url: z.string() })),
});
const schrijfMarkdown = maakDorpsweergave();

async function internBestand(root, pad, grens) {
  const plek = join(root, pad);
  const echt = await realpath(plek);
  if (relative(root, echt) !== relative(root, plek)) throw new Error('Omgeleide interne bron geweigerd.');
  const bestand = await lstat(echt);
  if (!bestand.isFile() || bestand.size > grens) throw new Error('Ongeldig intern bronbestand.');
  return echt;
}

function paginaHtml(templateHtml, record, beelden, routePerOudpad) {
  const { document } = parseHTML(templateHtml);
  const main = document.querySelector('main');
  if (!main || !document.head) throw new Error('Het sitesjabloon heeft geen bruikbaar hoofdgedeelte.');
  function voeg(ouder, tag, tekst, klasse) {
    const el = document.createElement(tag);
    if (klasse) el.className = klasse;
    if (tekst) el.textContent = tekst;
    ouder.append(el);
    return el;
  }
  document.title = record.titel + ' · 3012WD';
  for (const tag of document.head.querySelectorAll('meta[name="robots"],meta[name="referrer"],link[rel="canonical"]')) tag.remove();
  for (const [name, content] of [['robots', 'noindex,nofollow'], ['referrer', 'no-referrer']]) {
    const m = voeg(document.head, 'meta');
    m.setAttribute('name', name);
    m.setAttribute('content', content);
  }
  main.replaceChildren();
  const artikel = voeg(main, 'article', '', 'dorpsartikel');
  const kop = voeg(artikel, 'header', '', 'artikelkop');
  const titels = voeg(kop, 'div');
  voeg(titels, 'p', 'Intern dorpsarchief', 'dorpsrubriek');
  voeg(titels, 'h1', record.titel);
  const inhoud = voeg(artikel, 'div', '', 'brontekst');
  inhoud.innerHTML = schrijfMarkdown(record.inhoud);
  for (const link of inhoud.querySelectorAll('a[href^="/"]')) {
    const uri = new URL(link.getAttribute('href'), 'https://www.3012wd.be');
    const huidig = routePerOudpad.get(uri.pathname.replace(/\/$/, ''));
    if (huidig) link.setAttribute('href', huidig + uri.search + uri.hash);
  }
  if (beelden.length) {
    const galerij = voeg(artikel, 'div', '', 'dorpsbeeldreeks');
    for (const b of beelden) {
      const figuur = voeg(galerij, 'figure');
      const beeld = voeg(figuur, 'img');
      beeld.setAttribute('src', b.url);
      beeld.setAttribute('alt', b.beschrijving);
      beeld.setAttribute('loading', 'lazy');
      if (b.beschrijving) voeg(figuur, 'figcaption', b.beschrijving);
    }
  }
  if (record.bronnen.length) {
    const sectie = voeg(artikel, 'section', '', 'dorpverder');
    voeg(sectie, 'h2', 'Bronnen');
    const lijst = voeg(sectie, 'ul');
    for (const bron of record.bronnen) {
      const url = new URL(bron.url);
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Onveilige interne bronverwijzing.');
      const link = voeg(voeg(lijst, 'li'), 'a', bron.titel || bron.soort || 'Bron openen');
      link.setAttribute('href', url.href);
      link.setAttribute('rel', 'noreferrer');
    }
  }
  return document.toString();
}

// De aanroeper levert de volledige afgeschermde inhoudsmap en één opgebouwd dorpssjabloon.
// Pagina's en bestandsnamen verlaten deze functie alleen via de afgeschermde redactieomgeving.
export async function interneBronnen(inhoudsmap, templateHtml) {
  const root = await realpath(inhoudsmap);
  const matrix = JSON.parse(await readFile(await internBestand(root, 'intern/migratiematrix.json', 2_000_000), 'utf8'));
  const paginas = [], bronnen = new Map(), media = new Map(), routePerOudpad = new Map();
  const items = [];
  for (const regel of matrix.paginas.filter(p => p.zichtbaarheid === 'verborgen in navigatie')) {
    if (!recordpad.test(regel.bestand)) throw new Error('Interne pagina valt buiten de aangewezen broncollectie.');
    const pad = '/intern-archief/' + basename(regel.bestand, '.json') + '/';
    const json = await readFile(await internBestand(root, regel.bestand, 1_000_000), 'utf8');
    const record = archiefschema.parse(JSON.parse(json));
    if (record.oudpad !== regel.oudpad || routePerOudpad.has(record.oudpad) || items.some(i => i.pad === pad)) {
      throw new Error('Interne pagina komt niet overeen met haar unieke archiefingang.');
    }
    routePerOudpad.set(record.oudpad, pad);
    items.push({ record, pad });
  }
  for (const { record, pad } of items) {
    const beelden = [];
    for (const b of record.beelden) {
      const sleutel = createHash('sha256').update(b.bestand).digest('hex');
      const url = '/_interne-media/' + sleutel + '.webp';
      media.set(url, await internBestand(root, b.bestand.slice(1), 8_000_000));
      beelden.push({ url, beschrijving: b.beschrijving });
    }
    let ouder = null;
    const delen = record.oudpad.split('/');
    while (delen.length > 2 && !ouder) {
      delen.pop();
      ouder = routePerOudpad.get(delen.join('/')) ?? null;
    }
    paginas.push({ id: pad, titel: record.titel, pad, bron: pad, ouder, menu: false, status: 'intern' });
    bronnen.set(pad, paginaHtml(templateHtml, record, beelden, routePerOudpad));
  }
  return { paginas, bronnen, media };
}
