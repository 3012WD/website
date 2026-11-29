/** Ontwikkelregister. De koppeling gebruikt uitsluitend bestanden die deze app zelf heeft aangemaakt. */
function initialiseerOntwikkeling() {
  const slot = LockService.getScriptLock();
  slot.waitLock(15000);
  try {
    const opties = instellingen_();
    if (!opties.getProperty('ONTWIKKELREGISTER')) {
      const boek = Sheets.Spreadsheets.create({
        properties: {title: '3012WD · Nieuwsbriefregister ontwikkeling', timeZone: 'Europe/Brussels'},
        sheets: [{properties: {title: 'Inschrijvingen', gridProperties: {frozenRowCount: 1}}}]
      });
      opties.setProperty('ONTWIKKELREGISTER', boek.spreadsheetId);
    }
    const id = opties.getProperty('ONTWIKKELREGISTER');
    const kop = Sheets.Spreadsheets.Values.get(id, 'Inschrijvingen!A1:I1').values;
    if (!kop?.length) Sheets.Spreadsheets.Values.update({values: [kolommen]}, id, 'Inschrijvingen!A1:I1', {valueInputOption:'RAW'});
    else if (kop[0].join('|') !== kolommen.join('|')) throw Error('Onbekende kolommen in het ontwikkelregister.');
    if (!opties.getProperty('DIENSTSLEUTEL')) opties.setProperty('DIENSTSLEUTEL', code_());
    opties.setProperty('TESTADRESSEN', '3012wd@gmail.com');
  } finally { slot.releaseLock(); }
}

function register_() {
  const id = instellingen_().getProperty('ONTWIKKELREGISTER');
  if (!id) throw Error('Initialiseer eerst het ontwikkelregister.');
  const schrijf = rij => rij.map(v => v instanceof Date ? v.toISOString() : v);
  return {
    lees() {
      const rijen = Sheets.Spreadsheets.Values.get(id, 'Inschrijvingen!A:I').values || [];
      if (rijen[0]?.join('|') !== kolommen.join('|')) throw Error('Onverwachte registerindeling.');
      return rijen.slice(1);
    },
    bewaar(positie, rij) {
      const waarden = {values: [schrijf(rij)]};
      if (positie < 0) Sheets.Spreadsheets.Values.append(waarden, id, 'Inschrijvingen!A:I', {valueInputOption:'RAW',insertDataOption:'INSERT_ROWS'});
      else Sheets.Spreadsheets.Values.update(waarden, id, 'Inschrijvingen!A'+(positie+2)+':I'+(positie+2), {valueInputOption:'RAW'});
    }
  };
}

function isPubliek_() { return false; }


function ontwikkelFormulierUrl_() {
  return 'https://3012wd-ontwikkeling.3012wd.workers.dev/_nieuwsbrief';
}
function ontwikkelTransport_(p) {
  const sleutel = instellingen_().getProperty('DIENSTSLEUTEL');
  const resultaat = sleutel && p.dienstsleutel === sleutel ? verwerkFormulier_(p).uitkomst : 'geweigerd';
  return ContentService.createTextOutput(JSON.stringify({uitkomst:resultaat})).setMimeType(ContentService.MimeType.JSON);
}