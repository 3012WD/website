import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';

const beheer = await readFile(new URL('../diensten/nieuwsbrief/Proefnieuwsbrief.gs', import.meta.url), 'utf8');
const formulier = (await Promise.all(['Inschrijving.gs','Register.gs'].map(naam => readFile(new URL('../diensten/nieuwsbrief/inschrijving/'+naam,import.meta.url),'utf8')))).join('\n');
function proef() {
  const config = new Map(Object.entries({ PROEFVERZENDERS:'een@example.test,twee@example.test', TESTADRESSEN:'buur@example.test',
    ARCHIEFADRES:'archief@example.test', PROEFEDITIE:'proef', PROEFFORMULIER:'https://script.google.com/macros/s/fictief/exec', PROEFREGISTER:'test', PROEFDOCUMENT:'test' }));
  const stand = { auteur:'een@example.test', inhoud:'Bericht uit het dorp', quotum:100, fout:false, bezet:false };
  const brieven = [];
  const rijen = [];
  const blad = { appendRow:rij => rijen.push([...rij]), getDataRange:()=>({getValues:()=>rijen.map(r => [...r])}),
    getRange:(nr)=>({getValues:()=>[[...rijen[nr-1]]],setValues:([rij])=>rijen[nr-1]=[...rij]}) };
  const book = { getSheetByName:()=>rijen.length ? blad : null, insertSheet:()=>blad };
  const omgeving = {
    Session: { getActiveUser:()=>({getEmail:()=>stand.auteur}) },
    ScriptApp: { getService:()=>({getUrl:()=>config.get('PROEFFORMULIER')}) },
    PropertiesService:{getScriptProperties:()=>({getProperty:s=>config.get(s),setProperty:(s,v)=>config.set(s,v)})},
    MailApp:{getRemainingDailyQuota:()=>stand.quotum,sendEmail:mail=>{if(stand.fout)throw Error('Onbekend');brieven.push(mail)}},
    LockService:{getScriptLock:()=>({tryLock:()=>!stand.bezet,releaseLock(){}})},
    DocumentApp:{openById:()=>({getName:()=>'Dorpsnieuws',getBody:()=>({getText:()=>stand.inhoud})})},
    SpreadsheetApp:{openById:()=>book,flush(){}},
    HtmlService:{createHtmlOutput:html=>({html,setTitle(){return this},addMetaTag(){return this}})},
    Utilities:{Charset:{UTF_8:'utf8'},DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(soort,s)=>createHash(soort).update(s).digest(),
      base64EncodeWebSafe:bits=>bits.toString('base64url'),getUuid:randomUUID},
  };
  const intern = vm.createContext({...omgeving});
  const publiek = vm.createContext({...omgeving});
  vm.runInContext(beheer,intern);
  vm.runInContext(formulier,publiek);
  function aanmelden() {
    const aanvraag = {actie:'aanvragen',adres:'buur@example.test',toestemming:'ja'};
    publiek.doPost({parameter:aanvraag});
    const code = brieven[0].body.split('code=')[1];
    publiek.doPost({parameter:{actie:'bevestigen',code}});
  }
  return {stand,intern,publiek,brieven,rijen,aanmelden,config};
}
test('Inschrijving vraagt afzonderlijke bevestiging en een linkscanner kan niet afmelden',()=>{
  const {publiek,brieven,rijen} = proef();
  const aanvraag={actie:'aanvragen',toestemming:'ja',adres:'buur@example.test'};
  publiek.doPost({parameter:{...aanvraag,adres:'vreemd@example.test'}});
  publiek.doPost({parameter:aanvraag}); publiek.doPost({parameter:aanvraag});
  assert.equal(brieven.length,1);
  const code=brieven[0].body.split('code=')[1];
  assert.notEqual(rijen[1][5],code);
  publiek.doGet({parameter:{actie:'bevestigen',code}});
  assert.equal(rijen[1][1],'in afwachting');
  publiek.doPost({parameter:{actie:'bevestigen',code}});
  assert.equal(rijen[1][1],'actief');
  const afmeldcode=rijen[1][7];
  assert.match(publiek.doPost({parameter:{actie:'bevestigen',code}}).html,/verlopen of al verwerkt/);
  publiek.doGet({parameter:{actie:'afmelden',code:afmeldcode}});
  assert.equal(rijen[1][1],'actief');
  publiek.doPost({parameter:{actie:'afmelden',code:afmeldcode}});
  assert.equal(rijen[1][1],'afgemeld');
});
test('Verlopen bevestigingslink activeert geen adres',()=>{
  const {publiek,brieven,rijen} = proef();
  publiek.doPost({parameter:{actie:'aanvragen',toestemming:'ja',adres:'buur@example.test'}});
  rijen[1][6] = new Date(0);
  publiek.doPost({parameter:{actie:'bevestigen',code:brieven[0].body.split('code=')[1]}});
  assert.equal(rijen[1][1],'in afwachting');
});
test('Beide verzenders kunnen de tekst beproeven; het archief krijgt een versie zonder persoonlijke koppeling',()=>{
  const {stand,intern,brieven,aanmelden} = proef(); aanmelden();
  assert.equal(intern.leesProefeditie().aantal,1);
  assert.throws(()=>intern.verstuurProefeditie(),/eerst een voorbeeld/);
  intern.verstuurVoorbeeld();
  stand.inhoud='Een <moestuin> & riet';
  assert.throws(()=>intern.verstuurProefeditie(),/eerst een voorbeeld/);
  stand.auteur='twee@example.test';
  intern.verstuurVoorbeeld();
  assert.equal(intern.verstuurProefeditie().ingediend,2);
  assert.equal(intern.verstuurProefeditie().overgeslagen,2);
  assert.match(brieven.at(-2).htmlBody,/moestuin&gt; &amp; riet/);
  assert.match(brieven.at(-2).body,/actie=afmelden/);
  assert.doesNotMatch(brieven.at(-1).body,/actie=afmelden/);
  assert.equal(brieven.at(-1).to,'archief@example.test');
  stand.inhoud='Herwerkte editie';intern.verstuurVoorbeeld();
  assert.throws(()=>intern.verstuurProefeditie(),/andere tekst/);
});
test('De wachtrij herneemt na quotum en respecteert een tussentijdse afmelding',()=>{
  const {stand,intern,publiek,rijen,aanmelden} = proef(); aanmelden();intern.verstuurVoorbeeld();
  stand.quotum=0;assert.equal(intern.verstuurProefeditie().wachtOpQuotum,2);
  publiek.doPost({parameter:{actie:'afmelden',code:rijen[1][7]}});
  stand.quotum=1;const resultaat=intern.verstuurProefeditie();
  assert.equal(resultaat.ingediend,1);assert.equal(resultaat.overgeslagen,1);
});
test('Persoonlijke toegang, gelijktijdige uitvoering en onzekere verzending worden afgehandeld',()=>{
  const {stand,intern,aanmelden} = proef();aanmelden();intern.verstuurVoorbeeld();
  stand.bezet=true;assert.throws(()=>intern.verstuurProefeditie(),/al een proefverzending/);stand.bezet=false;
  stand.fout=true;assert.equal(intern.verstuurProefeditie().teOnderzoeken,2);
  stand.fout=false;assert.equal(intern.verstuurProefeditie().ingediend,0);
  stand.auteur='elders@example.test';assert.throws(()=>intern.meetProefquotum(),/geen toegang/);
});

