import assert from 'node:assert/strict';
import dorpsreeks from '../../src/data/dorpsreeks.json' with { type: 'json' };
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const register = 'https://github.com/3012WD/website/blob/main/docs/BEELDTAAL.md#herkomst-per-beeldbestand';
const by = 'https://creativecommons.org/licenses/by/4.0/';
const sa = 'https://creativecommons.org/licenses/by-sa/4.0/';
const cc0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
const vlaanderen = 'https://www.vlaanderen.be/digitaal-vlaanderen/onze-diensten-en-platformen/open-data/voorwaarden-voor-het-hergebruik-van-overheidsinformatie';
const kerk = ['Sint-Martinuskerk in Wilsele-Dorp (2010)', 'Hans Thomas, Agentschap Onroerend Erfgoed', 'https://beeldbank.onroerenderfgoed.be/images/124801', 'CC BY 4.0', by];
const vaart = ['Vaart onder de E314 (2026)', 'Mizuna', 'https://panoramax.xyz/#pic=b25d81e7-d57b-48a3-89e2-0ad800fcec10', 'CC BY-SA 4.0', sa];
const industrie = ['Marie-Thumassite (2019)', 'Liedewij Elsen, Agentschap Onroerend Erfgoed', 'https://beeldbank.onroerenderfgoed.be/images/391402', 'CC BY 4.0', by];
const oever = ['Vijvers van Bellefroid (2026)', 'AndrDery', 'https://commons.wikimedia.org/wiki/File:Vijvers_van_Bellefroid.jpg', 'CC0 1.0', cc0];
const lucht = ['Orthofotomozaïek, middenschalig, winteropnamen, kleur, 2024, Vlaanderen', 'Digitaal Vlaanderen', 'https://www.vlaanderen.be/digitaal-vlaanderen/release-orthofotomozaiek-middenschalig-2024', 'Vlaamse Open Data-licentie v1.2', vlaanderen];
const collage = [kerk, vaart, industrie, oever];
const eigen = 'Beeldmateriaal beheerd door 3012WD. Voor afzonderlijk hergebruik, raadpleeg de vereniging.';

const groepen = [];
function groep(bestanden, bewerking, bronnen = [], gebruik = eigen, maker = '3012WD') {
  groepen.push({ bestanden, bewerking, bronnen, gebruik, maker });
}
const illustratie = (...namen) => namen.map(naam => 'public/illustraties/' + naam + '.webp');

groep([...illustratie('vlak', 'dorpscollage-mobiel', 'kaarten/milieu'),
  'docs/beeldtaal/stijlreferentie.webp'], 'Uitsnede, perspectiefkeuze, fotomontage en getekende bewerking voor 3012WD; volledige montage of detail.', collage, 'CC BY-SA 4.0 ' + sa);

for (const [bestand, bron] of Object.entries({ vaart: industrie, viaduct: vaart, kerk, vijver: oever })) {
  groep(illustratie('koppen/' + bestand), 'Getekend naar het afzonderlijke bronbeeld; aangepast aan de brede paginakop.', [bron],
    'Bronbeeld: ' + bron[3] + ' ' + bron[4] + (bron === vaart ? ' Getekende bewerking: CC BY-SA 4.0 ' + sa : ' Getekende bewerking voor 3012WD.'));
}
groep(illustratie('bellefroid-lucht', 'schorenshof-lucht', 'kaarten/ruimte'),
  'Plaatsgetrouwe tekening en uitsnede naar de winterorthofoto. Bron: Digitaal Vlaanderen.', [lucht], 'Vlaamse Open Data-licentie v1.2 voor de bron. ' + vlaanderen);
groep(illustratie('moestuin-pastorij', 'moestuin-groenten', 'pastorijtuin-panorama'), 'Pentekening naar een eigen verenigingsfoto van de pastorijtuin.');
groep(illustratie('voedselbos-plantvakken', 'ruimte-voorstel'), 'Getekende bewerking van het historische verenigingsplan.');
groep(illustratie('voedselbos-moerbei'), 'Thematekening van een moerbeitak. Botanische referentie: Rijp fruit in ons bos, Voedselbos Heerlijk(heid) Wilsele. https://voedselboswilsele.substack.com/p/rijp-fruit-in-ons-bos');
groep(['public/media/petanque-pastorijtuin.webp', ...illustratie('kaarten/sociaal')], 'Getekende bewerking van verenigingsbeeldmateriaal van het petanquespel in de pastorijtuin.');
groep(['inkom', 'keuken', 'lange-tafel', 'ontmoeting', 'samen', 'schouw', 'voorkamer'].map(onderwerp => 'public/media/dorpscafe-' + onderwerp + '.webp'),
  'Illustratie naar beeldmateriaal van de vereniging rond het dorpscafé in de pastorij.');
groep(illustratie('dorpsgezichten-toekomst', 'dorpsgezichten-toekomst-mobiel'), 'Drie getekende straat- en oeveraanzichten voor 3012WD, gebaseerd op aangeleverde referenties en samengesteld tot panorama. Context voor het toekomstbeeld: https://www.leuven.be/bellefroid');

