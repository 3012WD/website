import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { begrotingsgegevens, budgetdelen, tekenBegrotingsbeeld } from '../src/lib/begrotingsbeeld.mjs';

test('De 64 begrotingskoppen gebruiken gegevens uit de zichtbare pagina van het werkblad', () => {
  const map = new URL('../src/data/begroting/',import.meta.url);
  const bronnen = Object.fromEntries(readdirSync(map).map(f=>[f,JSON.parse(readFileSync(new URL(f,map),'utf8'))]));
  const delen = budgetdelen(bronnen);
  assert.equal(delen.length,64);
  const selecties = new Set();
  for(const deel of delen) {
    const gegevens = begrotingsgegevens(deel);
    assert.equal(gegevens.regels.length,3);
    for(const regel of gegevens.regels) {
      const rij = deel.rijen[regel.rij-deel.start];
      assert.ok(rij);
      assert.ok(rij.includes(regel.code ?? regel.waarde));
    }
    const selectie = gegevens.regels.map(r=>[r.naam,r.waarde??r.code]);
    assert.ok(!selecties.has(JSON.stringify(selectie)),deel.blad+' '+deel.deel);
    selecties.add(JSON.stringify(selectie));
    for(const mobiel of [true,false]) assert.match(tekenBegrotingsbeeld(gegevens,mobiel),/<desc>[^<]+<\/desc>/);
  }
});
