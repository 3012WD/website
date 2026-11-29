import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { gidsvoorbeeld } from '../src/data/gidsvoorbeelden.mjs';

const site = new URL('../public/', import.meta.url);

test('beide gidsvoorbeelden gebruiken de vier bestaande illustraties van hun dorpsaanzichten', () => {
  const beelden = ['ondernemer', 'vereniging'].flatMap(soort => gidsvoorbeeld(soort).fotos);
  assert.deepEqual(beelden.map(b => b.bestand).sort(), ['kerk', 'vaart', 'viaduct', 'vijver'].map(naam => 'illustraties/koppen/' + naam + '.webp'));
  for (const beeld of beelden) assert.ok(existsSync(new URL(beeld.bestand, site)), beeld.bestand);
});

test('historische stijlproeven en de vroegere gidsfoto’s blijven buiten de publieke media en de CMS-voorbeelden', () => {
  const bestanden = readdirSync(site, { recursive: true, encoding: 'utf8' }).map(pad => pad.replaceAll('\\', '/'));
  assert.ok(!bestanden.some(pad => /^(?:gidsvoorbeelden\/|illustraties\/[^/]*(?:aquarel|drukinkt)\b|media\/vaart-bellefroid(?:-mobiel)?\.webp$)/.test(pad)));
  for (const collectie of ['activiteiten', 'dossiers']) {
    const map = new URL('../redactie/' + collectie + '/', import.meta.url);
    for (const naam of readdirSync(map)) {
      const inhoud = readFileSync(new URL(naam, map), 'utf8');
      assert.doesNotMatch(inhoud, /\/media\/vaart-bellefroid(?:-mobiel)?\.webp/, naam);
    }
  }
});