test('Een ingeschreven tester kan de persoonlijke afmeldlink één keer per uur opvragen',()=>{
  const {publiek,brieven,rijen,aanmelden} = proef();aanmelden();
  const vraag = {parameter:{actie:'uitschrijflink',adres:'buur@example.test'}};
  publiek.doPost(vraag);publiek.doPost(vraag);
  assert.equal(brieven.length,2);
  assert.equal(rijen[1][1],'actief');
  assert.ok(brieven.at(-1).body.endsWith('?actie=afmelden&code=' + rijen[1][7]));
  const vreemd = publiek.doPost({parameter:{actie:'uitschrijflink',adres:'vreemd@example.test'}});
  assert.equal(vreemd.html,publiek.doPost(vraag).html);
});

test('Het publieke formulier aanvaardt een nieuw adres pas met toestemming en houdt de bevestiging afzonderlijk',()=>{
  const {config,publiek,brieven,rijen} = proef();
  config.set('MODUS','publiek');
  const post = p => publiek.doPost({parameter:p});
  const aanvraag = {actie:'aanvragen',adres:'Nieuw@example.test'};
  post(aanvraag);
  post({...aanvraag,adres:'ongeldig',toestemming:'ja'});
  assert.equal(brieven.length,0);
  post({...aanvraag,toestemming:'ja'});
  assert.equal(brieven.length,1);
  assert.equal(brieven[0].to,'nieuw@example.test');
  assert.equal(rijen[1][1],'in afwachting');
  post({actie:'bevestigen',code:brieven[0].body.split('code=')[1]});
  assert.equal(rijen[1][1],'actief');
  post({actie:'uitschrijflink',adres:aanvraag.adres});
  assert.equal(brieven.length,2);
  post({actie:'afmelden',code:brieven[1].body.split('code=')[1]});
  assert.equal(rijen[1][1],'afgemeld');
});
