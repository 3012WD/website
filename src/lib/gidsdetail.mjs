import { profielHtml, slug } from './gidsweergave.mjs';
import basis from '../data/basisverenigingen.json' with {type:'json'};
import { api, portaalPad, proefLink } from './portaal-publiek.mjs';
import { fotoUrl } from './profiel-links.mjs';
import { lokaalBeeld } from './profiel-formulier.mjs';
import { profielprent, brandpunt } from './dorpsbeelden.ts';
export function tekenProfiel(root, p, alle, bron = false) {
  const fotos = (p.fotos || []).map((f) => ({
    ...f,
    url: api ? fotoUrl(f.id) : lokaalBeeld(f.id, false),
    klein: api ? fotoUrl(f.id, true) : lokaalBeeld(f.id, true),
  }));
  const activiteiten = alle
    .filter((r) => r.soort === 'activiteit' && r.organisatie === p.id)
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .map((r) => ({ ...r, url: proefLink(portaalPad('buurtbijdrage/?id=' + r.id)) }));
  const claim = proefLink(portaalPad('buurtportaal/?actie=claim&profiel=' + p.id));
  const kop = root.closest('main').querySelector('[data-paginabeeld]');
  const eigenFoto = p.indeling === 'breed' && fotos[0]?.url ? fotos[0] : null;
  const basisprofiel = basis.find(item => item.id === p.id);
  const prent = profielprent(p.soort, p.categorie, basisprofiel ? '/verenigingen/'+slug(basisprofiel.titel)+'/' : '');
  const img = kop.querySelector('img');
  const beeldUrl = eigenFoto?.url || portaalPad(prent.bestand);
  kop.querySelector('source')?.remove();
  // Behoud een reeds geladen statische rubriekprent met haar versieparameter.
  if (new URL(img.src).pathname !== new URL(beeldUrl, document.baseURI).pathname || eigenFoto) img.src = beeldUrl;
  img.alt = eigenFoto?.alt || prent.alt;
  img.style.objectPosition = eigenFoto ? 'center' : brandpunt(prent.bestand);
  const bijschrift = kop.querySelector('figcaption');
  bijschrift.textContent = eigenFoto?.bijschrift || '';
  bijschrift.hidden = !bijschrift.textContent;
  root.innerHTML = profielHtml(p, { fotos, activiteiten, claim, bron });
  document.title = p.titel + ' · 3012WD';
}
