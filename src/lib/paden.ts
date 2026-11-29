export const rubrieken: Record<string, string> = {
  activiteit: 'activiteiten',
  dossier: 'dossiers',
  werkgroep: 'werkgroepen',
};

export function pad(route = '') {
  return import.meta.env.BASE_URL.replace(/\/$/, '') + '/' + route.replace(/^\//, '');
}

export function paginapad(pagina: { soort: string; id: string }) {
  return pad((pagina.soort === 'activiteit' ? 'agenda' : rubrieken[pagina.soort]) + '/' + pagina.id + '/');
}

export function datumtekst(datum: string) {
  return new Intl.DateTimeFormat('nl-BE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(datum + 'T12:00:00Z'));
}