// De vereniging leverde de plaatsreferenties aan. Cameragegevens worden niet overgenomen.
const kaartopnamen = new Set(["albert-woutersstraat","school-bleydenberg","schorenshof","kerk-zaal-pacem","verkeerskruispunt","hagelandpark","kapel","abdij-keizersberg","lab-oh","open-gym","poort-bleydenberg","wereldwinkel","park-keizersberg","pastorijmuur","scoutslokalen","sportschuur","vaart-oevers","vaart-onder-viaduct","kolonel-begaultlaan"]);
for (const uitKaartdienst of [true, false]) {
  const namen = dorpsreeks.filter(beeld => kaartopnamen.has(beeld.id) === uitKaartdienst)
    .flatMap(beeld => ['dorpsreeks/' + beeld.id, 'dorpsreeks/klein/' + beeld.id]);
  groep(illustratie(...namen),
    uitKaartdienst ? 'Pentekening naar een aangeleverd plaatsbeeld uit Google Maps of Street View; straatmeubilair en architectuur zijn gebruikt als plaatsreferentie.'
      : 'Pentekening naar een door de vereniging aangeleverde foto; volledige tekening of uitsnede voor de carrousel.');
}

function xml(waarde) {
  return waarde.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
function packet({ bewerking, bronnen, gebruik, maker }) {
  const lijst = waarden => waarden.map(v => '<rdf:li>' + xml(v) + '</rdf:li>').join('');
  const tekst = v => '<rdf:Alt><rdf:li xml:lang="x-default">' + xml(v) + '</rdf:li></rdf:Alt>';
  const bronregels = bronnen.map(([titel, eigenaar, uri, licentie, link]) => [titel, eigenaar, uri, licentie, link].join(' · '));
  return `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/">
<dc:creator><rdf:Seq>${lijst([maker])}</rdf:Seq></dc:creator><dc:description>${tekst(bewerking)}</dc:description>
${bronnen.length ? '<dc:contributor><rdf:Bag>' + lijst(bronnen.map(b => b[1])) + '</rdf:Bag></dc:contributor><dc:source>' + xml(bronregels.join(' | ')) + '</dc:source>' : ''}
<dc:rights>${tekst(gebruik)}</dc:rights><xmpRights:WebStatement>${xml(register)}</xmpRights:WebStatement>
</rdf:Description></rdf:RDF></x:xmpmeta>`;
}

// WebP bewaart de gecomprimeerde pixels en metadata in aparte RIFF-blokken.
function leesWebp(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
  const inhoud = createHash('sha256');
  let xmp = '', exif = false;
  for (let i = 12; i < bytes.length;) {
    const type = bytes.toString('ascii', i, i + 4);
    const lengte = bytes.readUInt32LE(i + 4);
    const gegevens = bytes.subarray(i + 8, i + 8 + lengte);
    assert.equal(gegevens.length, lengte);
    if (type === 'XMP ') xmp = gegevens.toString('utf8').replace(/<\?xpacket\b[^?]*\?>/g, '').trim();
    else if (type === 'EXIF') exif = true;
    else if (type !== 'VP8X') inhoud.update(type).update(gegevens);
    i += 8 + lengte + (lengte % 2);
  }
  return { xmp, exif, inhoud: inhoud.digest('hex') };
}

const schrijf = process.argv.includes('--schrijf');
const deel = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const geselecteerd = groepen.flatMap(g => g.bestanden);
assert.ok(deel.every(pad => geselecteerd.includes(pad)), 'Onbekend beeldbestand');
const werkmap = schrijf ? await mkdtemp(join(tmpdir(), '3012wd-xmp-')) : undefined;
let aantal = 0;
try {
  for (const g of groepen) {
    const bestanden = g.bestanden.filter(naam => !deel.length || deel.includes(naam));
    if (!bestanden.length) continue;
    const verwacht = packet(g);
    const voor = new Map();
    for (const naam of bestanden) voor.set(naam, leesWebp(await readFile(resolve(root, naam))));
    if (schrijf) {
      const wijzig = bestanden.filter(naam => voor.get(naam).xmp !== verwacht || voor.get(naam).exif);
      if (wijzig.length) {
        const tijdelijk = join(werkmap, 'herkomst.xmp');
        await writeFile(tijdelijk, verwacht);
        const resultaat = spawnSync(process.env.EXIFTOOL || 'exiftool', [
          '-overwrite_original', '-EXIF:all=', '-XMP<=' + tijdelijk, ...wijzig.map(naam => resolve(root, naam))
        ], { encoding: 'utf8' });
        if (resultaat.error || resultaat.status !== 0) throw Error(resultaat.error?.message || resultaat.stderr);
      }
    }
    for (const naam of bestanden) {
      const na = leesWebp(await readFile(resolve(root, naam)));
      assert.equal(na.inhoud, voor.get(naam).inhoud, 'Beeldpixels of kleurprofiel gewijzigd: ' + naam);
      assert.equal(na.exif, false, 'Onbedoelde camerametadata: ' + naam);
      assert.equal(na.xmp.trim(), verwacht, 'Bestandsgegevens ontbreken of wijken af: ' + naam);
      aantal++;
    }
  }
} finally {
  if (werkmap) await rm(werkmap, { recursive: true, force: true });
}
console.log(aantal + ' beeldbestanden met gecontroleerde XMP-herkomst.');
