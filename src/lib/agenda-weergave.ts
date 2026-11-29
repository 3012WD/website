import { kalenderdagen, gegroepeerd, maandTitel, opDatum, verschuifMaand, vandaag, tijdvak } from './agenda.mjs';
import { datumtekst, pad } from './paden';
import { leesPubliekeActiviteiten } from './portaal-publiek.mjs';
import '../css/agenda.css';

type Vermelding = { datum: string; aanvang: string; einde?: string; beeld?: { url: string; alt: string }; titel: string; intro: string; locatie: string; status: string; url: string };
const el = (tag: string, tekst = '') => {
  const element = document.createElement(tag);
  element.textContent = tekst;
  return element;
};
function link(item: Vermelding) {
  const a = document.createElement('a');
  a.href = item.url;
  a.textContent = item.titel;
  return a;
}
function tijd(item: Vermelding) {
  const t = document.createElement('time');
  t.dateTime = item.datum;
  t.textContent = [datumtekst(item.datum), tijdvak(item.aanvang, item.einde)].filter(Boolean).join(' · ');
  return t;
}
function status(item: Vermelding) {
  return item.status === 'gepland' ? '' : ' · ' + item.status;
}
function daglijst(items: Vermelding[], compact = false) {
  const lijst = el('ul');
  for (const item of items) {
    const regel = el('li');
    if (compact) regel.append(tijd(item), ' ', link(item), status(item));
    else {
      const titel = el('h3');
      titel.append(link(item));
      regel.append(tijd(item), titel, el('p', item.locatie + status(item)));
    }
    lijst.append(regel);
  }
  return lijst;
}
function kaartengroep(items: Vermelding[]) {
  return items.map(item => {
    const artikel = el('article');
    const titel = el('h3');
    titel.append(link(item));
    const tekst = el('div');
    tekst.className = 'agenda-kaarttekst';
    tekst.append(tijd(item), titel, el('p', item.intro), el('p', item.locatie + status(item)));
    const beeld = document.createElement('img');
    beeld.src = item.beeld?.url || pad('illustraties/vlak.webp');
    beeld.alt = item.beeld?.alt || '';
    beeld.width = 480;
    beeld.height = 300;
    beeld.loading = 'lazy';
    artikel.append(tekst, beeld);
    return artikel;
  });
}

function agendapagina(root: HTMLElement, items: Vermelding[]) {
  const vind = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const datumlijst = vind('[data-lijstpaneel]');
  const kalender = vind('[data-maandpaneel]');
  const lijstknop = vind<HTMLButtonElement>('[data-lijst]');
  const kalenderknop = vind<HTMLButtonElement>('[data-kalender]');
  const vandaagBrussel = vandaag();
  let maand = vandaagBrussel.slice(0,7);

  function tekenMaand() {
    const dagen = kalenderdagen(maand);
    const rijen = [];
    for (let i = 0; i < dagen.length; i += 7) {
      const rij = el('tr');
      for (const dag of dagen.slice(i, i + 7)) {
        const cel = el('td');
        if (dag) {
          if (dag === vandaagBrussel) cel.setAttribute('aria-current', 'date');
          const nr = el('span', String(Number(dag.slice(-2))));
          nr.setAttribute('aria-label', datumtekst(dag));
          cel.append(nr);
          for (const item of items.filter(item => item.datum === dag)) {
            const afspraak = link(item);
            afspraak.textContent = (item.aanvang ? item.aanvang + ' ' : '') + item.titel + status(item);
            cel.append(afspraak);
          }
        }
        rij.append(cel);
      }
      rijen.push(rij);
    }
    vind('tbody').replaceChildren(...rijen);
    vind('[data-maandtitel]').textContent = maandTitel(maand);
    vind('[data-maandleeg]').hidden = items.some(item => item.datum.startsWith(maand));
  }
  function toonKalender(aan: boolean) {
    kalender.hidden = !aan;
    datumlijst.hidden = aan;
    kalenderknop.setAttribute('aria-pressed', String(aan));
    lijstknop.setAttribute('aria-pressed', String(!aan));
    if (aan) tekenMaand();
  }
  function tekenLijst() {
    const groepen = gegroepeerd(items.filter(item => item.datum >= vandaagBrussel));
    datumlijst.replaceChildren(...groepen.map(([maand, dagen]) => {
      const sectie = el('section');
      sectie.append(el('h2', maandTitel(maand)), daglijst(dagen));
      return sectie;
    }));
    if (!groepen.length) datumlijst.append(el('p', 'Geen actuele agendapunten'));
    if (!kalender.hidden) tekenMaand();
  }
  tekenLijst();
  vind('[data-vorige]').addEventListener('click', () => { maand = verschuifMaand(maand, -1); tekenMaand(); });
  vind('[data-volgende]').addEventListener('click', () => { maand = verschuifMaand(maand, 1); tekenMaand(); });
  kalenderknop.addEventListener('click', () => toonKalender(true));
  lijstknop.addEventListener('click', () => toonKalender(false));
  vind('.agenda-keuzes').hidden = false;
  return (bijgewerkt: Vermelding[]) => { items = bijgewerkt; tekenLijst(); };
}

const elementen = document.querySelectorAll<HTMLElement>('[data-agenda]');
if (elementen.length) {
  const publiekeBijdragen = leesPubliekeActiviteiten();
  for (const root of elementen) {
    const redactie = JSON.parse(root.dataset.agenda!);
    const maximum = Number(root.dataset.maximum || 3);
    const paginaververser = root.hasAttribute('data-volledige-agenda') ? agendapagina(root, redactie) : null;
    const toon = (items: Vermelding[]) => {
      if (paginaververser) { paginaververser(items); return; }
      const komende = items.filter(item => item.datum >= vandaag()).slice(0,maximum);
      if (root.hasAttribute('data-korte-agenda')) {
        root.replaceChildren(komende.length ? daglijst(komende, true) : el('p', 'Geen actuele agendapunten'));
      } else {
        root.hidden = !komende.length;
        root.querySelector('.agenda-kaartengroep')!.replaceChildren(...kaartengroep(komende));
      }
    };
    toon(redactie);
    publiekeBijdragen.then(bijdragen => toon(opDatum([...redactie, ...bijdragen]))).catch(() => {
      const melding = root.querySelector('[data-agendastatus]');
      if (melding) melding.textContent = 'De buurtbijdragen konden niet geladen worden. Probeer het later opnieuw.';
    });
  }
}
