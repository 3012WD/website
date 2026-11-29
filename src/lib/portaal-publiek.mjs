const basis = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
export const api = (import.meta.env.PUBLIC_BUURTPORTAAL_API || '').replace(/\/$/, '');
if (api && new URL(api).protocol !== 'https:') throw new Error('Het buurtportaal vereist HTTPS.');
export const portaalPad = (route) => basis + route.replace(/^\//, '');
export async function leesPubliekeBijdragen() {
  if (!api) return [];
  const r = await fetch(api + '/publiek', {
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
  return { ...rij, url: portaalPad('buurtbijdrage/?id=' + encodeURIComponent(rij.id)) };
}
export async function leesPubliekeActiviteiten() {
  return (await leesPubliekeBijdragen())
    .filter((r) => r.soort === 'activiteit')
    .map(metDetail)
    .sort((a, b) => (a.datum + a.aanvang).localeCompare(b.datum + b.aanvang));
}
