import { parseHTML } from 'linkedom'
import { leeg } from './model.mjs'
import { markeer, pasToe, menuBouwen } from './weergave.mjs'
import {
  vandaag,
  maandTitel,
  gegroepeerd,
  opDatum,
  tijdvak,
} from '../lib/agenda.mjs'

// Deze weergaven lezen rechtstreeks de inhoud van een andere pagina.
export function statusVoorBezoeker(pagina, perBron, cat) {
  let status = pagina.status,
    bron = pagina.bron
  const gezien = new Set()
  while (bron && !gezien.has(bron)) {
    gezien.add(bron)
    const eigenaar =
      cat?.afgeleidVan?.[bron] ??
      (bron === '/dorpscafe/'
        ? '/agenda/dorpscafe-2026/'
        : bron.startsWith('/begroting/')
          ? '/stukken/alternatief-budget-2018/'
          : null)
    const moeder = perBron.get(eigenaar)
    if (!moeder) break
    if (moeder.status === 'intern') return 'intern'
    if (moeder.status === 'concept' && status === 'openbaar') status = 'concept'
    bron = moeder.bron
  }
  return status
}

function statischeAgenda(doc, root, items) {
  const komende = opDatum(items).filter((item) => item.datum >= vandaag())
  const el = (tag, tekst) => {
    const n = doc.createElement(tag)
    if (tekst) n.textContent = tekst
    return n
  }
  const datum = new Intl.DateTimeFormat('nl-BE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  function link(item) {
    const a = el('a', item.titel)
    a.setAttribute('href', item.url)
    return a
  }
  function tijd(item) {
    const t = el(
      'time',
      [
        datum.format(new Date(item.datum + 'T12:00:00Z')),
        tijdvak(item.aanvang, item.einde),
      ]
        .filter(Boolean)
        .join(' · '),
    )
    t.setAttribute('datetime', item.datum)
    return t
  }
  const status = (item) =>
    item.status === 'gepland' ? '' : ' · ' + item.status
  const leeg = () => el('p', 'Geen actuele agendapunten')
  if (root.hasAttribute('data-volledige-agenda')) {
    const lijst = root.querySelector('[data-lijstpaneel]')
    if (!lijst) return
    lijst.replaceChildren()
    for (const [maand, groep] of gegroepeerd(komende)) {
      const sectie = el('section'),
        ul = el('ul')
      sectie.append(el('h2', maandTitel(maand)), ul)
      for (const item of groep) {
        const li = el('li'),
          h = el('h3')
        h.append(link(item))
        li.append(tijd(item), h, el('p', item.locatie + status(item)))
        ul.append(li)
      }
      lijst.append(sectie)
    }
    if (!komende.length) {
      const p = leeg()
      p.className = 'agenda-leeg'
      lijst.append(p)
    }
    return
  }
  const kort = komende.slice(0, Number(root.getAttribute('data-maximum') || 3))
  if (root.hasAttribute('data-korte-agenda')) {
    const ul = el('ul')
    for (const item of kort) {
      const li = el('li')
      li.append(tijd(item), ' ', link(item), status(item))
      ul.append(li)
    }
    root.replaceChildren(kort.length ? ul : leeg())
  } else if (root.hasAttribute('data-agenda-kaarten')) {
    root.toggleAttribute('hidden', !kort.length)
    const groep = root.querySelector('.agenda-kaartengroep')
    if (!groep) return
    groep.replaceChildren()
    for (const item of kort) {
      const kaart = el('article'),
        tekst = el('div'),
        h = el('h3'),
        beeld = el('img')
      tekst.className = 'agenda-kaarttekst'
      h.append(link(item))
      tekst.append(
        tijd(item),
        h,
        el('p', item.intro),
        el('p', item.locatie + status(item)),
      )
      beeld.setAttribute('src', item.beeld?.url || '/illustraties/vlak.webp')
      beeld.setAttribute('alt', item.beeld?.alt || '')
      beeld.setAttribute('width', '480')
      beeld.setAttribute('height', '300')
      beeld.setAttribute('loading', 'lazy')
      kaart.append(tekst, beeld)
      groep.append(kaart)
    }
  }
}

