import { z } from 'zod';
import dorpsreeks from '../data/dorpsreeks.json' with { type: 'json' };

const tekst = z.string().trim().min(1);
const datum = z.iso.date();
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const afbeelding = z.object({
  bestand: z.string().regex(/^\/(?:media\/[a-zA-Z0-9_/-]+|illustraties\/(?:(?:kaarten|koppen|dorpsreeks|archief|gids)\/)?[a-zA-Z0-9_-]+)\.(?:avif|webp|png|jpe?g)$/),
  alt: tekst,
});
const tijd = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

// Sveltia laat lege optionele velden afhankelijk van de widget weg of geeft null of een lege tekenreeks.
const leeg = waarde => waarde == null || (typeof waarde === 'string' && waarde.trim() === '');
const zonderLegeWaarde = waarde => leeg(waarde) ? undefined : waarde;
const optioneel = veld => z.preprocess(zonderLegeWaarde, veld.optional());
function zonderLeegBeeld(waarde) {
  if (leeg(waarde)) return undefined;
  if (typeof waarde === 'object' && !Array.isArray(waarde) &&
      Object.keys(waarde).every(sleutel => ['bestand', 'alt'].includes(sleutel)) &&
      leeg(waarde.bestand) && leeg(waarde.alt)) return undefined;
  return waarde;
}
const optioneelBeeld = z.preprocess(zonderLeegBeeld, afbeelding.optional());
const dorpsillustratie = z.object({
  bestand: z.string().regex(/^\/(?:media|illustraties(?:\/(?:kaarten|koppen|dorpsreeks|archief|gids))?)\/[a-zA-Z0-9_-]+\.(?:png|webp|jpe?g|avif)$/),
  alt: tekst,
});

const basis = z.object({ oefening: optioneel(z.boolean()), titel: tekst, intro: tekst, beeld: optioneelBeeld });
const verhaalblok = z.discriminatedUnion('type', [
  z.object({ type: z.literal('tekst'), titel: optioneel(tekst), tekst }),
  z.object({ type: z.literal('beeld'), beeld: afbeelding, bijschrift: optioneel(tekst), opAffiche: optioneel(z.boolean()) }),
  z.object({ type: z.literal('citaat'), tekst, naam: optioneel(tekst) }),
  z.object({ type: z.literal('oproep'), tekst, werkgroep: id }),
]);
const blokken = z.preprocess(zonderLegeWaarde, z.array(verhaalblok).default([]));
const activiteit = basis.extend({
  datum,
  aanvang: tijd,
  einde: optioneel(tijd),
  toegang: optioneel(tekst),
  programma: z.preprocess(zonderLegeWaarde, z.array(tekst).default([])),
  locatie: tekst,
  status: z.enum(['gepland', 'verplaatst', 'afgelast']),
  werkgroep: id,
  blokken,
}).refine(item => !item.einde || item.einde > item.aanvang, { message: 'De eindtijd moet na de aanvang vallen.' });
const dossier = basis.extend({
  datum,
  status: tekst,
  indeling: z.enum(['tekst', 'breed', 'naast']),
  werkgroep: id,
  blokken,
});
const werkgroep = basis.extend({ thema: tekst, blokken });
const verwijzing = z.object({ soort: z.enum(['dorpspagina', 'activiteit', 'dossier', 'werkgroep']), pagina: id });
const kaart = verwijzing.extend({ uitsnede: z.enum(['breed', 'compact']).default('breed') });
const rij = z.object({
  indeling: z.enum(['gelijk', 'beeld-naast', 'kaart-breed']),
  kaarten: z.array(kaart).min(1).max(3),
});
const affiche = z.object({
  type: z.literal('affiche'),
  activiteit: id,
  bijschrift: tekst,
  vanaf: optioneel(datum),
  totEnMet: optioneel(datum),
}).refine(({ vanaf, totEnMet }) => !vanaf || !totEnMet || vanaf <= totEnMet, {
  message: 'De einddatum valt vóór de begindatum.',
});
const startblok = z.union([
  z.object({ type: z.literal('beeldheader') }),
  z.object({ type: z.literal('agenda') }),
  z.object({ type: z.literal('uitgelicht'), kaarten: z.preprocess(zonderLegeWaarde, z.array(kaart).max(3).default([])) }),
  affiche,
  z.object({ type: z.literal('artikels'), titel: tekst, rijen: z.array(rij).min(1) }),
  z.object({
    type: z.literal('beeldreeks'), titel: tekst,
    beelden: z.array(z.enum(dorpsreeks.map(beeld => beeld.id))).min(1)
      .refine(beelden => new Set(beelden).size === beelden.length, 'Kies elk beeld maximaal eenmaal.'),
  }),
  z.object({ type: z.literal('werkgroepen') }),
  z.object({ type: z.literal('dorpsgids') }),
  z.object({ type: z.literal('nieuwsbrief') }),
]);

export const schema = {
  dorp: z.object({
    titel: tekst,
    oudpad: z.string().regex(/^\/(?:[\p{Ll}0-9-]+\/)*[\p{Ll}0-9-]+$/u),
    inhoud: z.string(),
    beeld: z.preprocess(zonderLeegBeeld, dorpsillustratie.optional()),
    galerij: z.preprocess(zonderLegeWaarde, z.array(dorpsillustratie.extend({
      bijschrift: optioneel(z.string()),
    })).default([])),
  }),
  activiteit,
  dossier,
  werkgroep,
  start: z.object({
    heroVideo: optioneel(z.string().regex(/^\/media\/[a-zA-Z0-9_-]+\.(mp4|webm)$/)),
    eigenDorpsbeeld: optioneelBeeld,
    eigenDorpsbeeldMobiel: optioneelBeeld,
    logostrook: z.enum(['verborgen', 'stil', 'bewegend']).default('verborgen'),
    blokken: z.array(startblok).min(1),
  }),
};

const lokaleDatum = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' });

export function isZichtbaar(blok, vandaag = lokaleDatum.format(new Date())) {
  return blok.type !== 'affiche' ||
    ((!blok.vanaf || blok.vanaf <= vandaag) && (!blok.totEnMet || vandaag <= blok.totEnMet));
}
