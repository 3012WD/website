import { lstat, mkdir, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join, relative, resolve, sep } from 'node:path';
import { setTimeout as wacht } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { z } from 'zod';
import { schema } from '../src/lib/model.mjs';
import dorpsinventaris from '../src/data/migratie.json' with { type: 'json' };

const project = fileURLToPath(new URL('../', import.meta.url));
const tekst = z.string().trim().min(1);
const recordSchemas = {
  start: schema.start,
  dorp: schema.dorp,
  stukken: z.object({ titel: tekst, rubriek: tekst, houder: tekst, inhoud: tekst, beeld: schema.dorp.shape.beeld }),
  'vaste-paginas': z.object({ titel: tekst, inhoud: tekst }),
  activiteiten: schema.activiteit,
  dossiers: schema.dossier,
  werkgroepen: schema.werkgroep,
  nieuwsbrieven: z.object({ titel: tekst, datum: z.iso.date(), inhoud: tekst }),
};
const collecties = Object.keys(recordSchemas);
const dorpspaden = new Map(dorpsinventaris.map(({ bestand, oudpad }) => [bestand, oudpad]));
const houders = new Set(dorpspaden.values());
const lijst = patroon => z.array(z.string().regex(patroon)).refine(
  items => new Set(items).size === items.length, 'Dubbele naam op de vrijgavelijst.',
);
const ids = lijst(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const manifestSchema = z.strictObject({
  versie: z.literal(1),
  collecties: z.strictObject(Object.fromEntries(collecties.map(map => [map, ids]))),
  media: lijst(/^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:webp|avif|png|jpe?g|mp4|webm)$/),
});

// Alleen gewone bestanden onder de verwachte map. We lezen geen omgeleide mappen of bestanden.
async function leesBestand(bron, pad, maxBytes) {
  const bestand = join(bron, pad);
  if (relative(bron, await realpath(bestand)) !== relative(bron, bestand)) {
    throw new Error('De bron bevat een omgeleid bestand.');
  }
  const info = await lstat(bestand);
  if (!info.isFile() || info.size > maxBytes) throw new Error('Ongeldig bronbestand: ' + pad);
  return readFile(bestand);
}

function controleerVelden(bron, geldig) {
  if (!bron || typeof bron !== 'object') return;
  for (const [sleutel, waarde] of Object.entries(bron)) {
    if (!geldig || !Object.hasOwn(geldig, sleutel)) throw new Error('Onbekend veld in vrijgegeven record.');
    controleerVelden(waarde, geldig[sleutel]);
  }
}

async function maakSelectie(bron, nieuw) {
  const manifest = manifestSchema.parse(JSON.parse(await leesBestand(bron, 'vrijgave.json', 2_000_000)));
  const keuze = manifest.collecties;
  if (keuze.dorp.length !== dorpspaden.size || keuze.dorp.some(id => !dorpspaden.has(id))) {
    throw new Error('De vrijgavelijst voor de oorspronkelijke dorpspagina’s wijkt af van de openbare inventaris.');
  }
  if (keuze.start.join() !== 'hoofdpagina' || !keuze['vaste-paginas'].includes('privacy')) {
    throw new Error('De startpagina en privacytekst moeten vrijgegeven zijn.');
  }
  const media = new Set(manifest.media);
  let records = 0;
  for (const map of collecties) {
    const deelpad = join('redactie', map);
    await mkdir(join(nieuw, deelpad), { recursive: true });
    for (const id of keuze[map]) {
      const pad = join(deelpad, id + '.json');
      const bytes = await leesBestand(bron, pad, 1_000_000);
      const inhoud = JSON.parse(bytes);
      if (inhoud.oefening === true) throw new Error('Verwijder oefeninhoud uit de vrijgavelijst: ' + pad);
      const geldig = recordSchemas[map].safeParse(inhoud);
      if (!geldig.success) throw new Error('Ongeldige redactie-inhoud: ' + pad);
      controleerVelden(inhoud, geldig.data);
      if (map === 'dorp' && inhoud.oudpad !== dorpspaden.get(id)) throw new Error('Onjuiste dorpspagina: ' + id);
      if (map === 'stukken' && !houders.has(inhoud.houder)) throw new Error('Stuk zonder openbare dossierpagina: ' + id);
      for (const match of JSON.stringify(inhoud).matchAll(/\/media\/([a-zA-Z0-9_-]+\.[a-zA-Z0-9]+)/g)) {
        if (!media.has(match[1])) throw new Error('Verwijzing naar webmedia zonder vrijgave: ' + pad);
      }
      await writeFile(join(nieuw, pad), bytes);
      records++;
    }
  }
  await mkdir(join(nieuw, 'public', 'media'), { recursive: true });
  for (const naam of media) {
    const pad = join('public', 'media', naam);
    const grens = /\.(?:mp4|webm)$/.test(naam) ? 24_000_000 : 8_000_000;
    await writeFile(join(nieuw, pad), await leesBestand(bron, pad, grens));
  }
  return { records, media: media.size };
}

