import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { maakDorpsweergave } from '../src/lib/dorp-markdown.mjs';

const leesJson = (pad) => JSON.parse(readFileSync(new URL(pad, import.meta.url), 'utf8'));
const matrix = leesJson('../src/data/migratie.json');
test('Een kop in de redactionele tekst blijft onder de paginatitel staan', () => {
  const html = maakDorpsweergave()('# Een tussenkop\n\n### Een detail');
  assert.match(html, /<h2>Een tussenkop<\/h2>/);
  assert.match(html, /<h3>Een detail<\/h3>/);
});
const bronpaginas = matrix.map((item) => leesJson('../redactie/dorp/' + item.bestand + '.json'));
const bijlagen = readdirSync(new URL('../redactie/stukken/', import.meta.url)).map((bestand) => ({
  slug: bestand.replace(/\.json$/, ''),
  ...leesJson('../redactie/stukken/' + bestand),
}));

test('de vrijgavelijst bevat alle 45 openbare bronpagina’s en hun links blijven lokaal geldig', () => {
  const publicFiles = readdirSync(new URL('../redactie/dorp/', import.meta.url)).sort();
  assert.deepEqual(publicFiles, matrix.map((item) => item.bestand + '.json').sort());
  const paden = new Set(bronpaginas.map((p) => p.oudpad));
  assert.equal(paden.size, 45);
  const stukken = new Set(bijlagen.map((s) => s.slug));
  for (const [i, p] of bronpaginas.entries()) {
    assert.equal(p.oudpad, matrix[i].oudpad);
    assert.ok(p.inhoud.length, p.oudpad);
    assert.doesNotMatch(p.inhoud, /sites\.google\.com|www\.3012wd\.be\/(?:3012wd|werkgroepen|activiteiten)/i);
    for (const link of p.inhoud.matchAll(/\]\(\/dorp(\/[^)\s]+?)\/\)/g))
      assert.ok(paden.has(decodeURI(link[1])), p.oudpad + ' → ' + link[1]);
    for (const link of p.inhoud.matchAll(/\]\(\/stukken\/([^)/]+)\/\)/g))
      assert.ok(stukken.has(link[1]), p.oudpad + ' → ' + link[1]);
  }
  assert.ok(bijlagen.every((s) => paden.has(s.houder) && s.inhoud.length > 0));
  assert.equal(bijlagen.filter((s) => s.slug.startsWith('verslag-')).length, 31);
});

test('webteksten gebruiken inhoudelijke koppen en laten gedrukte bladmarkeringen weg', () => {
  for (const bron of [...bronpaginas, ...bijlagen]) {
    assert.doesNotMatch(bron.inhoud, /^\s*(?:#{1,6}\s+)?pagina\s+\d+(?:\s+van\s+\d+)?\s*$/im, bron.titel);
  }
  const bundel = bijlagen.find((stuk) => stuk.slug === 'vragen-en-antwoorden-2018');
  const vragen = [...bundel.inhoud.matchAll(/^## Vraag (\d+) · (\S[^\n]*)$/gm)];
  assert.deepEqual(vragen.map((vraag) => Number(vraag[1])), Array.from({ length: 17 }, (_, i) => i + 1));
});


test('dorpspagina’s gebruiken alleen bevestigde aanspreekpunten en openbare albumlinks', () => {
  const contacten = Object.values(leesJson('../src/data/contacten.json'));
  const toegestaan = new Set(['3012wd@gmail.com', ...contacten.map((p) => p.mail)]);
  const albums = leesJson('../src/data/fotoalbums.json');
  assert.equal(albums.length, 9);
  assert.ok(
    albums.every(
      (a) => new URL(a.url).hostname === 'photos.google.com' && new URL(a.url).pathname.startsWith('/share/'),
    ),
  );
  for (const p of bronpaginas) {
    const adressen = p.inhoud.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi) || [];
    assert.ok(
      adressen.every((mail) => toegestaan.has(mail.toLowerCase())),
      p.oudpad,
    );
    assert.doesNotMatch(p.inhoud, /(?:drive|docs)\.google\.com|resourcekey=|googleusercontent\.com/i);
  }
});

test('brontekst, mailto en projectbasispad worden veilig weergegeven', () => {
  const toon = maakDorpsweergave('/websiteproef/');
  const html = toon('[Voedselbos](/dorp/werkgroepen/wd-milieu/voedselbos/)\n\n<aside>tekst</aside>');
  assert.ok(html.includes('href="/websiteproef/dorp/werkgroepen/wd-milieu/voedselbos/"'));
  assert.ok(html.includes('&lt;aside&gt;tekst&lt;/aside&gt;'));
  assert.ok(!toon('[Onbekend](mailto:niemand@example.test)').includes('href='));
  assert.ok(toon('[Contact](mailto:3012wd@gmail.com)').includes('href='));
});
