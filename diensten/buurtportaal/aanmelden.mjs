// Deze pagina wordt uitsluitend vanaf de Worker-oorsprong met HTTPS aangeboden.
export function aanmeldPagina(instellingen) {
  const data = JSON.stringify(instellingen).replaceAll('<', '\\u003c');
  return `<!doctype html><html lang="nl-BE"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Buurtaccount · 3012WD</title>
<style>body{font:1.08rem/1.5 system-ui;background:#faf5e9;color:#243d35;margin:0}main{max-width:25rem;margin:8vh auto;padding:2rem}label{display:block;margin:1rem 0}input{width:100%;box-sizing:border-box;font:inherit;padding:.7rem}button{cursor:pointer;padding:.65rem 1rem;margin:.3rem .3rem .3rem 0}h1{line-height:1.1}button:focus-visible,input:focus-visible{outline:3px solid #974328}</style>
<main><p>3012WD · Buurtportaal</p><h1>Buurtaccount</h1><form><label>E-mailadres<input name="email" type="email" required autocomplete="email"></label><label>Wachtwoord<input name="password" type="password" required minlength="6" autocomplete="current-password"></label><button name="login">Inloggen</button><button type="button" id="registreer" hidden>Account maken</button><button type="button" id="herstel">Wachtwoord vergeten</button></form><p role="status" id="melding"></p></main>
<script type="application/json" id="instellingen">${data}</script><script type="module" src="./aanmelden.js"></script></html>`;
}
// De browser laadt dit zelfstandige script. Een gebundelde Worker kan eigen
// functies van lokale hulpfuncties voorzien die in een browser niet bestaan.
export const aanmeldScript = String.raw`
  const config = JSON.parse(document.getElementById('instellingen').textContent);
  const form = document.querySelector('form');
  const melding = document.getElementById('melding');
  const registratie = document.getElementById('registreer');
  registratie.hidden = !config.registratie;
  if (config.registratie && config.voorkeur === 'registreren') {
    form.elements.password.autocomplete = 'new-password';
    registratie.focus();
  }
  async function firebase(act, body) {
    const r = await fetch(
      'https://identitytoolkit.googleapis.com/v1/accounts:' +
        act +
        '?key=' +
        encodeURIComponent(config.sleutel),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'nl' },
        body: JSON.stringify(body),
      },
    );
    if (!r.ok)
      throw new Error('De actie is niet gelukt. Controleer je gegevens of probeer het later opnieuw.');
    return r.json();
  }
  async function actie(soort) {
    if (!form.elements.email.reportValidity() || (soort !== 'herstel' && !form.reportValidity())) return;
    const email = form.elements.email.value.trim(),
      password = form.elements.password.value;
    const knoppen = Array.from(form.querySelectorAll('button'));
    knoppen.forEach((k) => (k.disabled = true));
    try {
      if (soort === 'herstel') {
        try {
          await firebase('sendOobCode', { requestType: 'PASSWORD_RESET', email });
        } catch {}
        melding.textContent =
          'Als dit adres een buurtaccount heeft, vind je de herstelstappen in je mailbox.';
        return;
      }
      const auth = await firebase(soort === 'nieuw' ? 'signUp' : 'signInWithPassword', {
        email,
        password,
        returnSecureToken: true,
      });
      form.elements.password.value = '';
      const lookup = await firebase('lookup', { idToken: auth.idToken });
      if (!lookup.users?.[0]?.emailVerified) {
        await firebase('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: auth.idToken });
        melding.textContent = 'Bevestig je adres via de e-mail en log daarna opnieuw in.';
        return;
      }
      if (!window.opener) throw new Error('Open Inloggen opnieuw vanuit het buurtportaal.');
      window.opener.postMessage(
        { type: '3012wd-login', token: auth.idToken, nonce: config.nonce },
        config.oorsprong,
      );
      melding.textContent = 'Je bent ingelogd. Je kunt dit venster sluiten.';
      window.close();
    } catch (e) {
      melding.textContent = e.message;
    } finally {
      knoppen.forEach((k) => (k.disabled = false));
    }
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    actie('login');
  });
  registratie.addEventListener('click', () => actie('nieuw'));
  document.getElementById('herstel').addEventListener('click', () => actie('herstel'));
`;
