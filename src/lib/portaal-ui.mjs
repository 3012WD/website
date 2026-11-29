import { fotoUrl } from './profiel-links.mjs';
import { profielEditor, lokaalBeeld } from './profiel-formulier.mjs';
import { api, portaalPad } from './portaal-publiek.mjs';
import { proefaccounts, proefOverzicht, proefPubliek, proefSchrijf } from './portaal-demo.mjs';
import { isOrganisatie, magBeheren } from '../../diensten/buurtportaal/model.mjs';
const el = (id) => document.getElementById(id);
const formulier = el('bijdrage'),
  melding = el('portaalmelding');
const startactie = new URLSearchParams(location.search).get('actie');
let interneProef = !api;
let aanvraag = null;
let gebruiker = null,
  token = null,
  rijen = [],
  gids = [],
  bewerkt = null,
  soort = '',
  bezig = false;
const editor = profielEditor(formulier, () => token);
const parameters = new URLSearchParams(location.search);
function openStart() {
  if (startactie === 'activiteit') invoer('activiteit');
  if (startactie === 'profiel') invoer('profiel');
  if (startactie === 'claim') {
    const eigen = rijen.find(
      (r) => r.id === parameters.get('profiel') && isOrganisatie(r) && r.eigenaar === gebruiker.uid,
    );
    if (eigen) invoer(eigen.soort, eigen);
    else invoer('aanspraak');
  }
}
function element(tag, tekst) {
  const n = document.createElement(tag);
  if (tekst) n.textContent = tekst;
  return n;
}
function knop(tekst, actie) {
  const k = element('button', tekst);
  k.type = 'button';
  k.addEventListener('click', actie);
  return k;
}
function toonMelding(tekst) {
  melding.textContent = tekst;
}
async function verzoek(pad, invoer) {
  const opties = { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15000) };
  if (invoer) {
    opties.method = 'POST';
    opties.headers['Content-Type'] = 'application/json';
    opties.body = JSON.stringify(invoer);
  }
  const r = await fetch(api + pad, opties);
  const data = await r.json();
  if (!r.ok) {
    if (r.status === 401) uitloggen();
    throw new Error(data.melding || 'De verbinding is onderbroken.');
  }
  return data;
}
async function herlaad() {
  if (api) {
    const data = await verzoek('/overzicht');
    gebruiker = data.gebruiker;
    rijen = data.rijen;
    interneProef = data.interneProef;
    const r = await fetch(api + '/publiek' + (interneProef ? '?proef=1' : ''), {
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw new Error('De organisatiegids kon niet worden geladen.');
    gids = await r.json();
  } else {
    rijen = proefOverzicht(gebruiker);
    gids = proefPubliek();
  }
  el('aanmelden').hidden = true;
  el('werkruimte').hidden = false;
  el('account').textContent = gebruiker.naam || gebruiker.email;
  el('overzichtstitel').textContent = gebruiker.redacteur
    ? 'Bijdragen en beoordeling'
    : 'Mijn bijdragen';
  tekenOverzicht();
}
async function handel(actie) {
  if (bezig) return;
  bezig = true;
  try {
    await actie();
  } catch (fout) {
    toonMelding(fout.message);
  } finally {
    bezig = false;
  }
}
function optie(sel, id, naam) {
  const o = element('option', naam);
  o.value = id;
  sel.append(o);
}
function invoer(type, rij = null) {
  bewerkt = rij;
  aanvraag = crypto.randomUUID();
  soort = type;
  formulier.reset();
  formulier.hidden = false;
  if (type === 'profiel' && ['ondernemer', 'vereniging'].includes(parameters.get('soort')))
    formulier.elements.soort.value = parameters.get('soort');
  const event = type === 'activiteit',
    claim = type === 'aanspraak';
  const groepen = event
    ? rijen.filter((r) => isOrganisatie(r) && r.publiek && r.eigenaar === gebruiker.uid)
    : gids.filter(
        (r) => isOrganisatie(r) && !rijen.some((e) => e.id === r.id && e.eigenaar === gebruiker.uid),
      );
  const zicht = {
    profiel: !event && !claim,
    soort: !event && !claim && !rij,
    organisatie: !rij && (claim || (event && groepen.length > 0)),
    titel: !claim,
    event,
    website: !claim && !event,
    logo: !claim && !event && formulier.elements.logo.options.length > 1,
  };
  for (const p of formulier.querySelectorAll('[data-veld]')) {
    p.hidden = !zicht[p.dataset.veld];
    if (p.tagName === 'FIELDSET') p.disabled = p.hidden;
    for (const veld of p.querySelectorAll('input,select')) veld.disabled = p.hidden;
  }
  const keuze = formulier.elements.organisatie;
  keuze.replaceChildren();
  keuze.required = claim;
  if (event) optie(keuze, '', 'Mezelf');
  if (claim) optie(keuze, '', 'Kies een organisatie');
  for (const g of groepen) optie(keuze, g.id, g.publiek?.titel || g.titel);
  if (claim && groepen.some((g) => g.id === parameters.get('profiel')))
    keuze.value = parameters.get('profiel');
  el('orglabel').textContent = claim ? 'Organisatie' : 'Publiceren namens';
  el('tekstlabel').textContent = claim
    ? 'Hoe kan de redactie je bevoegdheid controleren?'
    : 'Beschrijving';
  el('formtitel').textContent = rij
    ? 'Bijdrage wijzigen'
    : event
      ? 'Eigen activiteit indienen'
      : claim
        ? 'Bestaand profiel beheren'
        : 'Een profiel aanvragen';
  for (const [k, v] of Object.entries(rij?.voorstel || {}))
    if (formulier.elements[k]) formulier.elements[k].value = v;
  if (!event && !claim) editor.open(type, rij, rij?.id || aanvraag);
  else editor.sluit();
  if (claim && groepen.length === 0)
    toonMelding(
      'Er zijn momenteel geen profielen die je kunt overnemen. Je kunt wel een profiel aanvragen.',
    );
  else toonMelding('');
  formulier.scrollIntoView({ block: 'nearest' });
  formulier.querySelector('label:not([hidden]) :is(input,select,textarea):not(:disabled)')?.focus();
}
function tekenOverzicht() {
  const box = el('bijdragen');
  box.replaceChildren();
  if (!rijen.length) box.append(element('p', 'Je hebt nog geen bijdragen.'));
  for (const r of rijen) {
    const kaart = element('article');
    kaart.className = 'bijdragekaart';
    kaart.append(
      element('h3', r.voorstel.titel),
      element('p', r.soort + ' · ' + r.fase),
      element('p', r.voorstel.intro),
    );
    if (r.soort === 'activiteit')
      kaart.append(
        element(
          'p',
          [r.voorstel.datum, r.voorstel.aanvang, r.voorstel.locatie, r.voorstel.status]
            .filter(Boolean)
            .join(' · '),
        ),
      );
    if (isOrganisatie(r) && r.voorstel.website) kaart.append(element('p', r.voorstel.website));
    if (isOrganisatie(r)) {
      const details = element('details'),
        samenvatting = element('summary', 'Volledig profiel beoordelen');
      details.append(samenvatting);
      const p = r.voorstel;
      for (const [naam, waarde] of Object.entries({
        Categorie: p.categorie,
        Indeling: p.indeling,
        Voorstelling: p.verhaal,
        Contactpersoon: p.contactpersoon,
        'Publiek e-mailadres': p.contactmail,
        Telefoon: p.telefoon,
        Adres: p.adres,
        Kaartpunt: p.punt && [p.punt.lat, p.punt.lon].join(', '),
        Uren: p.uren,
        Toegankelijkheid: p.toegankelijkheid,
        'Sociale links': p.sociaal?.join(' · '),
      }))
        if (waarde) details.append(element('p', naam + ' · ' + waarde));
      details.addEventListener('toggle', async () => {
        if (!details.open || details.dataset.geladen) return;
        details.dataset.geladen = '1';
        for (const f of p.fotos || []) {
          const fig = element('figure'),
            img = element('img');
          img.width = 200;
          img.alt = f.alt;
          fig.append(img, element('figcaption', [f.alt, f.bijschrift].filter(Boolean).join(' · ')));
          details.append(fig);
          try {
            if (!api) {
              img.src = lokaalBeeld(f.id, true);
              continue;
            }
            const resp = await fetch(fotoUrl(f.id, true, true), {
              headers: { Authorization: 'Bearer ' + token },
            });
            if (!resp.ok) throw Error();
            const object = URL.createObjectURL(await resp.blob());
            img.onload = () => URL.revokeObjectURL(object);
            img.src = object;
          } catch {
            fig.append(element('p', 'Deze foto kon niet worden geladen.'));
          }
        }
      });
      kaart.append(details);
    }
    if (gebruiker.redacteur && r.email) kaart.append(element('p', 'Aanvrager: ' + r.email));
    const acties = element('div');
    acties.className = 'portaalacties';
    if (
      r.soort !== 'aanspraak' &&
      magBeheren(
        r,
        gebruiker,
        rijen.find((o) => o.id === r.organisatie),
      )
    )
      acties.append(knop('Wijzigen', () => invoer(r.soort, r)));
    if (gebruiker.redacteur && r.fase === 'ingediend')
      for (const actie of ['goedkeuren', 'afwijzen'])
        acties.append(knop(actie === 'goedkeuren' ? 'Goedkeuren' : 'Afwijzen', () => beslis(r, actie)));
    if (gebruiker.redacteur && r.publiek)
      acties.append(
        knop('Van de site halen', () => bevestigBesluit(r, 'verbergen')),
      );
    if (gebruiker.redacteur && isOrganisatie(r) && r.publiek && r.eigenaar)
      acties.append(
        knop('Beheerrecht intrekken', () => bevestigBesluit(r, 'intrekken')),
      );
    if (r.publiek) {
      const a = element('a', 'Publieke pagina');
      const weergave = !api ? '&oefen=1' : '';
      a.href = portaalPad('buurtbijdrage/?id=' + r.id + weergave);
      acties.append(a);
    }
    if (acties.childElementCount) kaart.append(acties);
    box.append(kaart);
  }
}
function bevestigBesluit(r, actie) {
  const venster = el('portaalbesluit');
  const titel = '‘' + r.voorstel.titel + '’';
  el('besluitvraag').textContent = actie === 'verbergen'
    ? titel + ' van de site halen?'
    : 'Het beheerrecht voor ' + titel + ' intrekken?';
  el('besluitannuleren').onclick = () => venster.close();
  el('besluitbevestigen').onclick = () => {
    venster.close();
    beslis(r, actie);
  };
  venster.showModal();
}
function beslis(r, actie) {
  return handel(async () => {
    const i = { id: r.id, actie, versie: r.versie };
    if (api) await verzoek('/beoordeling', i);
    else proefSchrijf(gebruiker, i, true);
    await herlaad();
    toonMelding('Beslissing opgeslagen.');
  });
}
formulier.addEventListener('submit', (e) => {
  e.preventDefault();
  handel(async () => {
    const f = new FormData(formulier),
      inhoud = Object.fromEntries(f);
    if (!['activiteit', 'aanspraak'].includes(soort)) Object.assign(inhoud, editor.lees());
    if (!('logo' in inhoud) && bewerkt?.voorstel?.logo) inhoud.logo = bewerkt.voorstel.logo;
    const i = {
      id: bewerkt?.id,
      aanvraag,
      versie: bewerkt?.versie,
      soort: soort === 'profiel' ? f.get('soort') : soort,
      organisatie: f.get('organisatie') || null,
      inhoud,
    };
    if (api) await verzoek('/bijdragen', i);
    else proefSchrijf(gebruiker, i);
    formulier.hidden = true;
    await herlaad();
    toonMelding('Opgeslagen. In het overzicht zie je de publicatiestatus.');
  });
});
function uitloggen() {
  editor.sluit();
  gebruiker = null;
  token = null;
  rijen = [];
  gids = [];
  bewerkt = null;
  formulier.reset();
  formulier.hidden = true;
  el('bijdragen').replaceChildren();
  el('account').textContent = '';
  el('werkruimte').hidden = true;
  el('aanmelden').hidden = false;
  toonMelding('');
}
function login(actie) {
  const nonce = crypto.randomUUID();
  const target = new URL(api + '/aanmelden');
  target.searchParams.set('oorsprong', location.origin);
  target.searchParams.set('nonce', nonce);
  if (actie) target.searchParams.set('actie', actie);
  const popup = window.open(target.href, '3012wd-inloggen', 'popup,width=540,height=690');
  if (!popup) {
    toonMelding('Sta het aanmeldvenster toe en kies opnieuw Inloggen.');
    return;
  }
  function klaar(e) {
    if (
      e.origin !== target.origin ||
      e.source !== popup ||
      e.data?.type !== '3012wd-login' ||
      e.data.nonce !== nonce
    )
      return;
    opruimen();
    token = e.data.token;
    handel(async () => {
      await herlaad();
      openStart();
    });
  }
  function opruimen() {
    clearInterval(timer);
    window.removeEventListener('message', klaar);
  }
  const timer = setInterval(() => {
    if (popup.closed) opruimen();
  }, 1500);
  window.addEventListener('message', klaar);
}
el('cloud-start').hidden = !api;
el('lokale-start').hidden = Boolean(api);
el('lokale-links').hidden = Boolean(api);
el('afmelden').textContent = api ? 'Uitloggen' : 'Wissel van proefrol';
if (!api) {
  for (const u of proefaccounts)
    el('proefaccounts').append(
      knop(u.naam, () =>
        handel(async () => {
          gebruiker = u;
          toonMelding('');
          await herlaad();
          openStart();
        }),
      ),
    );
} else {
  el('login').addEventListener('click', () => login(startactie));
  el('registreer').addEventListener('click', () => login('registreren'));
}
el('afmelden').addEventListener('click', uitloggen);
el('nieuwe-activiteit').addEventListener('click', () => invoer('activiteit'));
el('nieuw-profiel').addEventListener('click', () => invoer('profiel'));
el('claim').addEventListener('click', () => invoer('aanspraak'));
el('annuleer').addEventListener('click', () => (formulier.hidden = true));
