import inventaris from '../data/migratie.json';
import { pad } from './paden';
import { schema } from './model.mjs';

const bestanden = import.meta.glob('../../redactie/dorp/*.json', { eager: true, import: 'default' });
export const dorpspaginas = inventaris.map(({ oudpad, bestand }) => {
  const pagina = schema.dorp.parse(bestanden['../../redactie/dorp/' + bestand + '.json']);
  if (pagina.oudpad !== oudpad) throw new Error('Het historische pad is gewijzigd voor ' + bestand);
  return pagina;
});
export const deelgroepen = [
  { titel: 'Over 3012WD', pad: '/3012wd' },
  { titel: 'Activiteiten', pad: '/activiteiten' },
  { titel: 'In ons dorp', pad: '/in-ons-dorp' },
  { titel: 'Werkgroepen en dossiers', pad: '/werkgroepen' },
  { titel: 'Verkiezingen', pad: '/werkgroepen/verkiezingen-' },
];
export function dorpspad(oudpad: string) {
  return pad('dorp' + oudpad + '/');
}
export function groepVan(oudpad: string) {
  if (oudpad.startsWith('/werkgroepen/verkiezingen-')) return deelgroepen[4];
  return deelgroepen.find((groep) => oudpad === groep.pad || oudpad.startsWith(groep.pad + '/'))!;
}
