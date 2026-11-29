import { z } from 'zod'

export const paginaPad = /^\/(?:[a-z0-9][a-z0-9-]*\/)*$/
const sleutel = z.string().regex(/^[a-z][a-z0-9-]{0,90}$/)
const tekst = z.string().max(24000)
const titel = z.string().trim().min(1).max(180)
export const beeldSchema = z
  .object({
    bestand: z
      .string()
      .regex(
        /^\/(?:media|illustraties|affiches)\/(?:[\w-]+\/)*[\w.-]+\.(?:webp|png|jpe?g|avif)(?:\?v=[\w-]+)?$/i,
      ),
    alt: z.string().max(600),
    bijschrift: z.string().max(1500).default(''),
    uitsnede: z
      .enum(['midden', 'boven', 'onder', 'links', 'rechts'])
      .default('midden'),
  })
  .strict()
const bestemming = z
  .string()
  .max(2000)
  .refine(
    (v) =>
      /^\/(?!\/)[a-z0-9/#?&=.%_-]*$/i.test(v) ||
      /^https?:\/\/[^\\\s]+$/i.test(v) ||
      /^mailto:[^\\\s]+$/i.test(v),
  )
const nieuw = z
  .object({
    type: z.enum(['tekst', 'beeld', 'kaart', 'affiche', 'galerij', 'kolommen']),
    titel: tekst,
    tekst,
    link: bestemming.optional(),
    beelden: z.array(beeldSchema).max(48),
    kolommen: z.enum(['twee', 'drie']).default('twee'),
  })
  .strict()
const activiteit = z
  .object({
    titel,
    datum: z.iso.date(),
    aanvang: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    locatie: titel,
    intro: tekst,
  })
  .strict()
const velden = {
  teksten: z.record(sleutel, tekst),
  beelden: z.record(sleutel, beeldSchema),
  links: z.record(sleutel, bestemming),
  volgorde: z.record(
    sleutel,
    z
      .array(sleutel)
      .max(600)
      .refine((a) => new Set(a).size === a.length),
  ),
  nieuw: z.record(z.string().regex(/^nieuw-[a-z0-9-]{1,72}$/), nieuw),
}
export const paginaSchema = z
  .object({ ...velden, activiteit: activiteit.optional() })
  .strict()
export function leeg() {
  return { teksten: {}, beelden: {}, links: {}, volgorde: {}, nieuw: {} }
}
const item = z
  .object({
    id: z.string().max(260),
    titel,
    pad: z.string().regex(paginaPad).nullable(),
    ouder: z.string().max(260).nullable(),
    menu: z.boolean(),
    status: z.enum(['openbaar', 'concept', 'intern']),
    bron: z.string().regex(paginaPad).nullable(),
  })
  .strict()
export const structuurSchema = z
  .object({ paginas: z.array(item).max(2500), globaal: paginaSchema })
  .strict()
  .superRefine((v, ctx) => {
    const regels = new Map(v.paginas.map((p) => [p.id, p])),
      paden = v.paginas.filter((p) => p.pad).map((p) => p.pad)
    function fout(message) {
      ctx.addIssue({ code: 'custom', message })
    }
    if (
      regels.size !== v.paginas.length ||
      new Set(paden).size !== paden.length
    )
      fout('Dubbele pagina of webadres.')
    const start = v.paginas.find((p) => p.bron === '/')
    if (
      !start ||
      start.pad !== '/' ||
      start.status !== 'openbaar' ||
      start.ouder
    )
      fout('De startpagina moet openbaar zijn op /.')
    for (const p of v.paginas) {
      if (!p.id || /^(?:__proto__|constructor|prototype)$/.test(p.id))
        fout('Ongeldige pagina.')
      if (
        p.pad &&
        /^\/(?:beheer|_astro|_redactie|api|media|illustraties|affiches|letters|documenten)(?:\/|$)/.test(
          p.pad,
        )
      )
        fout('Dit webadres is gereserveerd.')
      const gezien = new Set([p.id])
      let ouder = p.ouder
      while (ouder !== null) {
        if (gezien.has(ouder) || !regels.has(ouder)) {
          fout('De paginaboom bevat een ongeldige bovenliggende pagina.')
          break
        }
        gezien.add(ouder)
        ouder = regels.get(ouder).ouder
      }
    }
  })
export function controleerStructuur(waarde, basis) {
  const s = structuurSchema.parse(waarde)
  const vast = new Map(basis.map((p) => [p.id, p.bron]))
  if (
    basis.some(
      (p) => !s.paginas.some((k) => k.id === p.id && k.bron === p.bron),
    ) ||
    s.paginas.some((p) => p.bron !== null && vast.get(p.id) !== p.bron)
  )
    throw Error('Een bestaande bronpagina ontbreekt of werd vervangen.')
  for (const b of basis.filter((p) => p.bron?.startsWith('/intern-archief/'))) {
    const p = s.paginas.find((v) => v.id === b.id)
    if (p.status !== 'intern' || p.pad !== b.pad || p.menu)
      throw Error('Archiefbronnen blijven intern.')
  }
  if (
    s.paginas.some(
      (p) =>
        p.pad?.startsWith('/intern-archief/') &&
        !p.bron?.startsWith('/intern-archief/'),
    )
  )
    throw Error('Dit webadres is gereserveerd voor het archief.')
  return s
}
