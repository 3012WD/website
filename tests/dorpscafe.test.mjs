import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, stat } from 'node:fs/promises';
import { schema } from '../src/lib/model.mjs';
import { ics } from '../src/lib/agenda.mjs';

const datum = JSON.parse(await readFile(new URL('../redactie/activiteiten/dorpscafe-2026.json', import.meta.url), 'utf8'));
const evenement = schema.activiteit.parse(datum);
test('De export van een dorpscafé neemt ook eindtijd, toegangsprijs en programma over', () => {
  const kalender=ics({id:'dorpscafe-2026', titel:'Dorpscafé', datum:'2026-12-20', aanvang:'15:00', einde:'20:00',
    intro:'Iedereen welkom', locatie:'Pastoor Legrandstraat 20',toegang:'Gratis',programma:['Winterpetanque'],status:'gepland'}).replace(/\r\n /g,'');
  assert.match(kalender,/DTSTART:20261220T140000Z/);
  assert.match(kalender,/DTEND:20261220T190000Z/);
  assert.match(kalender,/Winterpetanque/);
  assert.match(kalender,/Gratis/);
});
test('Elke getekende locatie en de downloadbestanden zijn aanwezig', async () => {
  const illustraties = [evenement.beeld, ...evenement.blokken.filter(b=>b.type==='beeld').map(b=>b.beeld)];
  assert.equal(evenement.blokken.filter(blok => blok.type==='beeld' && blok.opAffiche).length,1);
  assert.equal(new Set(illustraties.map(beeld => beeld.bestand)).size, illustraties.length);
  for (const beeld of illustraties) {
    assert.ok(beeld.alt);
    assert.match(beeld.bestand,/^\/media\/[a-z0-9-]+\.webp$/);
    assert.ok((await stat(new URL('../public'+beeld.bestand,import.meta.url))).size>1000);
  }
  for (const bestand of ['dorpscafe-a4.pdf','dorpscafe-web.png','dorpscafe-voorbeeld.webp']) {
    assert.ok((await stat(new URL('../public/affiches/dorpscafe-2026/'+bestand,import.meta.url))).size>10000);
  }
});
