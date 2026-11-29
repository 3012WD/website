/** Afgeschermd Workspace-project voor de expliciet ingestelde testontvangers. */
function eigenschappen_() {
  return PropertiesService.getScriptProperties();
}
function leesAdressen_(waarde) {
  const adressen = (waarde || '').split(',').map(adres => adres.trim().toLowerCase()).filter(Boolean);
  if (adressen.some(adres => !/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(adres))) throw new Error('Controleer de ingestelde mailadressen.');
  return new Set(adressen);
}
function controleerVerzender_() {
  const auteur = Session.getActiveUser().getEmail().trim().toLowerCase();
  if (!auteur || !leesAdressen_(eigenschappen_().getProperty('PROEFVERZENDERS')).has(auteur)) throw new Error('Je account heeft geen toegang tot deze proef.');
  return auteur;
}
function controlegetal_(tekst) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tekst, Utilities.Charset.UTF_8));
}
function veilig_(tekst) {
  return tekst.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
function proefgegevens_() {
  const p = eigenschappen_();
  const editie = p.getProperty('PROEFEDITIE') || '';
  const archieven = [...leesAdressen_(p.getProperty('ARCHIEFADRES'))];
  const testadressen = [...leesAdressen_(p.getProperty('TESTADRESSEN'))];
  const formulier = p.getProperty('PROEFFORMULIER') || '';
  if (!/^[a-z0-9-]{1,40}$/.test(editie) || archieven.length !== 1 || !testadressen.length || testadressen.length > 3 ||
      testadressen.includes(archieven[0]) || !/^https:\/\/script\.google\.com\/(?:macros\/s|a\/macros\/[\w.-]+\/s)\/[\w-]+\/exec$/.test(formulier)) {
    throw new Error('Controleer editie, Google-formulier, één archiefadres en één tot drie afzonderlijke testadressen.');
  }
  const document = DocumentApp.openById(p.getProperty('PROEFDOCUMENT'));
  const titel = document.getName().trim();
  const tekst = document.getBody().getText().trim();
  if (!titel || !tekst) throw new Error('Geef de editie een titel en schrijf eerst de nieuwsbrief in Google Docs.');
  const paragrafen = tekst.split(/\n+/).map(alinea => '<p style="margin:0 0 14px">' + veilig_(alinea) + '</p>');
  const html = '<div style="max-width:620px;margin:auto;font:16px/1.5 Arial,sans-serif;color:#293a2f">' +
    '<p style="color:#803c2d">3012WD · Wilsele-Dorp</p><h1>' + veilig_(titel) + '</h1>' + paragrafen.join('') + '</div>';
  return { editie, titel, tekst, html, testadressen, archief: archieven[0], formulier, versie: controlegetal_(JSON.stringify([titel, tekst])) };
}
function personen_() {
  const blad = SpreadsheetApp.openById(eigenschappen_().getProperty('PROEFREGISTER')).getSheetByName('Inschrijvingen');
  if (!blad) throw new Error('De inschrijfproef moet eerst het register aanmaken.');
  return new Map(blad.getDataRange().getValues().slice(1).map(rij => [String(rij[0]).toLowerCase(), {status:rij[1], afmeldcode:rij[7]}]));
}
function doGet() {
  controleerVerzender_();
  return HtmlService.createHtmlOutputFromFile('Beheer').setTitle('Nieuwsbriefproef 3012WD');
}
function meetProefquotum() {
  controleerVerzender_();
  return MailApp.getRemainingDailyQuota();
}
function leesProefeditie() {
  controleerVerzender_();
  const d = proefgegevens_();
  const personen = personen_();
  return { editie:d.editie, titel:d.titel, tekst:d.tekst, versie:d.versie, aantal:d.testadressen.filter(adres => personen.get(adres)?.status === 'actief').length,
    quotum:MailApp.getRemainingDailyQuota() };
}
function verstuurVoorbeeld() {
  const ontvanger = controleerVerzender_();
  const d = proefgegevens_();
  MailApp.sendEmail({to:ontvanger, subject:'[VOORBEELD 3012WD] ' + d.titel, name:'3012WD', replyTo:d.archief, body:d.tekst, htmlBody:d.html});
  eigenschappen_().setProperty('proef_' + d.editie + '_' + controlegetal_(ontvanger), d.versie);
  return 'De proefmail is verstuurd. Controleer de inhoud en start daarna de verzending naar de testadressen.';
}
function verstuurProefeditie() {
  const auteur = controleerVerzender_();
  const slot = LockService.getScriptLock();
  if (!slot.tryLock(2000)) throw new Error('Er loopt al een proefverzending.');
  try {
    const p = eigenschappen_();
    const d = proefgegevens_();
    if (p.getProperty('proef_' + d.editie + '_' + controlegetal_(auteur)) !== d.versie) throw new Error('Verstuur eerst een voorbeeld van de huidige versie naar jezelf.');
    const campagne = 'campagne_' + d.editie;
    if (p.getProperty(campagne) && p.getProperty(campagne) !== d.versie) throw new Error('Deze editie is al gestart met een andere tekst. Herstel de tekst of gebruik een nieuw editienummer.');
    p.setProperty(campagne, d.versie);
    const resultaat = { ingediend:0, overgeslagen:0, teOnderzoeken:0, wachtOpQuotum:0 };
    let quotum = MailApp.getRemainingDailyQuota();
    for (const adres of [...d.testadressen, d.archief]) {
      const sleutel = 'status_' + controlegetal_(d.editie + '\n' + adres);
      const stand = p.getProperty(sleutel);
      if (stand) {
        if (stand === 'te-onderzoeken') resultaat.teOnderzoeken++;
        else resultaat.overgeslagen++;
        continue;
      }
      const archiefkopie = adres === d.archief;
      let afmeldlink = '';
      if (!archiefkopie) {
        const persoon = personen_().get(adres);
        if (persoon?.status !== 'actief' || !persoon.afmeldcode) { resultaat.overgeslagen++; continue; }
        afmeldlink = d.formulier + '?actie=afmelden&code=' + encodeURIComponent(persoon.afmeldcode);
      }
      if (quotum < 1) { resultaat.wachtOpQuotum++; continue; }
      p.setProperty(sleutel, 'te-onderzoeken');
      quotum--;
      try {
        MailApp.sendEmail({to:adres,name:'3012WD',replyTo:d.archief,subject:'[PROEF 3012WD] ' + d.titel,
          body:d.tekst + (afmeldlink ? '\n\nUitschrijven: ' + afmeldlink : ''),
          htmlBody:d.html + (afmeldlink ? '<p><a href="' + veilig_(afmeldlink) + '">Uitschrijven</a></p>' : '')});
        p.setProperty(sleutel,'ingediend');
        resultaat.ingediend++;
      } catch (_) { resultaat.teOnderzoeken++; }
    }
    return resultaat;
  } finally { slot.releaseLock(); }
}
