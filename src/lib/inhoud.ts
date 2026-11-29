import { schema } from './model.mjs';

const bestanden = import.meta.glob('../../redactie/*/*.json', { eager: true, import: 'default' });
const [startpad, start] = Object.entries(bestanden).find(([pad]) => pad.endsWith('/start/hoofdpagina.json')) ??
  ['', null];

function lees(soort: 'activiteit' | 'dossier' | 'werkgroep', map: string) {
  return Object.entries(bestanden)
    .filter(([pad]) => pad.includes('/' + map + '/'))
    .map(([pad, data]) => {
      const id = pad.split('/').at(-1)!.replace(/\.json$/, '');
      const record = schema[soort].parse(data);
      return { ...record, id, soort, oefening: record.oefening ?? false };
    });
}

const activiteiten = lees('activiteit', 'activiteiten').sort((a, b) => a.datum.localeCompare(b.datum));
const dossiers = lees('dossier', 'dossiers').sort((a, b) => b.datum.localeCompare(a.datum));
const werkgroepen = lees('werkgroep', 'werkgroepen');
export const paginas = [...activiteiten, ...dossiers, ...werkgroepen];
export const startpagina = schema.start.parse(start, { reportInput: false });

export function vind(soort: string, id: string) {
  const pagina = paginas.find((item) => item.soort === soort && item.id === id);
  if (!pagina) throw new Error('Onbekende inhoud: ' + soort + '/' + id + ' (' + startpad + ')');
  return pagina;
}

export function vandaagInBrussel() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date());
}

export const inhoud = { activiteiten, dossiers, werkgroepen };
