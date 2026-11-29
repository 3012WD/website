import test from 'node:test';
import assert from 'node:assert/strict';
import { schema, isZichtbaar } from '../src/lib/model.mjs';

const affiche = { type: 'affiche', activiteit: 'wandeling', bijschrift: 'Langs de Vaart', vanaf: '2027-03-27', totEnMet: '2027-03-28' };

test('De redactie kan het kopbeeld van een dorpspagina uploaden en weer leegmaken', () => {
  const bron = { titel: 'Buurtmoestuin', oudpad: '/activiteiten/buurtmoestuin', inhoud: 'Onze tuin' };
  const beeld = { bestand: '/media/Mijn_Tuin.webp', alt: 'Boerenkool langs de tuinmuur' };
  assert.deepEqual(schema.dorp.parse({ ...bron, beeld }).beeld, beeld);
  for (const leeg of [undefined, null, '', { bestand: '', alt: null }]) {
    const pagina = schema.dorp.parse({ ...bron, beeld: leeg, galerij: null });
    assert.equal(pagina.beeld, undefined);
    assert.deepEqual(pagina.galerij, []);
  }
  assert.equal(schema.dorp.safeParse({ ...bron, beeld: { ...beeld, alt: '' } }).success, false);
  assert.equal(schema.dorp.safeParse({ ...bron, beeld: { ...beeld, bestand: '/intern/beeld/Tuin.webp' } }).success, false);
});

test('De affiche is alleen zichtbaar binnen de gekozen dagen, inclusief de einddatum', () => {
  for (const [datum, verwacht] of Object.entries({ '2027-03-26': false, '2027-03-27': true, '2027-03-28': true, '2027-03-29': false })) {
    assert.equal(isZichtbaar(affiche, datum), verwacht);
  }
  assert.equal(isZichtbaar({ type: 'agenda' }, '2027-03-29'), true);
});

test('Een ongeldige einddatum of meer dan drie kaarten houdt de build tegen', () => {
  assert.equal(schema.start.safeParse({ blokken: [{ ...affiche, totEnMet: '2027-03-16' }] }).success, false);
  const kaart = { soort: 'dossier', pagina: 'oevers' };
  const artikels = { type: 'artikels', titel: 'Nieuws', rijen: [{ indeling: 'gelijk', kaarten: [kaart, kaart, kaart, kaart] }] };
  assert.equal(schema.start.safeParse({ blokken: [artikels] }).success, false);
});

test('De startpagina bewaart de opgegeven blokvolgorde en ondersteunt een affiche als eerste blok', () => {
  const blokken = [affiche, { type: 'beeldheader' }, { type: 'agenda' }];
  assert.deepEqual(schema.start.parse({ blokken }).blokken, blokken);
});

test('Bestaande dorpspagina’s passen bij uitgelichte kaarten en bij artikelrijen', () => {
  const kaart = { soort:'dorpspagina', pagina:'werkgroepen-wd-milieu-voedselbos', uitsnede:'breed' };
  const blokken = [{type:'uitgelicht',kaarten:[kaart]}, {type:'artikels',titel:'Uit het dorp',rijen:[{indeling:'gelijk',kaarten:[kaart]}]}];
  assert.deepEqual(schema.start.parse({blokken}).blokken,blokken);
});

test('Lege Sveltia-velden in opgeslagen inhoud zijn gelijkwaardig aan niet ingevulde velden', () => {
  const activiteit = { titel:'Stoepgesprek', intro:'Fictieve oefening', datum:'2027-05-22', aanvang:'10:30',
    locatie:'Bij het dorpsplein', status:'gepland', werkgroep:'wd-ruimte', oefening:true, beeld:null, einde:'', blokken:null };
  const dag = schema.activiteit.parse(activiteit);
  assert.equal(dag.beeld,undefined);
  assert.equal(dag.einde,undefined);
  assert.deepEqual(dag.blokken,[]);
  assert.equal(dag.oefening,true);
  const foto = {bestand:'/media/eigen-dorp.webp', alt:'Dorpszicht bij het kanaal'};
  for (const leeg of [undefined, null, '']) {
    const start = schema.start.parse({ heroVideo:leeg, eigenDorpsbeeld:leeg, eigenDorpsbeeldMobiel:leeg,
      blokken:[{...affiche, vanaf:leeg, totEnMet:leeg}, {type:'uitgelicht', kaarten:leeg}] });
    assert.equal(start.heroVideo,undefined);
    assert.equal(start.eigenDorpsbeeld,undefined);
    assert.equal(start.eigenDorpsbeeldMobiel,undefined);
    assert.equal(start.blokken[0].vanaf,undefined);
    assert.equal(start.blokken[0].totEnMet,undefined);
    assert.deepEqual(start.blokken[1].kaarten,[]);
  }
  const inhoud = {heroVideo:'/media/vaart.webm', eigenDorpsbeeld:foto, eigenDorpsbeeldMobiel:foto, blokken:[affiche]};
  assert.deepEqual(schema.start.parse(inhoud).eigenDorpsbeeldMobiel,foto);
  assert.equal(schema.start.parse(inhoud).heroVideo,'/media/vaart.webm');
  for (const veld of ['eigenDorpsbeeld','eigenDorpsbeeldMobiel']) {
    assert.equal(schema.start.parse({...inhoud,[veld]:{bestand:'',alt:null}})[veld],undefined);
    assert.equal(schema.start.safeParse({...inhoud,[veld]:{bestand:foto.bestand,alt:''}}).success,false);
    assert.equal(schema.start.safeParse({...inhoud,[veld]:{bestand:'',alt:foto.alt}}).success,false);
  }
  assert.equal(schema.start.safeParse({...inhoud,heroVideo:'/media/vaart.svg'}).success,false);
  assert.equal(schema.activiteit.safeParse({...activiteit,einde:'25:00'}).success,false);
  assert.equal(schema.activiteit.safeParse({...activiteit,datum:''}).success,false);
  assert.equal(schema.activiteit.safeParse({...activiteit,blokken:[{type:'beeld',beeld:{}}]}).success,false);
  const blok = schema.activiteit.parse({...activiteit,blokken:[{type:'citaat',tekst:'Een citaat',naam:''},{type:'tekst',titel:null,tekst:'Een bericht'}]});
  assert.equal(blok.blokken[0].naam,undefined);
  assert.equal(blok.blokken[1].titel,undefined);
});
