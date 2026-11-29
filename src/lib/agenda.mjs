const brussel = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' });
const maandnaam = new Intl.DateTimeFormat('nl-BE', { timeZone: 'UTC', month: 'long', year: 'numeric' });
export function vandaag(tijdstip = new Date()) {
  return brussel.format(tijdstip);
}

export function maandTitel(maand) {
  return maandnaam.format(new Date(maand + '-15T12:00:00Z'));
}

export function verschuifMaand(maand, aantal) {
  const datum = new Date(maand + '-01T12:00:00Z');
  datum.setUTCMonth(datum.getUTCMonth() + aantal);
  return datum.toISOString().slice(0, 7);
}

export function kalenderdagen(maand) {
  const eerste = new Date(maand + '-01T12:00:00Z');
  const voorloop = (eerste.getUTCDay() + 6) % 7;
  const volgende = new Date(verschuifMaand(maand, 1) + '-01T12:00:00Z');
  const dagen = Math.round((volgende - eerste) / 86400000);
  const aantalCellen = 7 * Math.ceil((voorloop + dagen) / 7);
  return Array.from({ length: aantalCellen }, (_, i) => {
    const dag = i - voorloop + 1;
    return dag > 0 && dag <= dagen ? maand + '-' + String(dag).padStart(2, '0') : null;
  });
}

export function tijdvak(aanvang, einde) {
  if (!aanvang) return '';
  const kort = uur => uur.replace(/:00$/, '').replace(':', '.');
  return (einde ? kort(aanvang) + ' tot ' + kort(einde) : kort(aanvang)) + ' uur';
}

export function opDatum(activiteiten) {
  return [...activiteiten].sort((a, b) => a.datum.localeCompare(b.datum) ||
    a.aanvang.localeCompare(b.aanvang) || a.titel.localeCompare(b.titel, 'nl'));
}

export function gegroepeerd(activiteiten) {
  return Object.entries(Object.groupBy(opDatum(activiteiten), item => item.datum.slice(0, 7)));
}

const klok = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function utcTijd(datum, tijd) {
  const gewenst = datum + ' ' + tijd;
  const alsUtc = Date.parse(datum + 'T' + tijd + ':00Z');
  for (const offset of [2, 1]) {
    const moment = new Date(alsUtc - offset * 3600000);
    const delen = Object.fromEntries(klok.formatToParts(moment).map(deel => [deel.type, deel.value]));
    if (delen.year + '-' + delen.month + '-' + delen.day + ' ' + delen.hour + ':' + delen.minute === gewenst) return moment;
  }
  throw new Error('Dit uur bestaat niet in de tijdzone Europa/Brussel.');
}
const stempel = datum => datum.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const ontsnap = tekst => tekst.replaceAll('\\', '\\\\').replace(/\r\n?|\n/g, '\\n').replaceAll(';', '\\;').replaceAll(',', '\\,');
function vouw(regel) {
  const utf8 = new TextEncoder();
  const delen = [];
  let deel = '';
  let lengte = 0;
  for (const teken of regel) {
    const bytes = utf8.encode(teken).length;
    if (lengte + bytes > 75) {
      delen.push(deel);
      deel = ' ';
      lengte = 1;
    }
    deel += teken;
    lengte += bytes;
  }
  delen.push(deel);
  return delen.join('\r\n');
}
export function ics(activiteit, nu = new Date()) {
  const { id, titel, intro, locatie, datum, aanvang, einde, status } = activiteit;
  const start = aanvang ? 'DTSTART:' + stempel(utcTijd(datum, aanvang)) : 'DTSTART;VALUE=DATE:' + datum.replaceAll('-', '');
  const regels = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//3012WD//Dorpsagenda//NL', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', 'UID:' + ontsnap(id) + '@3012wd.be', 'DTSTAMP:' + stempel(nu), start];
  if (einde) regels.push('DTEND:' + stempel(utcTijd(datum, einde)));
  const beschrijving = [intro, ...(activiteit.programma || []), activiteit.toegang].filter(Boolean).join('\n');
  regels.push('SUMMARY:' + ontsnap(titel), 'DESCRIPTION:' + ontsnap(beschrijving), 'LOCATION:' + ontsnap(locatie),
    'STATUS:' + (status === 'afgelast' ? 'CANCELLED' : 'CONFIRMED'), 'END:VEVENT', 'END:VCALENDAR');
  return regels.map(vouw).join('\r\n') + '\r\n';
}