async function bestaandeMap(pad) {
  const info = await lstat(pad).catch(fout => { if (fout.code !== 'ENOENT') throw fout; });
  if (info && !info.isDirectory()) throw new Error('Verwachte gewone doelmap: ' + basename(pad));
  return Boolean(info);
}

async function wisselMap(van, naar) {
  for (let poging = 0; ; poging++) {
    try { return await rename(van, naar); }
    catch (fout) {
      // Op Windows houden onder meer de indexdienst en virusscanner net aangemaakte mappen kort open.
      if (process.platform !== 'win32' || !['EPERM', 'EACCES', 'EBUSY'].includes(fout.code) || poging >= 6) throw fout;
      await wacht(50 * (poging + 1));
    }
  }
}

export async function importeerInhoud(bronpad, doelpad = project) {
  const bron = await realpath(bronpad);
  const doel = await realpath(doelpad);
  for (const pad of [doel, join(doel, 'redactie'), join(doel, 'public')]) {
    if (bron === pad || (pad !== doel && bron.startsWith(pad + sep))) throw new Error('Gebruik een afzonderlijke inhoudsbron.');
  }
  if (doel.startsWith(bron + sep)) throw new Error('Het bouwproject mag niet binnen de inhoudsbron liggen.');
  const werkmap = join(doel, '.import-3012wd');
  await mkdir(werkmap); // Eén import tegelijk. Een achtergebleven map bewaart herstelmateriaal.
  const nieuw = join(werkmap, 'nieuw');
  const omgezet = [];
  let herstelNodig = false;
  try {
    const resultaat = await maakSelectie(bron, nieuw);
    if (await bestaandeMap(join(doel, 'redactie'))) {
      const oud = await readdir(join(doel, 'redactie'), { withFileTypes: true });
      if (oud.some(item => !item.isDirectory() || !collecties.includes(item.name))) throw new Error('Onbekend onderdeel in de doelmap redactie.');
    }
    const openbaar = join(doel, 'public');
    if (!await bestaandeMap(openbaar)) await mkdir(openbaar);
    for (const pad of ['redactie', join('public', 'media')]) {
      const bestemming = join(doel, pad);
      const reserve = join(werkmap, 'vorig-' + basename(pad));
      const bestond = await bestaandeMap(bestemming);
      if (bestond) await wisselMap(bestemming, reserve);
      const wissel = { bestemming, reserve, bestond, geplaatst: false };
      omgezet.push(wissel);
      await wisselMap(join(nieuw, pad), bestemming);
      wissel.geplaatst = true;
    }
    return resultaat;
  } catch (fout) {
    try {
      for (const wissel of omgezet.reverse()) {
        if (wissel.geplaatst) await wisselMap(wissel.bestemming, join(werkmap, 'afgebroken-' + basename(wissel.bestemming)));
        if (wissel.bestond) await wisselMap(wissel.reserve, wissel.bestemming);
      }
    } catch (herstel) {
      herstelNodig = true;
      throw new AggregateError([fout, herstel], 'Import en automatisch herstel mislukt. Controleer de gereserveerde map .import-3012wd.');
    }
    throw fout;
  } finally {
    if (!herstelNodig) await rm(werkmap, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) throw new Error('Gebruik: node scripts/importeer-inhoud.mjs <private-inhoudsmap>');
  const { records, media } = await importeerInhoud(process.argv[2]);
  console.log(`Geïmporteerd: ${records} vrijgegeven records en ${media} mediabestanden.`);
}
