import { bloknamen, indelingen } from '../../diensten/buurtportaal/profiel.mjs';
import { portaalPad, proefLink } from './portaal-publiek.mjs';
export const ontsnap = (waarde) =>
  String(waarde ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const a = (tekst, url, klasse = '') =>
  '<a class="' + onts(klasse) + '" href="' + onts(url) + '">' + onts(tekst) + '</a>';
const onts = ontsnap;
const veiligWeb = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
  } catch {
    return '';
  }
};
export const slug = (titel) =>
  titel
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
export function gidskaart(p, url, beeld = '') {
  const initialen = p.titel
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('');
  const miniatuur = beeld
    ? '<img class="gidsminiatuur" loading="lazy" alt="" src="' + onts(beeld) + '"/>'
    : '<span class="gidsmonogram" aria-hidden="true">' + onts(initialen) + '</span>';
  return (
    '<li><a class="gidskaart" href="' +
    onts(url) +
    '">' +
    miniatuur +
    '<span><small>' +
    onts(p.categorie || 'Overig') +
    '</small><strong>' +
    onts(p.titel) +
    '</strong>' +
    (p.intro ? '<span>' + onts(p.intro) + '</span>' : '') +
    '</span><b aria-hidden="true">→</b></a></li>'
  );
}
function sectie(naam, inhoud) {
  return inhoud ? '<section class="gidsdeel"><h2>' + onts(naam) + '</h2>' + inhoud + '</section>' : '';
}
const alinea = (s) => (s ? '<p class="gidsregels">' + onts(s) + '</p>' : '');
function figuur(f, klein = false) {
  return f?.url
    ? '<figure><img src="' +
        onts(klein ? f.klein || f.url : f.url) +
        '" alt="' +
        onts(f.alt) +
        '" loading="' +
        (klein ? 'lazy' : 'eager') +
        '"/>' +
        (f.bijschrift ? '<figcaption>' + onts(f.bijschrift) + '</figcaption>' : '') +
        '</figure>'
    : '';
}
function contact(p) {
  const link = veiligWeb(p.website),
    net = (p.sociaal || []).map(veiligWeb).filter(Boolean);
  return [
    alinea(p.contactpersoon),
    p.contactmail
      ? p.voorbeeld
        ? alinea(p.contactmail)
        : '<p>' + a(p.contactmail, 'mailto:' + p.contactmail) + '</p>'
      : '',
    p.telefoon
      ? p.voorbeeld
        ? alinea(p.telefoon)
        : '<p>' + a(p.telefoon, 'tel:' + p.telefoon.replace(/[^\d+]/g, '')) + '</p>'
      : '',
    link ? '<p>' + a('Website · ' + new URL(link).hostname, link) + '</p>' : '',
    ...net.map((url) => '<p>' + a('Sociaal · ' + new URL(url).hostname, url) + '</p>'),
  ].join('');
}
function bezoek(p) {
  if (!p.adres && !p.punt && !p.toegankelijkheid) return '';
  let kaart = '';
  const bestemming = p.punt ? p.punt.lat + ',' + p.punt.lon : p.adres;
  if (bestemming) {
    const q = encodeURIComponent(bestemming);
    const kaartUrl = p.punt
      ? 'https://www.openstreetmap.org/?mlat=' + p.punt.lat + '&mlon=' + p.punt.lon + '&zoom=16'
      : 'https://www.openstreetmap.org/search?query=' + q;
    kaart =
      '<p class="portaalacties">' +
      a('Bekijk op kaart', kaartUrl) +
      a('Route plannen', 'https://www.google.com/maps/dir/?api=1&destination=' + q) +
      '</p>';
    if (p.punt) {
      const { lat, lon } = p.punt;
      const embed =
        'https://www.openstreetmap.org/export/embed.html?bbox=' +
        [lon - 0.009, lat - 0.004, lon + 0.009, lat + 0.004].join(',') +
        '&layer=mapnik&marker=' +
        q;
      kaart +=
        '<button type="button" class="kaartladen" data-kaart="' +
        onts(embed) +
        '">Open kaart op deze pagina</button>';
    }
  }
  return alinea(p.adres) + alinea(p.toegankelijkheid) + kaart;
}
export function profielHtml(p, { fotos = [], activiteiten = [], claim = '', bron = false } = {}) {
  const layout = Object.hasOwn(indelingen, p.indeling) ? p.indeling : 'compact';
  const openingsbeeld = layout === 'naast' || (layout === 'breed' && !p.voorbeeld) ? fotos[0] : null;
  const overzicht = activiteiten
    .map(
      (r) =>
        '<li>' +
        (r.url ? a(r.titel, r.url) : '<strong>' + onts(r.titel) + '</strong>') +
        '<p>' +
        onts([r.tijd || r.datum, r.aanvang, r.locatie].filter(Boolean).join(' · ')) +
        '</p></li>',
    )
    .join('');
  const album = (openingsbeeld ? fotos.slice(1) : fotos).map((f) => figuur(f, true)).join('');
  const delen = {
    verhaal: alinea(p.verhaal),
    uren: alinea(p.uren),
    bezoek: bezoek(p),
    contact: contact(p),
    activiteiten: overzicht ? '<ul class="profielagenda">' + overzicht + '</ul>' : '',
    fotos: album ? '<div class="profielalbum">' + album + '</div>' : '',
  };
  const gids = p.soort === 'vereniging' ? 'verenigingen' : 'ondernemers',
    naam = p.soort === 'vereniging' ? 'Verenigingen' : 'Ondernemers';
  const kop =
    '<div><p class="gidsrubriek">' +
    onts(p.categorie || 'Overig') +
    '</p><h1>' +
    onts(p.titel) +
    '</h1>' +
    alinea(p.intro) +
    '</div>';
  return (
    '<nav class="gidspad" aria-label="Kruimelpad">' +
    a(naam, proefLink(portaalPad(gids + '/'))) +
    '</nav>' +
    (p.voorbeeld
      ? '<p class="voorbeeldmelding"><strong>Fictief voorbeeld</strong> · Dit profiel toont hoe een eigen pagina eruit kan zien. De organisatie, contactgegevens en activiteiten zijn verzonnen.</p>'
      : '') +
    '<header class="profielkop ' +
    layout +
    '">' +
    kop +
    (layout === 'naast' ? figuur(openingsbeeld) : '') +
    '</header>' +
    (p.blokken || Object.keys(bloknamen)).map((b) => sectie(bloknamen[b], delen[b])).join('') +
    (bron
      ? '<p>' +
        a('Verenigingen per rubriek', portaalPad('dorp/in-ons-dorp/verenigingen/')) +
        '</p>'
      : '') +
    (claim ? '<p>' + a('Beheer van dit profiel aanvragen', claim, 'knop') + '</p>' : '')
  );
}
export function bedienKaart(root) {
  root.addEventListener('click', (e) => {
    const k = e.target.closest?.('[data-kaart]');
    if (!k) return;
    const frame = document.createElement('iframe');
    frame.src = k.dataset.kaart;
    frame.title = 'Kaart van de ontmoetingsplaats';
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    frame.className = 'profielkaart';
    k.replaceWith(frame);
  });
}
