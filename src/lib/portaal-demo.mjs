import {
  nieuweBijdrage,
  wijzigBijdrage,
  beoordeel,
  publiekVan,
  isOrganisatie,
  magBeheren,
  eis,
} from '../../diensten/buurtportaal/model.mjs';

import basis from '../data/basisverenigingen.json' with { type: 'json' };
const basisRijen = () =>
  basis.map(({ id, soort, ...p }) => ({
    id,
    soort,
    eigenaar: null,
    email: null,
    organisatie: null,
    voorstel: p,
    publiek: p,
    fase: 'gepubliceerd',
    versie: 1,
  }));
const sleutel = '3012wd-lokale-buurtproef-v1';
export const proefaccounts = [
  { uid: 'buurtproef', naam: 'Proefbewoner', email: 'bewoner@example.invalid' },
  { uid: 'verenigingsproef', naam: 'Proefvereniging', email: 'vereniging@example.invalid' },
  { uid: 'redactieproef', naam: 'Proefredacteur', email: 'redactie@example.invalid', redacteur: true },
];
const voorbeeldId = '57799312-aea3-4de4-a48a-42082ac28d51';
function begin() {
  const inhoud = {
    titel: 'Proefvereniging De Tekentafel',
    intro: 'Fictief verenigingsprofiel voor de vrijwilligerstest.',
    website: '',
    logo: '',
  };
  return [
    {
      id: voorbeeldId,
      soort: 'vereniging',
      eigenaar: 'verenigingsproef',
      email: proefaccounts[1].email,
      organisatie: null,
      voorstel: inhoud,
      publiek: inhoud,
      fase: 'gepubliceerd',
      versie: 1,
    },
  ];
}
export function proefRijen() {
  const inhoud = sessionStorage.getItem(sleutel);
  const rijen = inhoud === null ? begin() : JSON.parse(inhoud);
  const ids = new Set(rijen.map((r) => r.id));
  return [...rijen, ...basisRijen().filter((r) => !ids.has(r.id))];
}
export function proefPubliek() {
  const rijen = proefRijen();
  return rijen
    .filter(
      (r) =>
        !r.organisatie ||
        r.soort !== 'activiteit' ||
        rijen.some((o) => o.id === r.organisatie && o.publiek),
    )
    .map(publiekVan)
    .filter(Boolean);
}
export function proefOverzicht(u) {
  const rijen = proefRijen();
  return rijen.filter(
    (r) =>
      u.redacteur ||
      magBeheren(
        r,
        u,
        rijen.find((o) => o.id === r.organisatie),
      ),
  );
}
export function proefSchrijf(u, i, beslissing = false) {
  const rijen = proefRijen();
  const oud = rijen.find((r) => r.id === i.id);
  const org = rijen.find((r) => r.id === (oud?.organisatie ?? i.organisatie));
  if (beslissing && i.actie === 'verbergen') {
    eis(
      u.redacteur && oud?.publiek && oud.versie === i.versie,
      409,
      'Kies een actuele gepubliceerde bijdrage.',
    );
    oud.publiek = null;
    oud.fase = 'afgewezen';
    oud.versie++;
  } else if (beslissing && i.actie === 'intrekken') {
    eis(
      u.redacteur && isOrganisatie(oud) && oud.versie === i.versie,
      409,
      'De beheerrechten konden niet worden ingetrokken.',
    );
    oud.eigenaar = null;
    oud.email = null;
    oud.versie++;
  } else {
    const rij = beslissing
      ? beoordeel(oud, u, i, org)
      : oud
        ? wijzigBijdrage(oud, u, i, org)
        : nieuweBijdrage(u, i, org, crypto.randomUUID());
    if (beslissing && rij.soort === 'aanspraak' && rij.fase === 'gepubliceerd') {
      org.eigenaar = rij.eigenaar;
      org.email = rij.email;
      org.versie++;
    }
    if (oud) rijen[rijen.indexOf(oud)] = rij;
    else {
      eis(
        !rijen.some(
          (r) =>
            rij.soort === 'aanspraak' &&
            r.soort === 'aanspraak' &&
            r.fase === 'ingediend' &&
            r.eigenaar === u.uid &&
            r.organisatie === rij.organisatie,
        ),
        409,
        'Deze beheeraanvraag staat al open.',
      );
      rijen.unshift(rij);
    }
  }
  sessionStorage.setItem(sleutel, JSON.stringify(rijen));
}
