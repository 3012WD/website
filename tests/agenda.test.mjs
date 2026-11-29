import test from 'node:test';
import assert from 'node:assert/strict';
import { kalenderdagen, opDatum, ics, gegroepeerd, vandaag, verschuifMaand } from '../src/lib/agenda.mjs';
import { schema } from '../src/lib/model.mjs';

test('Kalender start maandag en werkt over jaargrenzen en schrikkeldagen', () => {
  assert.equal(verschuifMaand('2027-01', -1), '2026-12');
  assert.deepEqual(kalenderdagen('2024-02').slice(0,4), [null,null,null,'2024-02-01']);
  assert.ok(kalenderdagen('2024-02').includes('2024-02-29'));
  assert.equal(vandaag(new Date('2026-11-30T23:15:00Z')), '2026-12-01');
  const items = [{datum:'2026-12-01',aanvang:'11:00',titel:'B'}, {datum:'2026-12-01',aanvang:'10:00',titel:'A'}];
  assert.deepEqual(opDatum(items).map(i => i.titel), ['A','B']);
  assert.deepEqual(gegroepeerd(items).map(([maand]) => maand), ['2026-12']);
});

test('Agenda-export gebruikt de Belgische tijd, status, tijdseinde en veilige tekstregels', () => {
  const item = {id:'feest', titel:'Fête, plein;test', intro:'é'.repeat(55) + '\nregel', locatie:'Plein',
    datum:'2027-06-01', aanvang:'12:00', einde:'13:00', status:'afgelast'};
  const resultaat = ics(item, new Date('2026-11-28T14:00Z'));
  assert.match(resultaat, /BEGIN:VCALENDAR\r\n/);
  assert.match(resultaat, /DTSTART:20270601T100000Z/);
  assert.match(resultaat, /DTEND:20270601T110000Z/);
  assert.match(resultaat, /STATUS:CANCELLED/);
  assert.ok(resultaat.includes('Fête\\, plein\\;test'));
  assert.ok(resultaat.split('\r\n').every(regel => Buffer.byteLength(regel,'utf8') <= 75));
  assert.match(ics({...item,datum:'2027-02-01'}), /DTSTART:20270201T110000Z/);
  assert.throws(() => ics({...item,datum:'2027-03-28',aanvang:'02:30'}), /bestaat niet/);
  assert.match(ics({...item,aanvang:'',einde:''}),/DTSTART;VALUE=DATE:20270601/);
  assert.equal(schema.activiteit.safeParse({...item, einde:'10:39', werkgroep:'wd-milieu'}).success, false);
});
