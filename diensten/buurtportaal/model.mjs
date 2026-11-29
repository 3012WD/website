import { profielvelden } from './profiel.mjs';

export class Portaalfout extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const eis = (voorwaarde, status, tekst) => {
  if (!voorwaarde) throw new Portaalfout(status, tekst);
};
export const organisatietypes = ['ondernemer', 'vereniging'];
export const isOrganisatie = (rij) => !!rij && organisatietypes.includes(rij.soort);
export const isId = (id) =>
  typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
function veld(data, naam, lengte, verplicht = true) {
  const waarde = data[naam] ?? '';
  eis(
    typeof waarde === 'string' &&
      waarde.trim().length <= lengte &&
      (!verplicht || waarde.trim().length > 0),
    400,
    'Controleer het veld ' + naam + '.',
  );
  return waarde.trim();
}
export function voorstel(soort, data) {
  eis(data && typeof data === 'object', 400, 'De bijdrage ontbreekt.');
  const inhoud = {
    titel: veld(data, 'titel', 110),
    intro: veld(data, 'intro', 2000, soort === 'activiteit'),
  };
  if (soort === 'activiteit') {
    const datum = veld(data, 'datum', 10);
    const aanvang = veld(data, 'aanvang', 5, false);
    const status = veld(data, 'status', 12);
    const dag = new Date(datum + 'T12:00:00Z');
    eis(
      /^\d{4}-\d\d-\d\d$/.test(datum) &&
        Number.isFinite(dag.getTime()) &&
        dag.toISOString().startsWith(datum),
      400,
      'Kies een geldige datum.',
    );
    eis(!aanvang || /^([01]\d|2[0-3]):[0-5]\d$/.test(aanvang), 400, 'Kies een geldig uur.');
    eis(['gepland', 'verplaatst', 'afgelast'].includes(status), 400, 'Kies een geldige status.');
    return { ...inhoud, datum, aanvang, locatie: veld(data, 'locatie', 180), status };
  }
  eis(organisatietypes.includes(soort), 400, 'Kies een geldig soort bijdrage.');
  const website = veld(data, 'website', 420, false);
  if (website) {
    let url;
    try {
      url = new URL(website);
    } catch {}
    eis(
      url?.protocol === 'https:' && !url.username && !url.password,
      400,
      'Gebruik een openbaar HTTPS-webadres.',
    );
  }
  // Alleen een gecontroleerde kopie uit het publieke webbeeldarchief kan als logo dienen.
  const logo = veld(data, 'logo', 150, false);
  eis(
    !logo || /^\/media\/[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif)$/.test(logo),
    400,
    'Kies een logo uit het webbeeldarchief.',
  );
  return { ...inhoud, website, logo, ...profielvelden(soort, data, { veld, eis, isId }) };
}
export function publiekVan(rij) {
  if (!rij.publiek || rij.soort === 'aanspraak') return null;
  const koppeling =
    rij.soort === 'activiteit' && isId(rij.organisatie) ? { organisatie: rij.organisatie } : {};
  return { id: rij.id, soort: rij.soort, ...koppeling, ...voorstel(rij.soort, rij.publiek) };
}
export const magBeheren = (rij, gebruiker, org) =>
  rij.soort === 'activiteit' && rij.organisatie
    ? org?.eigenaar === gebruiker.uid && !!org.publiek
    : rij.eigenaar === gebruiker.uid;

export function nieuweBijdrage(gebruiker, invoer, org, id) {
  eis(isId(id), 400, 'Ongeldig bijdragenummer.');
  const soort = invoer.soort;
  if (soort === 'aanspraak') {
    eis(
      isOrganisatie(org) && org.publiek && org.eigenaar !== gebruiker.uid,
      400,
      'Kies een bestaand profiel dat je wilt beheren.',
    );
    return {
      id,
      soort,
      eigenaar: gebruiker.uid,
      email: gebruiker.email,
      organisatie: org.id,
      voorstel: {
        titel: org.publiek.titel,
        intro: veld(invoer.inhoud, 'intro', 1200),
        doelversie: org.versie,
      },
      publiek: null,
      fase: 'ingediend',
      versie: 1,
    };
  }
  const inhoud = voorstel(soort, invoer.inhoud);
  eis(inhoud.intro, 400, 'Geef een korte beschrijving.');
  const alsOrganisatie = !!invoer.organisatie;
  if (alsOrganisatie)
    eis(
      soort === 'activiteit' && isOrganisatie(org) && org.eigenaar === gebruiker.uid && org.publiek,
      403,
      'Je kunt deze organisatie niet beheren.',
    );
  return {
    id,
    soort,
    eigenaar: gebruiker.uid,
    email: gebruiker.email,
    organisatie: alsOrganisatie ? org.id : null,
    voorstel: inhoud,
    publiek: alsOrganisatie ? inhoud : null,
    fase: alsOrganisatie ? 'gepubliceerd' : 'ingediend',
    versie: 1,
  };
}
export function wijzigBijdrage(rij, gebruiker, invoer, org) {
  eis(rij && rij.soort !== 'aanspraak', 404, 'Bijdrage niet gevonden.');
  eis(magBeheren(rij, gebruiker, org), 403, 'Je kunt deze bijdrage niet wijzigen.');
  eis(invoer.versie === rij.versie, 409, 'Deze bijdrage is intussen gewijzigd. Open de laatste versie.');
  const inhoud = voorstel(rij.soort, invoer.inhoud);
  const direct = isOrganisatie(rij) ? !!rij.publiek : !!rij.organisatie;
  return {
    ...rij,
    voorstel: inhoud,
    publiek: direct ? inhoud : rij.publiek,
    fase: direct ? 'gepubliceerd' : 'ingediend',
    versie: rij.versie + 1,
  };
}
export function beoordeel(rij, gebruiker, invoer, org) {
  eis(gebruiker.redacteur, 403, 'Alleen een redacteur kan bijdragen beoordelen.');
  eis(
    rij && rij.fase === 'ingediend' && invoer.versie === rij.versie,
    409,
    'Deze aanvraag is intussen gewijzigd of behandeld.',
  );
  eis(['goedkeuren', 'afwijzen'].includes(invoer.actie), 400, 'Kies een beslissing.');
  const goed = invoer.actie === 'goedkeuren';
  if (goed && rij.soort === 'aanspraak')
    eis(
      isOrganisatie(org) && org.versie === rij.voorstel.doelversie,
      409,
      'Het profiel is intussen gewijzigd. Beoordeel een nieuwe beheeraanvraag.',
    );
  return {
    ...rij,
    fase: goed ? 'gepubliceerd' : 'afgewezen',
    versie: rij.versie + 1,
    publiek: goed && rij.soort !== 'aanspraak' ? voorstel(rij.soort, rij.voorstel) : rij.publiek,
  };
}
