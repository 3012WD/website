import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, sep } from 'node:path';
import { parseHTML } from 'linkedom';
import { statusVoorBezoeker } from '../src/redactie/pagina.mjs';

const eigenSite = 'https://www.3012wd.be';
const bestandsroute = /^\/(?:(?:affiches|media|documenten|opnamen|illustraties)\/(?:[\w-]+\/)*[\w-]+\.(?:pdf|csv|mp3|mp4|webm|avif|webp|png|jpe?g|svg)|agenda\/[\w-]+\.ics)$/i;
const attributen = ['href','src','srcset','poster'];
function webpad(link) {
  if (!link || (!link.startsWith('/') && !link.startsWith(eigenSite+'/'))) return null;
  try { const u = new URL(link, eigenSite); return u.origin === eigenSite ? u.pathname : null; }
  catch { return null; }
}
function bezoekBestanden(doc, functie) {
  let gewijzigd = false;
  for (const n of doc.querySelectorAll('[href],[src],[srcset],[poster]')) {
    for (const a of attributen) {
      if (!n.hasAttribute(a)) continue;
      const was = n.getAttribute(a);
      const items = a === 'srcset' ? was.split(',').map(s => s.trim().split(/\s+/)) : [[was]];
      const over = [];
      for (const [waarde,...maat] of items) {
        const route = webpad(waarde);
        const nieuw = route && bestandsroute.test(route) ? functie(route,waarde) : waarde;
        if (nieuw !== null) over.push([nieuw,...maat].join(' '));
      }
      if (over.length !== items.length && !over.length) {
        if (a === 'poster') n.removeAttribute(a);
        else n.remove();
        gewijzigd = true;
      } else if (over.join(', ') !== items.map(s=>s.join(' ')).join(', ')) {
        n.setAttribute(a,over.join(', '));
        gewijzigd = true;
      }
    }
  }
  return gewijzigd;
}
async function bestanden(root) {
  const entries = await readdir(root,{recursive:true,withFileTypes:true});
  return entries.filter(e=>e.isFile()).map(e=>'/'+relative(root,join(e.parentPath,e.name)).split(sep).join('/'));
}

// Beperk alleen de gegenereerde uitgave. De afgeschermde werkplaats behoudt de benodigde bijlagen.
export async function pasPublicatiebijlagenToe({ uit, werk, bronnen, structuur, cat }) {
  const perBron = new Map(structuur.paginas.filter(p=>p.bron).map(p=>[p.bron,p]));
  const ingetrokken = new Map();
  for (const [bron,p] of perBron) {
    const status = statusVoorBezoeker(p,perBron,cat);
    if (bronnen.has(bron) && status !== 'openbaar') ingetrokken.set(bron,status);
  }
  const verplaatst = [...perBron.values()].some(p=>p.bron!==p.pad);
  if (!ingetrokken.size && !verplaatst) return;
  const namen = await bestanden(uit);
  const aanwezig = new Set(namen);
  const kandidaten = new Map(), geblokkeerd = new Set();
  function onthoud(pad,status) {
    if (aanwezig.has(pad) && kandidaten.get(pad)!=='intern') kandidaten.set(pad,status);
  }
  for (const [bron,status] of ingetrokken) {
    const {document} = parseHTML(bronnen.get(bron));
    bezoekBestanden(document,(pad,waarde)=>{onthoud(pad,status);return waarde});
    const id = /^\/agenda\/([\w-]+)\/$/.exec(bron)?.[1];
    if (id) for (const pad of namen) {
      if (pad==='/agenda/'+id+'.ics' || pad.startsWith('/affiches/'+id+'/')) {
        geblokkeerd.add(pad); onthoud(pad,status);
      }
    }
  }
  const publiekGebruikt = new Set();
  const omleidingen = new Map();
  const naarOmleiding = new Map();
  for (const pad of namen.filter(p=>p.endsWith('/index.html'))) {
    const plek = join(uit,pad);
    const html = await readFile(plek,'utf8');
    const {document} = parseHTML(html);
    for (const link of document.querySelectorAll('a[href]')) {
      const naar = webpad(link.getAttribute('href'));
      if (!naar || perBron.has(naar) || !naar.endsWith('/')) continue;
      if (!naarOmleiding.has(naar)) naarOmleiding.set(naar,new Set());
      naarOmleiding.get(naar).add(plek);
    }
    const refresh = document.querySelector('meta[http-equiv="refresh" i]');
    if (refresh) {
      const naar = webpad(refresh.getAttribute('content')?.match(/;\s*url=(.+)$/i)?.[1]);
      if (naar) omleidingen.set(pad.slice(0,-10),{plek,naar,document,refresh});
    }
    if (!ingetrokken.size) continue;
    const gewijzigd = bezoekBestanden(document,(route,waarde)=>{
      if (geblokkeerd.has(route)) return null;
      publiekGebruikt.add(route);
      return waarde;
    });
    if (gewijzigd) await writeFile(plek,document.toString());
  }
  for (const [route,{plek,naar,document,refresh}] of omleidingen) {
    let eind = naar;
    const gezien = new Set([route]);
    while (omleidingen.has(eind) && !gezien.has(eind)) { gezien.add(eind); eind=omleidingen.get(eind).naar; }
    if (ingetrokken.has(eind)) {
      await rm(plek);
      for (const verwijzer of naarOmleiding.get(route)??[]) {
        if ([...omleidingen.values()].some(item=>item.plek===verwijzer)) continue;
        const d=parseHTML(await readFile(verwijzer,'utf8')).document;
        for (const a of d.querySelectorAll('a[href]')) {
          if(webpad(a.getAttribute('href'))===route)(a.closest('[data-pagina],.affiche,.kaart')??a).remove();
        }
        await writeFile(verwijzer,d.toString());
      }
      continue;
    }
    const huidig=perBron.get(eind)?.pad;
    if (!huidig || huidig===eind) continue;
    refresh.setAttribute('content','0;url='+huidig);
    document.title='Doorverwijzing';
    document.querySelector('link[rel=canonical]')?.setAttribute('href',eigenSite+huidig);
    const link=document.querySelector('a'); if(link){link.setAttribute('href',huidig);link.textContent='Open de pagina'}
    await writeFile(plek,document.toString());
  }
  const verhuisd = new Map();
  for (const [pad,status] of kandidaten) {
    if (publiekGebruikt.has(pad) && !geblokkeerd.has(pad)) continue;
    const naam = createHash('sha256').update(pad).digest('hex')+extname(pad);
    const privaat = (status==='intern'?'/_interne-media/':'/_concept-media/')+'ingetrokken/'+naam;
    const van=join(uit,pad), naar=join(werk,privaat);
    await mkdir(dirname(naar),{recursive:true});
    await copyFile(van,naar);
    await rm(van);
    verhuisd.set(pad,privaat);
  }
  if (!verhuisd.size) return;
  cat.beelden = cat.beelden.filter(b=>!verhuisd.has(webpad(b.bestand)));
  for (const [bron,html] of bronnen) {
    const {document} = parseHTML(html);
    const gewijzigd = bezoekBestanden(document,(pad,waarde)=>verhuisd.get(pad)??waarde);
    if (gewijzigd) await writeFile(join(werk,'_basis',bron,'index.html'),document.toString());
  }
}
