function register_() {
  const book = SpreadsheetApp.openById(instellingen_().getProperty('PROEFREGISTER'));
  let blad = book.getSheetByName('Inschrijvingen');
  if (!blad) { blad = book.insertSheet('Inschrijvingen'); blad.appendRow(kolommen); }
  if (blad.getRange(1,1,1,kolommen.length).getValues()[0].join('|') !== kolommen.join('|')) throw new Error('Onverwachte registerindeling.');
  return {
    lees() { return blad.getDataRange().getValues().slice(1); },
    bewaar(positie, rij) {
      if (positie < 0) blad.appendRow(rij);
      else blad.getRange(positie + 2,1,1,kolommen.length).setValues([rij]);
      SpreadsheetApp.flush();
    }
  };
}

function isPubliek_() { return instellingen_().getProperty('MODUS') === 'publiek'; }
