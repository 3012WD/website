import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const bron = JSON.parse(
  readFileSync(new URL('../redactie/dorp/in-ons-dorp-verenigingen.json', import.meta.url), 'utf8'),
);
const rubrieken = [
  ['Sport en beweging', /biljart|dansgroep|open gym|squash/i],
  ['Cultuur en erfgoed', /toneel|zangkoor/i],
  ['Jeugd en onderwijs', /school|scouts|mikumikids/i],
  ['Levensbeschouwing', /paroch|kerkraad|catechese|doop|acoliet|kerkfabriek/i],
  ['Welzijn en solidariteit', /fidema|gezinsbond|okra|wereldwinkel|zorgzame/i],
  ['Natuur en voeding', /landelijke gilde|voedselteams|volkstuin/i],
  ['Buurt en ontmoeting', /3012wd|buurtcentrum|feestcomit|femma|pacem/i],
];
const items = bron.inhoud
  .split('\n')
  .filter((l) => l.startsWith('- '))
  .map((l) => {
    const lijn = l.slice(2);
    const md = lijn.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    const [titel, websiteTekst] = md ? [md[1], md[2]] : lijn.split(' — ');
    const hash = createHash('sha1')
      .update('3012wd:verenigingenlijst:' + titel)
      .digest('hex');
    const id =
      hash.slice(0, 8) +
      '-' +
      hash.slice(8, 12) +
      '-5' +
      hash.slice(13, 16) +
      '-a' +
      hash.slice(17, 20) +
      '-' +
      hash.slice(20, 32);
    return {
      id,
      soort: 'vereniging',
      titel,
      intro: '',
      website: md && websiteTekst.startsWith('https://') ? websiteTekst : '',
      categorie: rubrieken.find(([, re]) => re.test(titel))?.[0] || 'Overig',
    };
  });
if (items.length !== 30 || new Set(items.map((i) => i.id)).size !== 30)
  throw Error('De verwachte lijst van 30 basisvermeldingen is gewijzigd; controleer de migratie.');
const uitvoer = process.argv[2];
if (uitvoer === '--json')
  writeFileSync(
    new URL('../src/data/basisverenigingen.json', import.meta.url),
    JSON.stringify(items, null, 2) + '\n',
  );
else if (uitvoer === '--sql' && process.argv[3]) {
  const sql = (s) => "'" + s.replaceAll("'", "''") + "'";
  const opdrachten = items.map(
    ({ id, soort, ...p }) =>
      'INSERT INTO bijdragen(id,soort,voorstel,publiek,fase) VALUES(' +
      [id, soort, JSON.stringify(p), JSON.stringify(p), 'gepubliceerd'].map(sql).join(',') +
      ') ON CONFLICT(id) DO NOTHING;',
  );
  writeFileSync(process.argv[3], opdrachten.join('\n') + '\n');
} else throw Error('Gebruik --json of --sql gevolgd door een uitvoerbestand.');
