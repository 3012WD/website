/** Afzonderlijke webapp voor nieuwsbriefkeuzes. Zonder expliciete publieke modus zijn alleen testadressen toegelaten. */
const kolommen = ['E-mailadres','Status','Aangevraagd','Bevestigd','Afgemeld','Bevestigingshash','Vervalt','Afmeldcode','Herkomst'];

function instellingen_() { return PropertiesService.getScriptProperties(); }
function formulierUrl_() { return ScriptApp.getService().getUrl(); }
function code_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function hash_(tekst) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tekst, Utilities.Charset.UTF_8));
}
function ontsnap_(tekst) {
  return String(tekst).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function pagina_(titel, inhoud) {
  const html = '<!doctype html><html lang="nl"><head><meta charset="utf-8"><base target="_top"><style>body{font:18px/1.55 system-ui;max-width:40rem;margin:3rem auto;padding:1rem;color:#293b2d}button,input{font:inherit;margin:.4rem 0;padding:.5rem}label{display:block}</style></head>' +
    '<body><main><h1>' + titel + '</h1>' + inhoud + '</main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(titel).addMetaTag('viewport','width=device-width, initial-scale=1');
}
function doGet(e) {
  const { actie = '', code = '' } = e?.parameter || {};
  const post = '<form method="post" action="' + ontsnap_(formulierUrl_()) + '">';
  if (actie === 'uitschrijflink') {
    return pagina_('Uitschrijven',post + '<input type="hidden" name="actie" value="uitschrijflink"><label>Je e-mailadres <input name="adres" type="email" required maxlength="254" autocomplete="email"></label><button>Persoonlijke afmeldlink aanvragen</button></form>');
  }
  if (actie === 'bevestigen' || actie === 'afmelden') {
    if (!/^[a-f0-9]{64}$/.test(code)) return pagina_('Nieuwsbrief','<p>Deze link is ongeldig.</p>');
    const knop = actie === 'bevestigen' ? 'Inschrijving bevestigen' : 'Uitschrijven';
    return pagina_('Nieuwsbrief',post + '<input type="hidden" name="actie" value="' + actie + '"><input type="hidden" name="code" value="' +
      code + '"><button>' + knop + '</button></form>');
  }
  return pagina_('Nieuwsbrief van 3012WD', post + '<input type="hidden" name="actie" value="aanvragen"><label>Je e-mailadres <input name="adres" type="email" required maxlength="254" autocomplete="email"></label>' +
    '<label><input type="checkbox" name="toestemming" value="ja" required> Ik wil de nieuwsbrief van 3012WD ontvangen.</label><button>Bevestigingsmail aanvragen</button></form>');
}
function register_() {
  const book = SpreadsheetApp.openById(instellingen_().getProperty('PROEFREGISTER'));
  let blad = book.getSheetByName('Inschrijvingen');
  if (!blad) { blad = book.insertSheet('Inschrijvingen'); blad.appendRow(kolommen); }
  if (blad.getRange(1,1,1,kolommen.length).getValues()[0].join('|') !== kolommen.join('|')) throw new Error('Onverwachte registerindeling.');
  return blad;
}
function adresToegelaten_(adres) {
  if (adres.length > 254 || !/^[a-z0-9][a-z0-9._+%-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(adres)) return false;
  const opties = instellingen_();
  if (opties.getProperty('MODUS') === 'publiek') return true;
  return (opties.getProperty('TESTADRESSEN') || '').split(',').some(s => s.trim().toLowerCase() === adres);
}
function verwerkAanvraag_(adres, blad, rijen, nu) {
  if (!adresToegelaten_(adres)) return;
  const positie = rijen.findIndex(rij => rij[0] === adres);
  const oud = rijen[positie];
  if (oud && (oud[1] === 'actief' || (nu - new Date(oud[2]).getTime() < 3600000))) return;
  if (!MailApp.getRemainingDailyQuota()) return;
  const code = code_();
  const regel = [adres,'in afwachting',new Date(nu),'',oud?.[4] || '', hash_(code),new Date(nu + 48 * 3600000), '', 'Website · expliciete aanmelding'];
  if (positie < 0) blad.appendRow(regel);
  else blad.getRange(positie + 2,1,1,kolommen.length).setValues([regel]);
  SpreadsheetApp.flush();
  MailApp.sendEmail({to:adres,subject:'[3012WD] Bevestig je inschrijving', name:'3012WD',body:'Bevestig je inschrijving binnen 48 uur via ' + formulierUrl_() + '?actie=bevestigen&code=' + code});
}
function stuurAfmeldlink_(adres, rijen, nu) {
  const rij = rijen.find(r => r[0] === adres && r[1] === 'actief' && r[7]);
  if (!rij || !MailApp.getRemainingDailyQuota()) return;
  if (!adresToegelaten_(adres)) return;
  const sleutel = 'afmeldvraag_' + hash_(adres);
  if (nu - Number(instellingen_().getProperty(sleutel) || 0) < 3600000) return;
  instellingen_().setProperty(sleutel,String(nu));
  MailApp.sendEmail({to:adres,subject:'[3012WD] Persoonlijke afmeldlink', name:'3012WD',body:'Via deze link kun je je uitschrijven: ' + formulierUrl_() + '?actie=afmelden&code=' + rij[7]});
}
function verwerkKeuze_(actie, code, blad, rijen, nu) {
  if (!/^[a-f0-9]{64}$/.test(code)) return false;
  const bevestigen = actie === 'bevestigen';
  const positie = rijen.findIndex(rij => bevestigen ? rij[1] === 'in afwachting' && rij[5] === hash_(code) &&
    Number(new Date(rij[6])) > nu : rij[1] === 'actief' && rij[7] === code);
  if (positie < 0) return false;
  const rij = rijen[positie];
  rij[1] = bevestigen ? 'actief' : 'afgemeld';
  rij[bevestigen ? 3 : 4] = new Date(nu);
  rij[5] = ''; rij[6] = ''; rij[7] = bevestigen ? code_() : '';
  blad.getRange(positie + 2,1,1,kolommen.length).setValues([rij]);
  SpreadsheetApp.flush();
  return true;
}
function doPost(e) {
  const p = e?.parameter || {};
  const slot = LockService.getScriptLock();
  if (!slot.tryLock(2000)) return pagina_('Even geduld','<p>Probeer het over een ogenblik opnieuw.</p>');
  try {
    const blad = register_();
    const rijen = blad.getDataRange().getValues().slice(1);
    if (p.actie === 'uitschrijflink') {
      stuurAfmeldlink_(String(p.adres || '').trim().toLowerCase(),rijen,Date.now());
      return pagina_('Uitschrijven','<p>Als dit adres een actieve inschrijving heeft, ontvang je een persoonlijke afmeldlink.</p>');
    }
    if (p.actie === 'aanvragen' && p.toestemming === 'ja') {
      verwerkAanvraag_(String(p.adres || '').trim().toLowerCase(),blad,rijen,Date.now());
      return pagina_('Nieuwsbrief','<p>Als je inschrijving nog moet worden bevestigd, ontvang je hiervoor een e-mail. Controleer ook je map met ongewenste berichten.</p>');
    }
    if ((p.actie === 'bevestigen' || p.actie === 'afmelden') && verwerkKeuze_(p.actie,String(p.code || ''),blad,rijen,Date.now())) {
      return pagina_('Nieuwsbrief',p.actie === 'bevestigen' ? '<p>Je inschrijving is bevestigd.</p>' : '<p>Je bent uitgeschreven.</p>');
    }
    return pagina_('Nieuwsbrief','<p>Deze link is verlopen of al verwerkt.</p>');
  } finally { slot.releaseLock(); }
}
