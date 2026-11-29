const posities = {
  midden: 'center',
  boven: 'center top',
  onder: 'center bottom',
  links: 'left center',
  rechts: 'right center',
}

const stijl = `
.wd-beeldkiezer {
  box-sizing:border-box; width:min(54rem,calc(100% - 1rem)); max-height:92dvh;
  padding:0; overflow:auto; border:1px solid var(--lijn,#d9dacb); border-radius:1rem;
  background:var(--papier,#fffcf4); color:var(--inkt,#233e32);
  font:1rem/1.45 Dorpstekst,system-ui,sans-serif;
}
.wd-beeldkiezer::backdrop { background:rgb(16 30 24 / 65%); }
.wd-beeldkiezer form { display:grid; gap:1rem; padding:clamp(1rem,3vw,1.75rem); margin:0; }
.wd-beeldkiezer h2 { margin:0; font-size:1.65rem; color:inherit; }
.wd-beeldkiezer fieldset { min-width:0; margin:0; padding:0; border:0; }
.wd-beeldkiezer legend { padding:0 0 .4rem; font-weight:700; }
.wd-beeldkiezer .beeld-zoek,.wd-beeldkiezer .beeld-veld { display:grid; align-content:start; gap:.25rem; font-weight:600; }
.wd-beeldkiezer input:not([type=radio]),.wd-beeldkiezer select,.wd-beeldkiezer textarea {
  box-sizing:border-box; width:100%; min-height:2.6rem; border:1px solid var(--sub,#516052); border-radius:.4rem;
  padding:.4rem .6rem; background:var(--papier,#fffcf4); color:inherit; font:inherit;
}
.wd-beeldkiezer .beeld-raster {
  display:grid; grid-template-columns:repeat(auto-fill,minmax(min(8rem,100%),1fr)); gap:.45rem;
  max-height:14rem; overflow:auto; padding:.4rem;
}
.wd-beeldkiezer .beeld-tegel { min-width:0; display:grid; align-content:start; gap:.2rem; cursor:pointer;
  padding:.3rem; border:2px solid var(--lijn,#d9dacb); border-radius:.45rem; position:relative; }
.wd-beeldkiezer .beeld-tegel:has(input:checked) { border-color:var(--water,#285341); background:var(--zacht,#e6eddc); }
.wd-beeldkiezer .beeld-tegel:focus-within { outline:2px solid var(--accent,#a83e25); outline-offset:1px; }
.wd-beeldkiezer .beeld-tegel input { position:absolute; top:.4rem; right:.4rem; margin:0; accent-color:var(--water,#285341); }
.wd-beeldkiezer .beeld-tegel img { width:100%; aspect-ratio:16/9; object-fit:cover; border-radius:.2rem; }
.wd-beeldkiezer .beeld-tegel span { font-size:.875rem; line-height:1.25; overflow-wrap:anywhere; }
.wd-beeldkiezer .beeld-keuze { display:grid; align-items:start; grid-template-columns:minmax(0,1fr) minmax(0,1.3fr); gap:1rem; }
.wd-beeldkiezer .beeld-voorbeeld { margin:0; }
.wd-beeldkiezer .beeld-voorbeeld img { display:block; width:100%; aspect-ratio:16/7; object-fit:cover; }
.wd-beeldkiezer .beeld-voorbeeld figcaption { overflow-wrap:anywhere; font-size:.9rem; margin-top:.3rem; }
.wd-beeldkiezer .beeld-velden { display:grid; gap:.6rem; }
.wd-beeldkiezer .beeld-acties { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:.55rem; }
.wd-beeldkiezer button { min-height:2.7rem; border:1px solid currentColor; padding:.4rem .85rem;
  border-radius:.45rem; background:var(--papier,#fffcf4); color:var(--water,#285341); font:inherit; font-weight:650; cursor:pointer; }
.wd-beeldkiezer button[type=submit] { color:var(--papier,#fffcf4); background:var(--water,#285341); }
.wd-beeldkiezer button:disabled { opacity:.5; cursor:default; }
.wd-beeldkiezer [hidden] { display:none; }
@media(max-width:36rem) { .wd-beeldkiezer .beeld-keuze {grid-template-columns:1fr;} }
`

