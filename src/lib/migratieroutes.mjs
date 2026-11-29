// Oude Google Sites-ingangen met een bijbehorende functie op het nieuwe platform.
export const functies = {
  '/3012wd': { route: '', label: 'Naar de startpagina' },
  '/3012wd/nieuwsbrief': { route: 'nieuwsbrief/', label: 'Naar de nieuwsbrief' },
  '/3012wd/privacy': { route: 'privacy/', label: 'Privacy' },
  '/activiteiten/dorpscafé': { route: 'dorpscafe/', label: 'Dorpscafé' },
  '/activiteiten/fotos': { route: 'fotoalbums/', label: 'Fotoalbums' },
  '/3012wd/uitschrijven': { route: 'nieuwsbrief/#uitschrijven', label: 'Uitschrijven voor de nieuwsbrief' },
  '/activiteiten/agenda': { route: 'agenda/', label: 'Bekijk de dorpsagenda' },
  '/in-ons-dorp/verenigingen': { route: 'verenigingen/', label: 'Bekijk de verenigingengids' },
};

// Deze paden hebben zelf al een Astro-pagina. Eén dynamische route per ingang
// houdt het bouwresultaat eenduidig, ook bij overlappende padpatronen.
export const eigenIngangen = new Set([
  '/activiteiten', '/werkgroepen',
  ...['milieu', 'ruimte', 'sociaal', 'algemeen'].map((naam) => '/werkgroepen/wd-' + naam),
]);