export function maakCatalogus(bronnen, beelden, activiteiten) {
  const paginas = [],
    paden = new Map(),
    afgeleidVan = {}
  function voeg(p) {
    paginas.push(p)
    if (p.pad) paden.set(p.pad, p)
    return p
  }
  for (const [pad, html] of bronnen) {
    const { document: d } = parseHTML(html)
    if (pad.startsWith('/stukken/')) {
      const houder = d
        .querySelector('main .dorpskruimels a[href^="/dorp/"]')
        ?.getAttribute('href')
      if (houder) afgeleidVan[pad] = houder
    }
    const titel =
      d.querySelector('main h1')?.textContent.trim() || d.title.split(' · ')[0]
    voeg({
      id: pad,
      titel: titel || 'Startpagina',
      pad,
      bron: pad,
      ouder: null,
      menu: false,
      status: 'openbaar',
    })
  }
  const home = parseHTML(bronnen.get('/')).document
  const menu = []
  for (const n of home.querySelector('#hoofdmenu').children) {
    if (n.localName === 'a') {
      const p = paden.get(n.getAttribute('href'))
      if (p) {
        p.menu = true
        menu.push(p)
      }
      continue
    }
    const titel = n.querySelector('summary')?.textContent.trim()
    if (!titel) continue
    const g = voeg({
      id: 'menu-' + menu.length,
      titel,
      pad: null,
      bron: null,
      ouder: null,
      menu: true,
      status: 'openbaar',
    })
    menu.push(g)
    for (const l of n.querySelectorAll('a')) {
      const p = paden.get(l.getAttribute('href'))
      if (p && !p.menu) {
        p.menu = true
        p.ouder = g.id
        menu.push(p)
      }
    }
  }
  for (const p of paginas)
    if (!p.menu && p.pad && p.pad !== '/') {
      let b = p.pad.replace(/[^/]+\/$/, '')
      while (b && b !== '/') {
        if (paden.has(b)) {
          p.ouder = paden.get(b).id
          break
        }
        b = b.replace(/[^/]+\/$/, '')
      }
    }
  return {
    paginas: [...new Set([...menu, ...paginas])],
    beelden,
    activiteiten,
    afgeleidVan,
  }
}
export function structuurVan(db, cat, concept = false) {
  const r = db.documenten?.structuur
  return (
    (concept ? r?.concept : null) ??
    r?.publicatie ?? { paginas: cat.paginas, globaal: leeg() }
  )
}
export function paginaVan(db, id, concept = false) {
  const r = db.documenten?.[id]
  return (concept ? r?.concept : null) ?? r?.publicatie ?? leeg()
}
export function renderPagina(
  html,
  p,
  inhoud,
  structuur,
  cat,
  db,
  concept = false,
) {
  const { document: d } = parseHTML(html)
  if (!p.bron) {
    const hoofd = d.querySelector('main')
    hoofd.replaceChildren()
    const h = d.createElement('h1')
    h.className = 'breedte'
    h.textContent = p.titel
    hoofd.append(h)
  }
  const basis = cat.paginas.find((k) => k.id === p.id)
  if (!basis || p.titel !== basis.titel) {
    const h = d.querySelector('main h1')
    if (h) h.textContent = p.titel
    d.title = p.titel + ' · 3012WD'
  }
  markeer(d)
  pasToe(d, inhoud, structuur.globaal)
  const perBron = new Map(
    structuur.paginas.filter((k) => k.bron).map((k) => [k.bron, k]),
  )
  if (JSON.stringify(structuur.paginas) !== JSON.stringify(cat.paginas))
    menuBouwen(
      d,
      structuur.paginas.map((k) => ({
        ...k,
        status: statusVoorBezoeker(k, perBron, cat),
      })),
    )
  const welkomstbron = perBron.get('/dorp/3012wd/')
  if (
    welkomstbron &&
    statusVoorBezoeker(welkomstbron, perBron, cat) !== 'openbaar'
  )
    d.querySelector('.begroeting > div')?.remove()
  for (const link of [...d.querySelectorAll('a[href^="/"]')]) {
    const u = new URL(link.getAttribute('href'), 'https://www.3012wd.be')
    const doel = perBron.get(u.pathname)
    if (!doel) continue
    if (statusVoorBezoeker(doel, perBron, cat) !== 'openbaar') {
      const regel = link.closest('main li')
      ;(
        link.closest(
          '[data-pagina],.affiche,.kennismaking > article,.kaart,.dorpverder li',
        ) || (regel?.querySelectorAll('a').length === 1 ? regel : link)
      ).remove()
      continue
    }
    if (doel.pad !== doel.bron)
      link.setAttribute('href', doel.pad + u.search + u.hash)
    const zoekregel = link.closest('[data-pagina]')
    if (zoekregel) {
      zoekregel.setAttribute('data-pagina', doel.titel + ' ' + doel.pad)
      if (doel.titel !== cat.paginas.find((k) => k.id === doel.id)?.titel)
        link.textContent = doel.titel
    }
  }
  if (p.bron === '/dorp/') {
    const lijst = d.querySelector('.dorpsgroepen')
    const extra = structuur.paginas.filter(
      (k) => !k.bron && k.pad && k.status === 'openbaar',
    )
    if (lijst && extra.length) {
      const sect = d.createElement('section')
      sect.setAttribute('data-groep', '')
      const h = d.createElement('h2')
      h.textContent = 'Pagina’s'
      sect.append(h)
      const ul = d.createElement('ul')
      sect.append(ul)
      for (const k of extra) {
        const li = d.createElement('li'),
          a = d.createElement('a')
        li.setAttribute('data-pagina', k.titel + ' ' + k.pad)
        a.href = k.pad
        a.textContent = k.titel
        li.append(a)
        ul.append(li)
      }
      lijst.append(sect)
    }
  }
  const actief =
    inhoud.activiteit ||
    (p.bron === '/dorpscafe/'
      ? paginaVan(db, perBron.get('/agenda/dorpscafe-2026/')?.id, concept)
          .activiteit
      : undefined)
  if (actief) {
    for (const n of d.querySelectorAll('[data-wd-activiteit]')) {
      const key = n.getAttribute('data-wd-activiteit')
      if (key === 'datum') {
        n.setAttribute('datetime', actief.datum)
        n.textContent = new Intl.DateTimeFormat('nl-BE', {
          dateStyle: 'full',
          timeZone: 'UTC',
        }).format(new Date(actief.datum + 'T12:00:00Z'))
      } else if (key === 'aanvang') {
        n.textContent = actief.aanvang
      } else if (Object.hasOwn(actief, key)) n.textContent = actief[key]
    }
  }
  for (const n of d.querySelectorAll('[data-agenda]')) {
    const origineel = n.getAttribute('data-agenda')
    const data = JSON.parse(origineel).flatMap((item) => {
      const doel = perBron.get(item.url)
      if (!doel || statusVoorBezoeker(doel, perBron, cat) !== 'openbaar')
        return []
      return [
        {
          ...item,
          ...paginaVan(db, doel.id, concept).activiteit,
          url: doel.pad,
        },
      ]
    })
    const nu = JSON.stringify(data)
    if (nu !== origineel) {
      n.setAttribute('data-agenda', nu)
      statischeAgenda(d, n, data)
    }
  }
  for (const l of d.querySelectorAll('a[href^="/beheer/"]'))
    l.href = '/beheer/?pagina=' + encodeURIComponent(p.pad)
  return d.toString()
}
