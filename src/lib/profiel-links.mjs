import { categorieen } from '../../diensten/buurtportaal/profiel.mjs';
import { api, proefmodus } from './portaal-publiek.mjs';
export const categorielijst = (soort) => categorieen[soort] || categorieen.vereniging;
export function fotoUrl(id, klein = false, concept = false) {
  if (!api) return '';
  const url = new URL(api + '/foto/' + encodeURIComponent(id));
  if (klein) url.searchParams.set('maat', 'klein');
  if (concept) url.searchParams.set('concept', '1');
  else if (proefmodus()) url.searchParams.set('proef', '1');
  return url.href;
}
