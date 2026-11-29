import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import inventaris from '../src/data/migratie.json' with { type: 'json' };
import { importeerInhoud } from '../scripts/importeer-inhoud.mjs';

async function zet(root, pad, inhoud) {
  const bestand = join(root, pad);
  await mkdir(dirname(bestand), { recursive: true });
  await writeFile(bestand, typeof inhoud === 'string' ? inhoud : JSON.stringify(inhoud));
}

async function maakOmgeving(t) {
  const testmap = await mkdtemp(join(tmpdir(), '3012wd-vrijgave-'));
  t.after(() => rm(testmap, { recursive: true, force: true }));
  const bron = join(testmap, 'inhoud');
  const doel = join(testmap, 'website');
  await mkdir(doel);
  const manifest = {
    versie: 1,
    collecties: {
      dorp: inventaris.map(pagina => pagina.bestand), start: ['hoofdpagina'], 'vaste-paginas': ['privacy'],
      activiteiten: [], werkgroepen: [], dossiers: [], stukken: [], nieuwsbrieven: [],
    },
    media: [],
  };
  for (const { bestand, oudpad } of inventaris) {
    await zet(bron, 'redactie/dorp/' + bestand + '.json', { titel: bestand, oudpad, inhoud: 'Openbaar.' });
  }
  await zet(bron, 'redactie/start/hoofdpagina.json', { logostrook: 'verborgen', blokken: [{ type: 'nieuwsbrief' }] });
  await zet(bron, 'redactie/vaste-paginas/privacy.json', { titel: 'Privacy', inhoud: 'Publiek.' });
  await zet(bron, 'redactie/privaat-dorp/interne-pagina.json', { titel: 'Intern', inhoud: 'Intern.' });
  await zet(bron, 'intern/gegevens.json', { privaat: true });
  await zet(bron, 'redactie/nieuwsbrieven/andere-editie.json', { titel: 'Concept', datum: '2026-11-29', inhoud: 'Concept.' });
  await zet(bron, 'public/media/interne-foto.webp', 'privé');
  await zet(bron, 'vrijgave.json', manifest);
  return { bron, doel, manifest };
}

test('vervangt de bestaande openbare selectie en importeert nieuw vrijgegeven collecties en media', async t => {
  const { bron, doel, manifest } = await maakOmgeving(t);
  await zet(doel, 'redactie/activiteiten/ingetrokken.json', {});
  await zet(doel, 'public/media/ingetrokken.webp', 'oud');
  await zet(doel, 'public/illustraties/kaart.svg', '<svg/>');
  await importeerInhoud(bron, doel);
  assert.deepEqual(await readdir(join(doel, 'redactie/activiteiten')), []);
  assert.deepEqual(await readdir(join(doel, 'redactie/nieuwsbrieven')), []);
  assert.deepEqual(await readdir(join(doel, 'public/media')), []);
  assert.equal((await readdir(join(doel, 'redactie/dorp'))).length, 45);
  await assert.rejects(readFile(join(doel, 'redactie/privaat-dorp/interne-pagina.json')), { code: 'ENOENT' });
  await assert.rejects(readFile(join(doel, 'intern/gegevens.json')), { code: 'ENOENT' });
  const basis = { titel: 'Echte activiteit', intro: 'Intro', datum: '2026-11-29', werkgroep: 'wd-algemeen' };
  await zet(bron, 'redactie/activiteiten/ontmoeting.json', { ...basis, status: 'gepland', aanvang: '10:00', locatie: 'Zaal' });
  await zet(bron, 'redactie/dossiers/markt.json', { ...basis, status: 'open', indeling: 'tekst' });
  await zet(bron, 'public/media/toegelaten.webp', 'beeld');
  manifest.collecties.activiteiten.push('ontmoeting');
  manifest.collecties.dossiers.push('markt');
  manifest.collecties.nieuwsbrieven.push('andere-editie');
  manifest.media.push('toegelaten.webp');
  await zet(bron, 'vrijgave.json', manifest);
  assert.deepEqual(await importeerInhoud(bron, doel), { records: 50, media: 1 });
  assert.deepEqual(await readdir(join(doel, 'redactie/activiteiten')), ['ontmoeting.json']);
  assert.deepEqual(await readdir(join(doel, 'redactie/dossiers')), ['markt.json']);
  assert.deepEqual(await readdir(join(doel, 'redactie/nieuwsbrieven')), ['andere-editie.json']);
  assert.deepEqual(await readdir(join(doel, 'public/media')), ['toegelaten.webp']);
  assert.equal(await readFile(join(doel, 'public/illustraties/kaart.svg'), 'utf8'), '<svg/>');
});

test('weigert afwijkende dorpspagina, privépaden, niet-vrijgegeven media en onverwachte recordvelden vóór de doelwissel', async t => {
  const { bron, doel, manifest } = await maakOmgeving(t);
  await importeerInhoud(bron, doel);
  const privacy = join(doel, 'redactie/vaste-paginas/privacy.json');
  const verwacht = await readFile(privacy, 'utf8');
  manifest.collecties.dorp[0] = 'interne-pagina';
  await zet(bron, 'vrijgave.json', manifest);
  await assert.rejects(importeerInhoud(bron, doel), /openbare inventaris/);
  manifest.collecties.dorp[0] = inventaris[0].bestand;
  manifest.media = ['../intern/afgeschermd.webp'];
  await zet(bron, 'vrijgave.json', manifest);
  await assert.rejects(importeerInhoud(bron, doel));
  manifest.media = [];
  await zet(bron, 'vrijgave.json', manifest);
  await zet(bron, 'redactie/vaste-paginas/privacy.json', { titel: 'Privacy', inhoud: '![](/media/interne-foto.webp)' });
  await assert.rejects(importeerInhoud(bron, doel), /zonder vrijgave/);
  await zet(bron, 'redactie/vaste-paginas/privacy.json', { titel: 'Privacy', inhoud: 'Openbaar', interneNotitie: 'Afgeschermd.' });
  await assert.rejects(importeerInhoud(bron, doel), /Onbekend veld/);
  assert.equal(await readFile(privacy, 'utf8'), verwacht);
});