function lokaalPad(waarde) {
  if (typeof waarde !== 'string') return ''
  const pad = waarde.trim()
  if (
    !pad ||
    /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(pad) ||
    /[\\?#\x00-\x1f]/.test(pad)
  )
    return ''
  const delen = pad.replace(/^\//, '').split('/')
  if (
    delen.some(
      (deel) =>
        !deel || deel === '.' || deel === '..' || /%[\da-f]{2}/i.test(deel),
    )
  )
    return ''
  return '/' + delen.join('/')
}

function bestandsnaam(pad) {
  return pad.split('/').at(-1)
}

/** Bestaand beeld en catalogus gebruiken sitepaden. basispad is optioneel voor een site in een submap. */
export async function kiesBeeld(huidig = {}, opties = {}) {
  huidig ??= {}
  const catalogus = new Map()
  const huidigPad = lokaalPad(huidig.bestand)
  for (const beeld of opties.beelden ?? []) {
    const bestand = lokaalPad(beeld?.bestand)
    if (bestand && !catalogus.has(bestand))
      catalogus.set(bestand, String(beeld.alt ?? ''))
  }
  if (huidigPad && !catalogus.has(huidigPad))
    catalogus.set(huidigPad, String(huidig.alt ?? ''))
  const basispad = lokaalPad(String(opties.basispad ?? '').replace(/\/+$/, ''))
  const beeldUrl = (bestand) => basispad + bestand
  const terugNaar = document.activeElement
  const dialoog = document.createElement('dialog')
  dialoog.className = 'wd-beeldkiezer'
  const titelId = 'wd-beeld-' + crypto.randomUUID()
  dialoog.setAttribute('aria-labelledby', titelId)
  dialoog.innerHTML = `
    <style>${stijl}</style>
    <form>
      <h2 id="${titelId}">Beeld bewerken</h2>
      <label class="beeld-zoek">Zoeken in de beeldbank<input name="zoek" type="search" autocomplete="off" autofocus></label>
      <fieldset><legend>Beschikbare beelden</legend><div class="beeld-raster"></div><p class="beeld-leeg" role="status" hidden>Geen beelden gevonden.</p></fieldset>
      <div class="beeld-keuze">
        <figure class="beeld-voorbeeld" hidden><img alt=""><figcaption></figcaption></figure>
        <div class="beeld-velden">
          <label class="beeld-veld">Alternatieve tekst<input name="alt" type="text" required></label>
          <label class="beeld-veld">Bijschrift<textarea name="bijschrift" rows="2"></textarea></label>
          <label class="beeld-veld">Uitsnede<select name="uitsnede">
            <option value="midden">Midden</option><option value="boven">Boven</option>
            <option value="onder">Onder</option><option value="links">Links</option><option value="rechts">Rechts</option>
          </select></label>
        </div>
      </div>
      <div class="beeld-acties"><button type="button">Annuleren</button><button type="submit">Beeld toepassen</button></div>
    </form>`
  const formulier = dialoog.querySelector('form')
  const { zoek, alt, bijschrift, uitsnede } = formulier.elements
  const raster = dialoog.querySelector('.beeld-raster')
  const leeg = dialoog.querySelector('.beeld-leeg')
  const voorbeeld = dialoog.querySelector('figure')
  const prent = voorbeeld.querySelector('img')
  const onderschrift = voorbeeld.querySelector('figcaption')
  const toepassen = formulier.querySelector('button[type=submit]')
  let geselecteerd = huidigPad
  let resultaat = null
  alt.value = huidig.alt ?? catalogus.get(huidigPad) ?? ''
  bijschrift.value = huidig.bijschrift ?? ''
  uitsnede.value = Object.hasOwn(posities, huidig.uitsnede)
    ? huidig.uitsnede
    : 'midden'

  function toonVoorbeeld() {
    voorbeeld.hidden = !geselecteerd
    toepassen.disabled = !geselecteerd
    if (!geselecteerd) return
    prent.src = beeldUrl(geselecteerd)
    prent.alt = alt.value
    prent.style.objectPosition = posities[uitsnede.value]
    onderschrift.textContent = bijschrift.value || bestandsnaam(geselecteerd)
  }

  function tekenRaster() {
    const vraag = zoek.value.trim().toLocaleLowerCase('nl')
    raster.replaceChildren()
    for (const [bestand, beschrijving] of catalogus) {
      if (
        vraag &&
        !(bestand + ' ' + beschrijving).toLocaleLowerCase('nl').includes(vraag)
      )
        continue
      const tegel = document.createElement('label')
      tegel.className = 'beeld-tegel'
      const radio = document.createElement('input')
      radio.type = 'radio'
      radio.name = 'beeldkeuze'
      radio.value = bestand
      radio.checked = bestand === geselecteerd
      const foto = document.createElement('img')
      foto.src = beeldUrl(bestand)
      foto.alt = ''
      foto.loading = 'lazy'
      const naam = document.createElement('span')
      naam.textContent = beschrijving || bestandsnaam(bestand)
      tegel.append(radio, foto, naam)
      raster.append(tegel)
    }
    leeg.hidden = raster.childElementCount > 0
  }

  raster.addEventListener('change', (event) => {
    geselecteerd = event.target.value
    alt.value = catalogus.get(geselecteerd)
    alt.setCustomValidity('')
    toonVoorbeeld()
  })
  zoek.addEventListener('input', tekenRaster)
  zoek.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') event.preventDefault()
  })
  alt.addEventListener('input', () => {
    alt.setCustomValidity('')
    toonVoorbeeld()
  })
  bijschrift.addEventListener('input', toonVoorbeeld)
  uitsnede.addEventListener('change', toonVoorbeeld)
  formulier
    .querySelector('button[type=button]')
    .addEventListener('click', () => dialoog.close())
  formulier.addEventListener('submit', (event) => {
    event.preventDefault()
    if (!geselecteerd) return
    if (!alt.value.trim()) {
      alt.setCustomValidity('Vul een alternatieve tekst in.')
      alt.reportValidity()
      return
    }
    resultaat = {
      bestand: geselecteerd,
      alt: alt.value.trim(),
      bijschrift: bijschrift.value.trim(),
      uitsnede: uitsnede.value,
    }
    dialoog.close()
  })
  tekenRaster()
  toonVoorbeeld()
  const afsluiting = new Promise((resolve) => {
    dialoog.addEventListener(
      'close',
      () => {
        dialoog.remove()
        if (terugNaar instanceof HTMLElement && terugNaar.isConnected)
          terugNaar.focus({ preventScroll: true })
        resolve(resultaat)
      },
      { once: true },
    )
  })
  document.body.append(dialoog)
  dialoog.showModal()
  return afsluiting
}
