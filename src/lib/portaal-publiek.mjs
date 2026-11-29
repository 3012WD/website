const basis = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const parameters = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const ontwikkeling = import.meta.env.PUBLIC_ONTWIKKELING === 'ja';
const oefen = ontwikkeling && parameters.get('oefen') === '1';
export const api = oefen ? '' : (import.meta.env.PUBLIC_BUURTPORTAAL_API || '').replace(/\/$/, '');
if (api && new URL(api).protocol !== 'https:') throw new Error('Het buurtportaal vereist HTTPS.');
export const proefmodus = () => ontwikkeling && (oefen || parameters.get('proef') === '1');
export const portaalPad = (route) => basis + route.replace(/^\//, '');
export const proefLink = (url) =>
  proefmodus() ? url + (url.includes('?') ? '&' : '?') + (oefen ? 'oefen=1' : 'proef=1') : url;
export async function leesPubliekeBijdragen() {
  if (!api) {
    if (!proefmodus()) return [];
    const { proefPubliek } = await import('./portaal-demo.mjs');
    return proefPubliek();
  }
  const r = await fetch(api + '/publiek' + (proefmodus() ? '?proef=1' : ''), {
    credentials: 'same-origin',
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error('De buurtbijdragen zijn tijdelijk niet beschikbaar.');
  return r.json();
}
export async function leesPubliekeGids(soort) {
  return (await leesPubliekeBijdragen())
    .filter((r) => r.soort === soort)
    .map(metDetail)
    .sort((a, b) => a.titel.localeCompare(b.titel, 'nl-BE'));
}
function metDetail(rij) {
  return { ...rij, url: proefLink(portaalPad('buurtbijdrage/?id=' + encodeURIComponent(rij.id))) };
}
export async function leesPubliekeActiviteiten() {
  return (await leesPubliekeBijdragen())
    .filter((r) => r.soort === 'activiteit')
    .map(metDetail)
    .sort((a, b) => (a.datum + a.aanvang).localeCompare(b.datum + b.aanvang));
}
