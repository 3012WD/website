import { inhoud } from './inhoud';
import { pad } from './paden';
import { opDatum } from './agenda.mjs';

export const redactieAgenda = opDatum(inhoud.activiteiten.filter(item => !item.oefening)).map(item => ({
  id: item.id, titel: item.titel, intro: item.intro, locatie: item.locatie, datum: item.datum,
  beeld: item.beeld ? { url: pad(item.beeld.bestand), alt: item.beeld.alt } : undefined,
  aanvang: item.aanvang, einde: item.einde, status: item.status, toegang: item.toegang, programma: item.programma, url: pad('agenda/' + item.id + '/'),
}));
