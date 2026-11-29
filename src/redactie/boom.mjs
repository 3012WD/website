export function el(tag, tekst) {
  const n = document.createElement(tag)
  if (tekst !== undefined) n.textContent = tekst
  return n
}
export function knop(tekst, klik) {
  const k = el('button', tekst)
  k.type = 'button'
  k.onclick = klik
  return k
}
export function dialoog(titel, teken) {
  const d = el('dialog'),
    h = el('h2', titel)
  d.setAttribute('aria-label', titel)
  d.append(h)
  document.body.append(d)
  return new Promise((resolve) => {
    let resultaat = null
    const klaar = (v) => {
      resultaat = v
      d.close()
    }
    d.onclose = () => {
      d.remove()
      resolve(resultaat)
    }
    teken(d, klaar)
    d.showModal()
  })
}
export function veld(form, naam, waarde = '', type = 'text', keuzen = []) {
  const l = el('label', naam),
    i = el(
      type === 'select' ? 'select' : type === 'textarea' ? 'textarea' : 'input',
    )
  if (i.localName === 'input') i.type = type
  if (type === 'select')
    for (const [v, t] of keuzen) {
      const optie = el('option', t)
      optie.value = v
      i.append(optie)
    }
  if (type === 'checkbox') i.checked = !!waarde
  else i.value = waarde ?? ''
  l.append(i)
  form.append(l)
  return i
}
export function voet(form, klaar, tekst = 'Toepassen') {
  const f = el('footer')
  const ok = el('button', tekst)
  ok.type = 'submit'
  ok.className = 'primair'
  f.append(
    ok,
    knop('Annuleren', () => klaar(null)),
  )
  form.append(f)
}
export function wijzigBoom(structuur) {
  const lijst = structuredClone(structuur.paginas)
  return dialoog('Pagina’s en menu’s', (d, klaar) => {
    const zoeken = veld(d, 'Zoek een pagina')
    const vak = el('div')
    vak.className = 'boomlijst'
    d.append(vak)
    let sleep = null
    function onder(p, id) {
      let k = p
      while (k) {
        if (k.id === id) return true
        k = lijst.find((v) => v.id === k.ouder)
      }
      return false
    }
    async function wijzig(p, nieuw = false) {
      const v = await dialoog(
        nieuw ? 'Pagina toevoegen' : 'Pagina-instellingen',
        (dlg, af) => {
          const f = el('form')
          dlg.append(f)
          const t = veld(f, 'Titel', p.titel)
          t.required = true
          const pad = p.pad !== null ? veld(f, 'Webadres', p.pad) : null
          if (pad) {
            pad.required = true
            pad.pattern = '/(?:[a-z0-9][a-z0-9-]*/)*'
            pad.disabled = p.bron === '/'
          }
          const ouder = veld(
            f,
            'Bovenliggende pagina',
            p.ouder || '',
            'select',
            [
              ['', 'Bovenaan'],
              ...lijst
                .filter((x) => !onder(x, p.id))
                .map((x) => [x.id, x.titel]),
            ],
          )
          const staat = veld(f, 'Publicatie', p.status, 'select', [
            ['concept', 'Concept'],
            ['openbaar', 'Openbaar'],
            ['intern', 'Uitsluitend intern'],
          ])
          staat.disabled =
            p.bron === '/' || p.bron?.startsWith('/intern-archief/')
          const zicht = veld(f, 'Tonen in menu', p.menu, 'checkbox')
          if (p.bron?.startsWith('/intern-archief/')) {
            zicht.disabled = true
            if (pad) pad.disabled = true
          }
          voet(f, af)
          f.onsubmit = (e) => {
            e.preventDefault()
            if (
              pad &&
              lijst.some((k) => k.id !== p.id && k.pad === pad.value)
            ) {
              pad.setCustomValidity('Dit webadres bestaat al.')
              pad.reportValidity()
              pad.oninput = () => pad.setCustomValidity('')
              return
            }
            af({
              ...p,
              titel: t.value.trim(),
              ouder: ouder.value || null,
              pad: pad?.value ?? null,
              status: staat.value,
              menu: zicht.checked,
            })
          }
        },
      )
      if (v) {
        if (nieuw) lijst.push(v)
        else Object.assign(p, v)
        toon()
      }
    }
    function toon() {
      vak.replaceChildren()
      const zoek = zoeken.value.toLowerCase()
      function tak(parent, niveau) {
        for (const p of lijst.filter((p) => p.ouder === parent)) {
          if (
            !zoek ||
            p.titel.toLowerCase().includes(zoek) ||
            p.pad?.includes(zoek)
          ) {
            const rij = el('div')
            rij.className = 'boomrij'
            rij.style.paddingLeft = 0.3 + Math.min(niveau, 6) * 1.1 + 'rem'
            rij.draggable = true
            rij.append(
              knop(p.titel, () => wijzig(p)),
              el('small', p.status + (p.menu ? ' · in menu' : '')),
            )
            rij.ondragstart = (e) => {
              e.stopPropagation()
              sleep = p.id
              e.dataTransfer.setData('text/plain', p.id)
            }
            rij.ondragover = (e) => {
              if (sleep && sleep !== p.id) {
                e.preventDefault()
                rij.dataset.over = ''
              }
            }
            rij.ondragleave = () => delete rij.dataset.over
            rij.ondrop = (e) => {
              e.preventDefault()
              delete rij.dataset.over
              const bron = lijst.find((v) => v.id === sleep)
              if (!bron || bron.bron === '/' || onder(p, bron.id)) return
              lijst.splice(lijst.indexOf(bron), 1)
              bron.ouder = p.ouder
              lijst.splice(lijst.indexOf(p), 0, bron)
              sleep = null
              toon()
            }
            vak.append(rij)
          }
          tak(p.id, niveau + 1)
        }
      }
      tak(null, 0)
    }
    zoeken.oninput = toon
    toon()
    const acties = el('footer')
    acties.append(
      knop('Pagina toevoegen', () =>
        wijzig(
          {
            id: crypto.randomUUID(),
            bron: null,
            pad: '/nieuwe-pagina/',
            titel: 'Nieuwe pagina',
            ouder: null,
            status: 'concept',
            menu: false,
          },
          true,
        ),
      ),
      knop('Toepassen', () => klaar({ ...structuur, paginas: lijst })),
      knop('Sluiten', () => klaar(null)),
    )
    d.append(acties)
  })
}
