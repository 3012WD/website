import {
  eis,
  nieuweBijdrage,
  wijzigBijdrage,
  beoordeel,
  isOrganisatie,
  isId,
  publiekVan,
} from './model.mjs';

import { controleerFotos } from './fotos.mjs';
const velden = 'id, soort, eigenaar, email, organisatie, voorstel, publiek, fase, versie';
function leesRij(rij) {
  return (
    rij && {
      ...rij,
      voorstel: JSON.parse(rij.voorstel),
      publiek: rij.publiek ? JSON.parse(rij.publiek) : null,
    }
  );
}
const json = (x) => (x === null ? null : JSON.stringify(x));
export class Opslag {
  constructor(db) {
    this.db = db;
  }
  async vind(id) {
    if (!isId(id)) return null;
    return leesRij(
      await this.db
        .prepare('SELECT ' + velden + ' FROM bijdragen WHERE id=?')
        .bind(id)
        .first(),
    );
  }
  async publiek() {
    const { results } = await this.db
      .prepare(
        "SELECT id,soort,organisatie,publiek FROM bijdragen WHERE publiek IS NOT NULL AND (soort<>'activiteit' OR organisatie IS NULL OR organisatie IN (SELECT id FROM bijdragen WHERE publiek IS NOT NULL)) ORDER BY id",
      )
      .all();
    return results.map((rij) => publiekVan({ ...rij, publiek: JSON.parse(rij.publiek) }));
  }
  async overzicht(gebruiker) {
    const voorwaarde = gebruiker.redacteur
      ? '1'
      : "((organisatie IS NULL OR soort = 'aanspraak') AND eigenaar=?) OR (soort='activiteit' AND organisatie IN (SELECT id FROM bijdragen WHERE eigenaar=? AND publiek IS NOT NULL))";
    const vraag = this.db.prepare(
      'SELECT ' + velden + ' FROM bijdragen WHERE ' + voorwaarde + ' ORDER BY rowid DESC',
    );
    const { results } = await (
      gebruiker.redacteur ? vraag : vraag.bind(gebruiker.uid, gebruiker.uid)
    ).all();
    return results.map(leesRij).map((rij) =>
      gebruiker.redacteur
        ? rij
        : {
            ...rij,
            eigenaar: rij.eigenaar === gebruiker.uid ? gebruiker.uid : null,
            email: null,
          },
    );
  }
  async opslaan(gebruiker, invoer) {
    const nieuw = !invoer.id;
    const oud = nieuw ? null : await this.vind(invoer.id);
    const orgId = nieuw ? invoer.organisatie : oud?.organisatie;
    const org = orgId ? await this.vind(orgId) : null;
    const aanvraag = invoer.aanvraag ?? crypto.randomUUID();
    const rij = nieuw
      ? nieuweBijdrage(gebruiker, invoer, org, aanvraag)
      : wijzigBijdrage(oud, gebruiker, invoer, org);
    await controleerFotos(this.db, rij);
    // De controle op de organisatieversie gebeurt samen met de schrijfopdracht.
    // Een gelijktijdige overdracht of intrekking verwerpt de verouderde opdracht.
    const guard = org ? ' AND EXISTS (SELECT 1 FROM bijdragen WHERE id=? AND versie=?)' : '';
    const wacht = org ? [org.id, org.versie] : [];
    let result;
    if (nieuw) {
      try {
        result = await this.db
          .prepare('INSERT INTO bijdragen (' + velden + ') SELECT ?,?,?,?,?,?,?,?,? WHERE 1' + guard)
          .bind(
            rij.id,
            rij.soort,
            rij.eigenaar,
            rij.email,
            rij.organisatie,
            json(rij.voorstel),
            json(rij.publiek),
            rij.fase,
            1,
            ...wacht,
          )
          .run();
      } catch (fout) {
        if (String(fout).includes('UNIQUE')) {
          const eerder = await this.vind(aanvraag);
          if (
            eerder?.eigenaar === gebruiker.uid &&
            eerder.soort === rij.soort &&
            eerder.organisatie === rij.organisatie &&
            json(eerder.voorstel) === json(rij.voorstel)
          )
            return eerder;
          eis(false, 409, 'Deze aanvraag bestaat al. Open het overzicht.');
        }
        throw fout;
      }
    } else {
      result = await this.db
        .prepare(
          'UPDATE bijdragen SET voorstel=?, publiek=?, fase=?, versie=versie+1 WHERE id=? AND versie=?' +
            guard,
        )
        .bind(json(rij.voorstel), json(rij.publiek), rij.fase, rij.id, oud.versie, ...wacht)
        .run();
    }
    eis(
      result.meta.changes === 1,
      409,
      'De bijdrage of organisatie is intussen gewijzigd. Open de laatste versie.',
    );
    return rij;
  }
  async beslis(gebruiker, invoer) {
    eis(gebruiker.redacteur, 403, 'Alleen redacteurs kunnen deze beslissing nemen.');
    const oud = await this.vind(invoer.id);
    if (invoer.actie === 'verbergen') {
      eis(oud?.publiek && oud.versie === invoer.versie, 409, 'Kies een actuele gepubliceerde bijdrage.');
      const r = await this.db
        .prepare(
          "UPDATE bijdragen SET publiek=NULL,fase='afgewezen',versie=versie+1 WHERE id=? AND versie=?",
        )
        .bind(oud.id, oud.versie)
        .run();
      eis(r.meta.changes === 1, 409, 'Deze bijdrage is intussen gewijzigd.');
      return;
    }
    if (invoer.actie === 'intrekken') {
      eis(isOrganisatie(oud) && oud.eigenaar && oud.publiek, 400, 'Kies een erkende organisatie.');
      const resultaat = await this.db
        .prepare('UPDATE bijdragen SET eigenaar=NULL,email=NULL,versie=versie+1 WHERE id=? AND versie=?')
        .bind(oud.id, invoer.versie)
        .run();
      eis(resultaat.meta.changes === 1, 409, 'Dit profiel is intussen gewijzigd.');
      return;
    }
    const org = oud?.organisatie ? await this.vind(oud.organisatie) : null;
    const rij = beoordeel(oud, gebruiker, invoer, org);
    try {
      // De databasetrigger draagt bij een goedgekeurde aanspraak ook het profiel
      // over. Als de eerdere profielversie niet meer klopt, wordt alles teruggedraaid.
      const r = await this.db
        .prepare('UPDATE bijdragen SET publiek=?,fase=?,versie=versie+1 WHERE id=? AND versie=?')
        .bind(json(rij.publiek), rij.fase, rij.id, oud.versie)
        .run();
      // Cloudflare D1 telt ook de overdracht in de SQLite-trigger mee.
      eis(r.meta.changes > 0, 409, 'Deze aanvraag is al behandeld.');
    } catch (fout) {
      if (String(fout).includes('profiel intussen gewijzigd'))
        eis(false, 409, 'Het profiel is intussen gewijzigd.');
      throw fout;
    }
  }
}
