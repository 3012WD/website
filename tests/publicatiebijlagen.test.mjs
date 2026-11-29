import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { maakCatalogus } from '../src/redactie/pagina.mjs';
import { leeg } from '../src/redactie/model.mjs';

const project=fileURLToPath(new URL('../',import.meta.url));
const run=promisify(execFile);
const bron='/agenda/dorpscafe-2026/', alias='/dorpscafe/', titel='Avond aan tafel';
const media='/media/alleen-activiteit.webp', gedeeld='/media/openbare-dorpsillustratie.webp';
const affiche='/affiches/dorpscafe-2026/a4.pdf', ics='/agenda/dorpscafe-2026.ics';
const omleiding='/dorpscafe-2026/';
function pagina(inhoud){return '<!doctype html><html><head><title>Dorp · 3012WD</title></head><body><header class="dorpskop"><nav id="hoofdmenu"><a href="/">Start</a></nav></header><main>'+inhoud+'</main></body></html>'}
async function bestand(pad,inhoud){await mkdir(dirname(pad),{recursive:true});await writeFile(pad,inhoud)}
const regel='<li><time>2099</time><h3><a href="'+bron+'">'+titel+'</a></h3><p>Geheime plaats</p></li>';
const item={id:'dorpscafe-2026',url:bron,titel,datum:'2099-06-01',aanvang:'15:00',locatie:'Geheime plaats',intro:'Afgeschermde beschrijving',status:'gepland'};
const data=" data-agenda='"+JSON.stringify([item])+"'";
const activiteit='<h1>'+titel+'</h1><p>Afgeschermde beschrijving</p><img src="'+media+'"><img src="'+gedeeld+'"><a href="'+affiche+'">Open PDF</a><a href="'+ics+'">Kalender</a>';
const bronnen=new Map([
  ['/',pagina('<h1>Start</h1><img src="'+gedeeld+'"><div data-korte-agenda'+data+'><ul>'+regel+'</ul></div><section data-agenda-kaarten'+data+'><div class="agenda-kaartengroep"><article><a href="'+bron+'">'+titel+'</a><p>Afgeschermde beschrijving</p></article></div></section>')],
  ['/agenda/',pagina('<h1>Agenda</h1><div data-volledige-agenda'+data+'><div data-lijstpaneel><section><ul>'+regel+'</ul></section></div></div>')],
  ['/dorp/',pagina('<h1>Zoeken</h1><div class="dorpsgroepen"><ul><li data-pagina="'+titel+'"><a href="'+bron+'">'+titel+'</a></li><li data-pagina="'+titel+'"><a href="'+omleiding+'">'+titel+'</a></li></ul></div>')],
  [bron,pagina(activiteit)],[alias,pagina(activiteit)],
]);
for(const status of ['intern','concept'])test('productiebouw trekt '+status+' evenement en afgeleide bestanden in',async t=>{
  const root=await mkdtemp(join(tmpdir(),'3012wd-publicatie-'));
  t.after(()=>rm(root,{recursive:true,force:true,maxRetries:3,retryDelay:50}));
  const dist=join(root,'dist'), werk=join(root,'.wd','werkplaats');
  for(const [pad,html] of bronnen)await bestand(join(dist,pad,'index.html'),html);
  await bestand(join(dist,omleiding,'index.html'),'<html><head><meta http-equiv="refresh" content="2;url='+bron+'"></head></html>');
  for(const pad of [media,gedeeld,ics,affiche])await bestand(join(dist,pad),'Testbijlage');
  await mkdir(join(root,'redactie','activiteiten'),{recursive:true});
  await cp(join(project,'src','redactie'),join(root,'src','redactie'),{recursive:true});
  const cat=maakCatalogus(bronnen,[],{});
  const paginas=cat.paginas.map(p=>p.bron===bron?{...p,status}:p);
  const staat=join(root,'staat.json');
  await bestand(staat,JSON.stringify({documenten:{structuur:{publicatie:{paginas,globaal:leeg()}}}}));
  const env={...process.env,WD_STAAT:staat};
  delete env.WD_INHOUD;
  await run(process.execPath,[join(project,'scripts','bouw-redactie.mjs')],{cwd:root,env});
  for(const pad of [ics,affiche,media,bron+'index.html',alias+'index.html',omleiding+'index.html']){
    await assert.rejects(readFile(join(dist,pad)),{code:'ENOENT'});
  }
  assert.equal(await readFile(join(dist,gedeeld),'utf8'),'Testbijlage');
  for(const pad of ['/','/agenda/','/dorp/']){
    const html=await readFile(join(dist,pad,'index.html'),'utf8');
    const d=parseHTML(html).document;
    assert.doesNotMatch(html,/Avond aan tafel|Geheime plaats|Afgeschermde beschrijving|alleen-activiteit/);
    assert.equal(d.querySelector('[data-pagina]'),null);
    for(const agenda of d.querySelectorAll('[data-agenda]'))assert.deepEqual(JSON.parse(agenda.getAttribute('data-agenda')),[]);
  }
  const besloten=await readFile(join(werk,'_basis',bron,'index.html'),'utf8');
  assert.match(besloten,/Afgeschermde beschrijving/);
  const prefix=status==='intern'?'_interne-media':'_concept-media';
  assert.ok(besloten.includes('/'+prefix+'/ingetrokken/'));
  assert.equal((await readdir(join(werk,prefix,'ingetrokken'))).length,3);
  await assert.rejects(readFile(join(dist,prefix,'ingetrokken')),{code:'ENOENT'});
});
