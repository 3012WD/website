import { pasToe, leesBeeld, menuBouwen } from './weergave.mjs'
import { kiesBeeld } from './beeldkiezer.mjs'
import { el, knop, dialoog, veld, voet, wijzigBoom } from './boom.mjs'
const $ = (s) => document.getElementById(s),
  frame = $('site'),
  info = $('info')
let sessie,
  pagina,
  plaats,
  globaal,
  versie,
  actief = 'pagina',
  gewijzigd = false,
  bezoeker = false,
  blok = null,
  anker = null,
  bron = null
const stand = () => (actief === 'site' ? globaal : plaats)
const inhoud = () =>
  actief === 'site' ? globaal.inhoud.globaal : plaats.inhoud
function meld(t) {
  info.textContent = t
}
function vuil() {
  gewijzigd = true
  meld(
    actief === 'site'
      ? 'Sitebrede wijzigingen in dit concept.'
      : 'Dit concept bevat wijzigingen.',
  )
}
async function api(url, body) {
  const r = await fetch(
    url,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { cache: 'no-store' },
  )
  const data = await r.json()
  if (!r.ok) {
    if (r.status === 409) $('herlaad').hidden = false
    throw Error(data.fout || 'De dienst is niet beschikbaar.')
  }
  return data
}
const docUrl = (id) => '/api/document?id=' + encodeURIComponent(id)
function knoppen() {
  for (const id of ['bewaar', 'publiceer', 'historiek'])
    $(id).disabled = bezoeker
  $('kijken').textContent = bezoeker
    ? 'Terug naar bewerken'
    : 'Bekijken als bezoeker'
}
function wissel(naar) {
  if (actief === naar) return true
  if (gewijzigd) {
    meld('Bewaar eerst je huidige concept, of laad de laatste versie.')
    $('herlaad').hidden = false
    return false
  }
  actief = naar
  meld(
    naar === 'site'
      ? 'Sitebreed · Deze wijziging geldt voor alle pagina’s.'
      : 'Je bewerkt deze pagina.',
  )
  return true
}
async function laden(id) {
  sessie = await api('/api/sessie')
  versie = sessie.versie
  const opties = sessie.paginas.filter((p) => p.pad)
  pagina =
    opties.find((p) => p.id === id || p.pad === id) ||
    opties.find((p) => p.pad === '/')
  const kies = $('pagina')
  kies.replaceChildren()
  for (const p of opties) {
    const o = el('option', p.titel)
    o.value = p.id
    kies.append(o)
  }
  kies.value = pagina.id
  const hoofd = sessie.rol === 'hoofdredacteur'
  $('boom').hidden = !hoofd
  plaats = await api(docUrl(pagina.id))
  globaal = hoofd ? await api(docUrl('structuur')) : null
  versie = plaats.versie
  actief = 'pagina'
  gewijzigd = false
  blok = anker = bron = null
  $('herlaad').hidden = true
  $('selectie').hidden = true
  const u = new URL(location.href)
  u.searchParams.set('pagina', pagina.pad)
  history.replaceState(null, '', u)
  frame.src =
    '/api/voorbeeld?id=' +
    encodeURIComponent(pagina.id) +
    '&versie=' +
    encodeURIComponent(versie)
  meld(pagina.titel + ' · ' + sessie.rol + ' · ' + sessie.omgeving)
  knoppen()
}
function openPagina(id) {
  if (gewijzigd && !confirm('De onbewaarde wijzigingen verlaten?')) {
    $('pagina').value = pagina.id
    return
  }
  laden(id).catch((e) => meld(e.message))
}
function selecteer(n) {
  blok = n?.closest('[data-wd-blok]') || null
  anker = n?.closest('a[href]') || null
  bron = n?.closest('[data-agenda]')
    ? n
        .closest('article,li,td')
        ?.querySelector('a[href*="/agenda/"]')
        ?.getAttribute('href') || anker?.getAttribute('href')
    : null
  const groep = blok?.parentElement?.dataset.wdGroep
  $('selectie').hidden = bezoeker
  $('waar').textContent =
    actief === 'site'
      ? 'Sitebreed · op alle pagina’s'
      : (blok?.querySelector('h2,h3')?.textContent || 'Paginaonderdeel').slice(
          0,
          80,
        )
  $('toevoegen').hidden = actief === 'site'
  $('omhoog').disabled = $('omlaag').disabled = !groep
  $('link').hidden = !anker?.dataset.wdLink
  $('gedeeld').hidden = !bron && !plaats.activiteit
  if (bron)
    $('waar').textContent =
      'Gedeelde activiteit · startpagina, agenda en detailpagina'
}
function groepVanBlok() {
  return (
    blok?.parentElement?.closest('[data-wd-groep]') ||
    frame.contentDocument.querySelector('main')
  )
}
function orden(g) {
  return [...g.children].map((k) => k.dataset.wdBlok).filter(Boolean)
}
function verplaats(van, naar, na) {
  const g = van?.parentElement
  if (
    !van ||
    !naar ||
    van === naar ||
    g !== naar.parentElement ||
    !g.dataset.wdGroep
  )
    return
  if (!wissel(g.dataset.wdGroep.startsWith('p-') ? 'pagina' : 'site')) return
  if (na) naar.after(van)
  else naar.before(van)
  inhoud().volgorde[g.dataset.wdGroep] = orden(g)
  vuil()
}
function stap(r) {
  const a = [...groepVanBlok().children].filter((e) => e.dataset.wdBlok)
  verplaats(blok, a[a.indexOf(blok) + r], r > 0)
}
function vernieuw() {
  const d = frame.contentDocument
  pasToe(d, plaats.inhoud, globaal?.inhoud.globaal)
  if (globaal && actief === 'site') menuBouwen(d, globaal.inhoud.paginas)
}
async function blokFormulier(type, vorig) {
  const waarde = structuredClone(
    vorig || { type, titel: '', tekst: '', beelden: [], kolommen: 'twee' },
  )
  return await dialoog('Blok · ' + type, (d, klaar) => {
    const f = el('form')
    d.append(f)
    const t = veld(f, 'Titel', waarde.titel)
    const txt = veld(
      f,
      type === 'kolommen'
        ? 'Kolomteksten (lege regel tussen de kolommen)'
        : 'Tekst',
      waarde.tekst,
      'textarea',
    )
    const url = ['kaart', 'affiche'].includes(type)
      ? veld(f, 'Bestemming', waarde.link || '/')
      : null
    const kol =
      type === 'kolommen'
        ? veld(f, 'Indeling', waarde.kolommen, 'select', [
            ['twee', 'Twee kolommen'],
            ['drie', 'Drie kolommen'],
          ])
        : null
    if (['beeld', 'galerij', 'kaart', 'affiche'].includes(type)) {
      const l = el('div')
      f.append(l)
      const toon = () => {
        l.replaceChildren()
        waarde.beelden.forEach((b, i) => {
          l.append(
            knop(b.alt || b.bestand, async () => {
              const n = await kiesBeeld(b, { beelden: sessie.beelden })
              if (n) {
                waarde.beelden[i] = n
                toon()
              }
            }),
            knop('Verwijderen', () => {
              waarde.beelden.splice(i, 1)
              toon()
            }),
          )
          if (i > 0)
            l.append(
              knop('Naar voren', () => {
                waarde.beelden.splice(i - 1, 0, ...waarde.beelden.splice(i, 1))
                toon()
              }),
            )
        })
        if (!waarde.beelden.length || type === 'galerij')
          l.append(
            knop('Beeld kiezen', async () => {
              const n = await kiesBeeld({}, { beelden: sessie.beelden })
              if (n) {
                waarde.beelden.push(n)
                toon()
              }
            }),
          )
      }
      toon()
    }
    voet(f, klaar)
    f.onsubmit = (e) => {
      e.preventDefault()
      waarde.titel = t.value
      waarde.tekst = txt.value
      if (url) waarde.link = url.value
      if (kol) waarde.kolommen = kol.value
      klaar(waarde)
    }
  })
}
async function toevoegen(doel, voor = false) {
  if (!wissel('pagina')) return
  const types = {
    tekst: '¶',
    beeld: '▧',
    kaart: '▣',
    affiche: '▤',
    galerij: '▦',
    kolommen: '▥',
  }
  const type = await dialoog('Blok toevoegen', (d, k) => {
    const rij = el('div')
    rij.className = 'keuzen'
    for (const [naam, icoon] of Object.entries(types)) {
      const b = knop('', () => k(naam))
      b.append(el('b', icoon), el('span', naam))
      rij.append(b)
    }
    d.append(
      rij,
      knop('Annuleren', () => k(null)),
    )
  })
  if (!type) return
  const w = await blokFormulier(type)
  if (!w) return
  // New page sections belong to the page layout. Existing cards keep their own grid.
  const g = frame.contentDocument.querySelector('main')
  let naast = doel
  while (naast && naast.parentElement !== g) naast = naast.parentElement
  const id = 'nieuw-' + crypto.randomUUID(),
    lijst = orden(g)
  const pos = naast ? lijst.indexOf(naast.dataset.wdBlok) : -1
  lijst.splice(pos < 0 ? lijst.length : pos + (voor ? 0 : 1), 0, id)
  plaats.inhoud.nieuw[id] = w
  plaats.inhoud.volgorde[g.dataset.wdGroep] = lijst
  vernieuw()
  vuil()
  selecteer(g.querySelector('[data-wd-nieuw="' + id + '"]'))
}
async function bewerkActiviteit() {
  if (bron && bron !== pagina.pad) {
    openPagina(bron)
    return
  }
  if (!plaats.activiteit || !wissel('pagina')) return
  const oud = plaats.inhoud.activiteit || plaats.activiteit
  const w = await dialoog('Gedeelde activiteit', (d, k) => {
    d.append(
      el(
        'p',
        'Deze gegevens verschijnen ook in de agenda, de kalender en de activiteitkaarten.',
      ),
    )
    const f = el('form')
    d.append(f)
    const velden = Object.entries({
      titel: 'Titel',
      datum: 'Datum',
      aanvang: 'Aanvang',
      locatie: 'Locatie',
      intro: 'Inleiding',
    }).map(([key, label]) => [
      key,
      veld(
        f,
        label,
        oud[key],
        key === 'datum' ? 'date' : key === 'aanvang' ? 'time' : 'text',
      ),
    ])
    for (const [, i] of velden) i.required = true
    voet(f, k)
    f.onsubmit = (e) => {
      e.preventDefault()
      k(Object.fromEntries(velden.map(([key, i]) => [key, i.value])))
    }
  })
  if (w) {
    plaats.inhoud.activiteit = w
    for (const n of frame.contentDocument.querySelectorAll(
      '[data-wd-activiteit]',
    )) {
      const key = n.dataset.wdActiviteit
      n.textContent =
        key === 'datum'
          ? new Intl.DateTimeFormat('nl-BE', {
              dateStyle: 'full',
              timeZone: 'UTC',
            }).format(new Date(w.datum + 'T12:00:00Z'))
          : w[key]
    }
    vuil()
  }
}
function installeer() {
  const d = frame.contentDocument
  if (!d.querySelector('main')) return
  const stijl = el('style')
  stijl.textContent = `html.wd-bewerken [data-wd-tekst]:hover,html.wd-bewerken [data-wd-beeld]:hover{outline:2px solid #2b7355;outline-offset:2px}
[contenteditable=true]{cursor:text}
.wd-greep{position:fixed;z-index:9999;padding:4px 8px;background:#244b3f;color:white;border:0;border-radius:4px;font:600 14px system-ui;cursor:grab;touch-action:none;user-select:none}
.wd-greep:active{cursor:grabbing}
.wd-greep[hidden],.wd-invoeglijn[hidden],html:not(.wd-bewerken) .wd-invoeglijn{display:none!important}
.wd-invoeglijn{position:fixed;z-index:9998;background:#b84220;box-shadow:0 0 0 1px white;pointer-events:none}
@media(pointer:coarse){.wd-greep{min-height:44px}}`
  d.head.append(stijl)
  const greep = el('button', '⠿ Verslepen'),
    plus = el('button', '+ Blok toevoegen')
  for (const k of [greep, plus]) {
    k.className = 'wd-greep'
    k.hidden = true
    d.body.append(k)
  }
  greep.setAttribute('aria-label', 'Verslepen')
  greep.title =
    'Versleep dit onderdeel of verplaats het met de pijltjestoetsen.'
  const lijn = el('div')
  lijn.className = 'wd-invoeglijn'
  lijn.hidden = true
  d.body.append(lijn)
  const venster = d.defaultView
  let zweef = null,
    gebaar = null,
    volgendFrame = 0

  function toonGrepen(b) {
    zweef = b
    if (
      bezoeker ||
      !b ||
      (!globaal && !b.dataset.wdBlok.startsWith('p-') && !b.dataset.wdNieuw)
    ) {
      greep.hidden = plus.hidden = true
      return
    }
    const r = b.getBoundingClientRect()
    if (
      r.bottom <= 0 ||
      r.top >= venster.innerHeight ||
      r.right <= 0 ||
      r.left >= venster.innerWidth
    ) {
      greep.hidden = plus.hidden = true
      return
    }
    greep.hidden = false
    plus.hidden = !b.parentElement.matches('main')
    greep.style.top = plus.style.top = Math.max(0, r.top) + 'px'
    greep.style.left = Math.max(0, r.left) + 'px'
    plus.style.left = Math.max(0, r.left) + greep.offsetWidth + 4 + 'px'
  }
  function wijsAan(e) {
    if (!gebaar && !bezoeker && !e.target.closest('.wd-greep'))
      toonGrepen(e.target.closest('[data-wd-blok]'))
  }
  d.addEventListener('pointerover', wijsAan)
  d.addEventListener('focusin', wijsAan)
  plus.onclick = () => toevoegen(zweef, true)
  greep.onclick = () => {
    if (zweef) selecteer(zweef)
  }

  function bestemming() {
    const { bron, x, y } = gebaar,
      groep = bron.parentElement
    const doel = d
      .elementsFromPoint(x, y)
      .map((n) => n.closest('[data-wd-blok]'))
      .find((n) => n && groep.contains(n))
    let kaart = doel
    while (kaart && kaart.parentElement !== groep) kaart = kaart.parentElement
    if (!kaart || kaart === bron) {
      lijn.hidden = true
      return null
    }
    const r = kaart.getBoundingClientRect()
    const naastElkaar = [...groep.children].some((n) => {
      if (n === kaart || !n.hasAttribute('data-wd-blok')) return false
      const buur = n.getBoundingClientRect()
      return (
        Math.abs(buur.left - r.left) > 1 &&
        buur.top < r.top + r.height / 2 &&
        buur.bottom > r.top + r.height / 2
      )
    })
    const na = naastElkaar ? x > r.left + r.width / 2 : y > r.top + r.height / 2
    lijn.hidden = false
    Object.assign(lijn.style, {
      left: (naastElkaar && na ? r.right - 3 : r.left) + 'px',
      top: (!naastElkaar && na ? r.bottom - 3 : r.top) + 'px',
      width: (naastElkaar ? 3 : r.width) + 'px',
      height: (naastElkaar ? r.height : 3) + 'px',
    })
    return { kaart, na }
  }
  function sleepFrame() {
    volgendFrame = 0
    if (!gebaar?.beweegt || bezoeker) return
    const { x, y, bron } = gebaar,
      rand = 44
    const stap = (positie, min, max) =>
      positie < min + rand ? -10 : positie > max - rand ? 10 : 0
    const strook = bron.parentElement
    if (strook.scrollWidth > strook.clientWidth) {
      const r = strook.getBoundingClientRect()
      strook.scrollLeft += stap(
        x,
        Math.max(0, r.left),
        Math.min(venster.innerWidth, r.right),
      )
    }
    const dy = stap(y, 0, venster.innerHeight)
    if (dy) venster.scrollBy(0, dy)
    bestemming()
    volgendFrame = venster.requestAnimationFrame(sleepFrame)
  }
  greep.addEventListener('pointerdown', (e) => {
    if (!zweef || bezoeker || !e.isPrimary || e.button !== 0) return
    e.preventDefault()
    gebaar = {
      id: e.pointerId,
      bron: zweef,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      beweegt: false,
    }
    greep.setPointerCapture(e.pointerId)
  })
  greep.addEventListener('pointermove', (e) => {
    if (!gebaar || gebaar.id !== e.pointerId) return
    gebaar.x = e.clientX
    gebaar.y = e.clientY
    if (
      !gebaar.beweegt &&
      Math.hypot(gebaar.x - gebaar.startX, gebaar.y - gebaar.startY) > 4
    ) {
      gebaar.beweegt = true
      plus.hidden = true
      sleepFrame()
    }
  })
  function afsluiten(e, plaatsen) {
    if (!gebaar || gebaar.id !== e.pointerId) return
    const { bron, beweegt } = gebaar
    gebaar.x = e.clientX
    gebaar.y = e.clientY
    const doel = plaatsen && beweegt ? bestemming() : null
    gebaar = null
    venster.cancelAnimationFrame(volgendFrame)
    lijn.hidden = true
    if (greep.hasPointerCapture(e.pointerId))
      greep.releasePointerCapture(e.pointerId)
    if (doel) verplaats(bron, doel.kaart, doel.na)
    toonGrepen(bron)
  }
  greep.addEventListener('pointerup', (e) => afsluiten(e, true))
  greep.addEventListener('pointercancel', (e) => afsluiten(e, false))
  greep.addEventListener('lostpointercapture', (e) => afsluiten(e, false))
  d.addEventListener('keydown', (e) => {
    if (bezoeker || gebaar) return
    const richting = {
      ArrowUp: -1,
      ArrowLeft: -1,
      ArrowDown: 1,
      ArrowRight: 1,
    }[e.key]
    if (!richting || !(e.target === greep || e.altKey)) return
    const b = e.target === greep ? zweef : e.target.closest('[data-wd-blok]')
    if (
      !b ||
      (!globaal && !b.dataset.wdBlok.startsWith('p-') && !b.dataset.wdNieuw)
    )
      return
    const buren = [...b.parentElement.children].filter((n) =>
      n.hasAttribute('data-wd-blok'),
    )
    e.preventDefault()
    verplaats(b, buren[buren.indexOf(b) + richting], richting > 0)
    toonGrepen(b)
    greep.focus({ preventScroll: true })
  })
  d.addEventListener(
    'scroll',
    () => {
      if (!gebaar) toonGrepen(zweef)
    },
    { capture: true },
  )
  d.addEventListener(
    'click',
    async (e) => {
      const n = e.target
      if (n.closest('.wd-greep')) return
      const a = n.closest('a[href]')
      if (bezoeker) {
        if (
          a &&
          a.getAttribute('href').startsWith('/') &&
          sessie.paginas.some((p) => p.pad === a.pathname)
        ) {
          e.preventDefault()
          openPagina(a.pathname)
        }
        return
      }
      if (n.closest('#hoofdmenu')) {
        e.preventDefault()
        if (globaal) await boom()
        else meld('De hoofdredactie beheert het menu.')
        return
      }
      if (!n.closest('main') && !globaal) {
        e.preventDefault()
        meld('Dit onderdeel wordt beheerd door de hoofdredactie.')
        return
      }
      if (!wissel(n.closest('main') ? 'pagina' : 'site')) {
        e.preventDefault()
        return
      }
      selecteer(n)
      if (a || n.closest('button,form')) e.preventDefault()
      if (n.closest('[data-wd-activiteit]')) {
        await bewerkActiviteit()
        return
      }
      const nieuw = n.closest('[data-wd-nieuw]')
      if (nieuw) {
        const key = nieuw.dataset.wdNieuw,
          oud = plaats.inhoud.nieuw[key]
        const w = await blokFormulier(oud.type, oud)
        if (w) {
          plaats.inhoud.nieuw[key] = w
          vernieuw()
          vuil()
        }
        return
      }
      const img = n.closest('[data-wd-beeld]')
      if (img) {
        const key = img.dataset.wdBeeld
        const w = await kiesBeeld(inhoud().beelden[key] || leesBeeld(img), {
          beelden: sessie.beelden,
        })
        if (w) {
          inhoud().beelden[key] = w
          vernieuw()
          vuil()
        }
        return
      }
      const t = n.closest('[data-wd-tekst]')
      if (t) {
        t.contentEditable = 'plaintext-only'
        t.focus()
        t.oninput = () => {
          inhoud().teksten[t.dataset.wdTekst] = t.textContent
          vuil()
        }
        t.onblur = () => t.removeAttribute('contenteditable')
      }
    },
    true,
  )
  d.documentElement.classList.toggle('wd-bewerken', !bezoeker)
}
async function boom() {
  if (!wissel('site')) return
  const w = await wijzigBoom(globaal.inhoud)
  if (w) {
    globaal.inhoud = w
    menuBouwen(frame.contentDocument, w.paginas)
    vuil()
  }
}
async function verzend(actie, herstel) {
  const id = actief === 'site' ? 'structuur' : pagina.id
  const r = await api(docUrl(id), {
    versie,
    actie,
    inhoud: stand().inhoud,
    herstel,
  })
  await laden(pagina.id)
  meld(r.bericht)
}
function actie(id, fn) {
  $(id).onclick = () =>
    Promise.resolve()
      .then(fn)
      .catch((e) => meld(e.message))
}
actie('boom', boom)
actie('bewaar', () => verzend('bewaren'))
actie('publiceer', () => verzend('publiceren'))
actie('historiek', async () => {
  const lijst = stand().historiek
  if (!lijst.length) {
    meld('Er zijn nog geen eerdere versies.')
    return
  }
  const h = await dialoog('Vorige versie herstellen', (d, k) => {
    for (const v of lijst)
      d.append(knop(new Date(v.tijd).toLocaleString('nl-BE'), () => k(v.id)))
    d.append(knop('Annuleren', () => k(null)))
  })
  if (h) await verzend('herstellen', h)
})
actie('apparaat', () => {
  $('apparaat').setAttribute(
    'aria-pressed',
    String($('doek').classList.toggle('telefoon')),
  )
})
actie('kijken', () => {
  bezoeker = !bezoeker
  knoppen()
  const d = frame.contentDocument
  d.documentElement.classList.toggle('wd-bewerken', !bezoeker)
  for (const k of d.querySelectorAll('.wd-greep')) k.hidden = true
  $('selectie').hidden = true
})
actie('toevoegen', () => toevoegen(blok))
actie('omhoog', () => stap(-1))
actie('omlaag', () => stap(1))
actie('gedeeld', bewerkActiviteit)
actie('link', async () => {
  const v = await dialoog('Link wijzigen', (d, k) => {
    const f = el('form')
    d.append(f)
    const i = veld(f, 'Bestemming', anker.getAttribute('href'))
    voet(f, k)
    f.onsubmit = (e) => {
      e.preventDefault()
      k(i.value)
    }
  })
  if (v) {
    inhoud().links[anker.dataset.wdLink] = v
    vernieuw()
    vuil()
  }
})
actie('herlaad', () => openPagina(pagina.id))
$('pagina').onchange = () => openPagina($('pagina').value)
window.addEventListener('beforeunload', (e) => {
  if (gewijzigd) {
    e.preventDefault()
    e.returnValue = ''
  }
})
frame.onload = installeer
laden(new URLSearchParams(location.search).get('pagina') || '/').catch((e) =>
  meld(e.message),
)
