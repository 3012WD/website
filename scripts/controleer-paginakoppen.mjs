import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, resolve, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export async function controleerPaginakoppen(map) {
  const basis = resolve(map);
  const hashes = new Map();
  let aantal = 0;
  for (const bestand of await readdir(basis, { recursive: true })) {
    if (!bestand.endsWith('index.html')) continue;
    const pagina = '/' + relative(basis,dirname(resolve(basis,bestand))).split(sep).filter(Boolean).join('/') + '/';
    if (pagina === '//') continue;
    const html = await readFile(resolve(basis,bestand),'utf8');
    if (!/<main\b[^>]*\bid="inhoud"/i.test(html)) continue;
    assert.equal((html.match(/\sdata-paginabeeld(?=[\s=>])/gi) || []).length,1,pagina+' · aantal paginabeelden');
    assert.equal((html.match(/<h1\b/gi) || []).length,1,pagina+' · aantal titels');
    const beeld = html.match(/\sdata-paginabeeld[^>]*>[\s\S]*?<img\b([^>]+)>/i)?.[1];
    const src = beeld?.match(/\bsrc="([^"]+)"/)?.[1];
    const alt = beeld?.match(/\balt="([^"]*)"/)?.[1];
    assert.ok(src && alt,pagina+' · afbeelding en alternatieve tekst');
    const lokaal = new URL(src,'https://voorbeeld.invalid').pathname.match(/\/(?:illustraties|media)\/.+$/)?.[0];
    assert.ok(lokaal,pagina+' · verwacht lokaal beeld');
    const data = await readFile(resolve(basis,'.'+decodeURIComponent(lokaal)));
    const hash = createHash('sha256').update(data).digest('hex');
    const routes = hashes.get(hash) || [];
    routes.push(pagina);
    hashes.set(hash,routes);
    aantal++;
  }
  assert.ok(aantal > 0,'Geen publieke paginabeelden gevonden in '+basis);
  const dubbels = [...hashes.values()].filter(paden=>paden.length>1).map(paden=>paden.sort());
  for (const paden of dubbels) {
    assert.deepEqual(paden,['/agenda/dorpscafe-2026/','/dorpscafe/'],'Hetzelfde hoofdbeeld op '+paden.join(', '));
  }
  return { aantal, verschillende:hashes.size, aliassen:dubbels.length };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const uitslag = await controleerPaginakoppen(process.argv[2] || 'dist');
  console.log(uitslag.aantal+' publieke subpagina’s · '+uitslag.verschillende+' verschillende paginabeelden · '+uitslag.aliassen+' gedeeld beeld voor gelijkwaardige ingangen.');
}
