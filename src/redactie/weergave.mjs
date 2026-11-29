const tekstTags =
  'h1,h2,h3,h4,h5,p,a,summary,li,blockquote,figcaption,address,dt,dd,small,strong,em,b,span,td,th,label,button'
const uitgesloten =
  'script,style,svg,dialog,[data-agenda],#portaal form,#werkruimte,[data-redactie-overslaan]'
const groepen =
  'main,.kennismaking,.verhalen,.artikelrij,.reeksstrook,.dorpsintro,.cafe-galerij>div,.leespagina,.artikeltekst,.dorpsartikel,.blokinhoud,.voetinhoud,.cafe-programma'
const positie = {
  midden: 'center',
  boven: 'top',
  onder: 'bottom',
  links: 'left',
  rechts: 'right',
}
const a = (n, k, v) => n.setAttribute('data-wd-' + k, v)
const sleutel = (n, k) => n.getAttribute('data-wd-' + k)
function maak(doc, tag, inhoud, klasse) {
  const el = doc.createElement(tag)
  if (inhoud !== undefined) el.textContent = inhoud
  if (klasse) el.className = klasse
  return el
}
export function markeer(doc) {
  for (const [zone, gebied] of [
    ['p', doc.querySelector('main')],
    ['g', doc.querySelector('header.dorpskop')],
    ['v', doc.querySelector('footer')],
    ['f', doc.querySelector('.toekomstrand')],
  ]) {
    if (!gebied) continue
    let t = 0,
      i = 0,
      l = 0,
      b = 0,
      c = 0
    for (const n of [gebied, ...gebied.querySelectorAll('*')]) {
      if (n.closest(uitgesloten) || n.closest('#hoofdmenu')) continue
      if (n.matches(tekstTags))
        for (const k of [...n.childNodes])
          if (k.nodeType === 3 && k.textContent.trim()) {
            const span = maak(doc, 'span', k.textContent)
            a(span, 'tekst', zone + '-t' + ++t)
            k.replaceWith(span)
          }
      if (n.matches('img[src]')) a(n, 'beeld', zone + '-i' + ++i)
      if (n.matches('a[href]')) a(n, 'link', zone + '-l' + ++l)
      if (n.matches(groepen)) {
        a(n, 'groep', zone + '-c' + ++c)
        for (const kind of n.children)
          if (
            !kind.matches(
              'script,style,dialog,form,[hidden],nav,input,button,.verborgen',
            )
          ) {
            a(kind, 'blok', zone + '-b' + ++b)
          }
      }
    }
  }
}
function bijschriftVan(img) {
  const figuur = img.closest('figure')
  if (figuur) {
    const eigen = [...figuur.querySelectorAll('img')].filter(
      (n) => n.closest('figure') === figuur,
    )
    if (eigen.length === 1)
      return {
        host: figuur,
        bij: figuur.querySelector(':scope > figcaption'),
        figuur: true,
      }
  }
  const host = img.closest('[data-dorpsbeeld]') || img.closest('picture') || img
  const direct = host.nextElementSibling
  return {
    host,
    bij: direct?.hasAttribute('data-wd-bijschrift') ? direct : null,
    figuur: false,
  }
}
function tekenBeeld(img, b) {
  const zelfde =
    (img.getAttribute('src') || '').split('?')[0] === b.bestand.split('?')[0]
  if (!zelfde) img.setAttribute('src', b.bestand)
  img.setAttribute('alt', b.alt)
  img.style.objectPosition = positie[b.uitsnede] || 'center'
  const pic = img.closest('picture')
  if (pic && !zelfde)
    for (const bron of pic.querySelectorAll('source'))
      bron.setAttribute('srcset', b.bestand)
  const link = img.closest('a')
  if (
    link &&
    /\.(webp|jpe?g|png|avif)(?:\?|$)/i.test(link.getAttribute('href') || '')
  )
    link.setAttribute('href', b.bestand)
  let { host, bij, figuur } = bijschriftVan(img)
  if (!bij && b.bijschrift) {
    bij = maak(
      img.ownerDocument,
      figuur ? 'figcaption' : 'span',
      undefined,
      'beeldbijschrift',
    )
    bij.setAttribute('data-wd-bijschrift', '')
    if (figuur) host.append(bij)
    else host.after(bij)
  }
  if (bij) {
    if (bij.textContent !== b.bijschrift) {
      const tekst =
        bij.querySelector('[data-wd-tekst]') || bij.querySelector('a') || bij
      tekst.textContent = b.bijschrift
    }
    if (b.bijschrift) bij.removeAttribute('hidden')
    else bij.setAttribute('hidden', '')
  }
}
export function leesBeeld(img) {
  return {
    bestand: img.getAttribute('src').split('?')[0],
    alt: img.getAttribute('alt') || '',
    bijschrift: bijschriftVan(img).bij?.textContent || '',
    uitsnede:
      Object.keys(positie).find(
        (k) => positie[k] === img.style.objectPosition,
      ) || 'midden',
  }
}
const getekend = new WeakMap()
export function tekenBlok(doc, id, blok, el = maak(doc, 'section')) {
  if (getekend.get(el) === blok) return el
  getekend.set(el, blok)
  el.replaceChildren()
  el.className = 'breedte blok wd-nieuw wd-' + blok.type
  a(el, 'blok', id)
  a(el, 'nieuw', id)
  if (blok.titel) el.append(maak(doc, 'h2', blok.titel))
  if (blok.type === 'kolommen') {
    const r = maak(doc, 'div', undefined, 'wd-kolomrij')
    r.style.setProperty('--wd-kolommen', blok.kolommen === 'drie' ? '3' : '2')
    for (const deel of blok.tekst.split('\n\n')) r.append(maak(doc, 'p', deel))
    el.append(r)
  } else if (blok.tekst) el.append(maak(doc, 'p', blok.tekst))
  const rij = maak(
    doc,
    'div',
    undefined,
    blok.type === 'galerij' ? 'wd-galerij' : 'wd-afbeeldingen',
  )
  for (const b of blok.beelden) {
    const f = maak(doc, 'figure')
    const img = maak(doc, 'img')
    f.append(img)
    if (b.bijschrift) f.append(maak(doc, 'figcaption', b.bijschrift))
    tekenBeeld(img, b)
    rij.append(f)
  }
  if (blok.beelden.length) el.append(rij)
  if (blok.link)
    el.append(
      maakLink(
        doc,
        blok.link,
        blok.type === 'affiche' ? 'Open de affiche' : 'Lees verder',
      ),
    )
  return el
}
function maakLink(doc, href, tekst) {
  const l = maak(doc, 'a', tekst)
  l.setAttribute('href', href)
  return l
}
export function pasToe(doc, plaats, globaal) {
  const kies = (id) => (id.startsWith('p-') ? plaats : globaal)
  for (const typ of ['tekst', 'link', 'beeld'])
    for (const n of doc.querySelectorAll('[data-wd-' + typ + ']')) {
      const id = sleutel(n, typ)
      const w =
        kies(id)?.[
          { tekst: 'teksten', link: 'links', beeld: 'beelden' }[typ]
        ]?.[id]
      if (w === undefined) continue
      if (typ === 'tekst') n.textContent = w
      if (typ === 'link') n.setAttribute('href', w)
      if (typ === 'beeld') tekenBeeld(n, w)
    }
  for (const groep of doc.querySelectorAll('[data-wd-groep]')) {
    const id = sleutel(groep, 'groep'),
      inhoud = kies(id)
    if (!inhoud) continue
    const lijst = inhoud.volgorde[id]
    for (const n of [...groep.children]) {
      const code = sleutel(n, 'nieuw')
      if (code && (!inhoud.nieuw[code] || !lijst?.includes(code))) n.remove()
    }
    if (!lijst) continue
    const aanwezig = new Map(
      [...groep.children].map((n) => [sleutel(n, 'blok'), n]),
    )
    for (const code of lijst) {
      const item = inhoud.nieuw[code]
      const oud = aanwezig.get(code)
      if (item) {
        groep.append(tekenBlok(doc, code, item, oud))
      } else if (oud) groep.append(oud)
    }
  }
}
export function menuBouwen(doc, paginas) {
  const nav = doc.querySelector('#hoofdmenu')
  if (!nav) return
  const kinderen = new Map()
  for (const p of paginas)
    if (p.menu && p.status === 'openbaar') {
      const tak = kinderen.get(p.ouder) || []
      tak.push(p)
      kinderen.set(p.ouder, tak)
    }
  function item(p) {
    const sub = kinderen.get(p.id) || []
    if (!sub.length) return p.pad ? maakLink(doc, p.pad, p.titel) : null
    const d = maak(doc, 'details', undefined, 'dorpkeus')
    d.append(maak(doc, 'summary', p.titel))
    const div = maak(doc, 'div')
    if (p.pad) div.append(maakLink(doc, p.pad, p.titel))
    for (const k of sub) {
      const el = item(k)
      if (el) div.append(el)
    }
    d.append(div)
    return d
  }
  nav.replaceChildren()
  for (const p of kinderen.get(null) || []) {
    const el = item(p)
    if (el) {
      if (p.bron === '/lid-worden/') el.classList.add('lidknop')
      if (p.bron === '/buurtportaal/') el.classList.add('inloggen')
      nav.append(el)
    }
  }
}
