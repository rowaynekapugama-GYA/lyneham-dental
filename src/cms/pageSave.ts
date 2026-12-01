/**
 * Checks a page (or the footer) sent by the dashboard's page editor before it is saved.
 *
 * Only what the editor can change gets through: the wording, links and photos of existing fields (cleaned),
 * the order and visibility of the page's own sections, the order of repeated items (with copies), the page
 * name and its SEO. The address, the HTML around the wording and everything else is kept from the saved page.
 * Values that did not change are kept exactly as they were, so a save never rewrites untouched wording.
 */
import type { FieldDef, FieldValue, Page, Section, TemplateDef } from '../render/types'
import { cleanAttr, cleanHref, cleanRich, cleanText } from './sanitize'

const PROPS = ['value', 'href', 'src', 'alt', 'srcset', 'media'] as const

function cleanValue(def: FieldDef, next: FieldValue, prev: FieldValue | undefined): FieldValue {
  const out: FieldValue = {}
  const p = prev || {}
  for (const k of PROPS) {
    if (!(k in next) && !(k in p)) continue
    const v = (next as Record<string, unknown>)[k]
    const old = (p as Record<string, unknown>)[k]
    if (v === undefined) { if (old !== undefined) (out as Record<string, unknown>)[k] = old; continue }
    if (v === old) { (out as Record<string, unknown>)[k] = v; continue }
    switch (k) {
      case 'value': out.value = def.type === 'rich' ? cleanRich(String(v)) : cleanText(String(v)); break
      case 'href': out.href = cleanHref(String(v)) || String(old ?? '/'); break
      case 'src': out.src = cleanHref(String(v)) || String(old ?? ''); break
      case 'alt': out.alt = cleanAttr(String(v)); break
      case 'srcset': out.srcset = cleanAttr(String(v)); break
      case 'media': out.media = v === null || v === '' ? undefined : (typeof v === 'number' ? v : String(v)); break
    }
  }
  // a replaced photo drops the original's other sizes, so the new photo is the one shown
  if (out.src !== p.src && p.srcset !== undefined && out.srcset === p.srcset) out.srcset = ''
  if (out.src === p.src && p.srcset !== undefined && next.srcset === undefined) out.srcset = p.srcset
  if (out.media === undefined) delete out.media
  // keep the property order of the saved value
  const ordered: FieldValue = {}
  for (const k of [...Object.keys(p), ...Object.keys(out)] as (keyof FieldValue)[]) if (k in out && !(k in ordered)) (ordered as Record<string, unknown>)[k] = out[k]
  return ordered
}

/** Field keys that belong to one item of a list ("f7", "f8" for item 3). */
export function itemFields(tpl: TemplateDef, lid: string, item: string): string[] {
  const html = tpl.lists?.[lid]?.items[item] || ''
  return [...new Set([...html.matchAll(/\{\{(f\d+)/g)].map((m) => m[1]))]
}

export function cleanFields(defs: Record<string, FieldDef>, next: Record<string, FieldValue>, prev: Record<string, FieldValue>, allowed: Set<string>): Record<string, FieldValue> {
  const out: Record<string, FieldValue> = {}
  for (const key of allowed) {
    const def = defs[key.split('~')[0]]
    if (!def) continue
    const n = next?.[key]
    const p = prev?.[key]
    if (!n && !p) continue
    out[key] = n && typeof n === 'object' ? cleanValue(def, n, p ?? (key.includes('~') ? prev?.[key.split('~')[0]] : undefined)) : (p as FieldValue)
  }
  return out
}

function cleanSection(next: Section, prev: Section, tpl: TemplateDef): Section {
  const lists: Record<string, string[]> = {}
  const allowed = new Set(Object.keys(tpl.fields))
  for (const [lid, list] of Object.entries(tpl.lists || {})) {
    const want = Array.isArray(next.lists?.[lid]) ? next.lists![lid] : prev.lists?.[lid]
    if (!want) continue
    const ids = [...new Set(want.map(String).filter((id) => /^\d+(~\d+)?$/.test(id) && id.split('~')[0] in list.items))].slice(0, 60)
    lists[lid] = ids
    // a removed item's fields stay in the template (they are just not shown); a copy's fields are allowed
    for (const id of ids) if (id.includes('~')) for (const f of itemFields(tpl, lid, id.split('~')[0])) allowed.add(`${f}~${id.split('~')[1]}`)
  }
  const out: Section = { sectionId: prev.sectionId, template: prev.template, before: prev.before, hidden: !!next.hidden, fields: {} }
  const isDefault = (lid: string) => JSON.stringify(lists[lid]) === JSON.stringify(Object.keys(tpl.lists![lid].items))
  const kept = Object.keys(lists).filter((lid) => !isDefault(lid) || prev.lists?.[lid])
  if (kept.length) out.lists = Object.fromEntries(kept.map((lid) => [lid, lists[lid]]))
  out.fields = cleanFields(tpl.fields, next.fields || {}, prev.fields || {}, allowed)
  return out
}

export function cleanPage(next: Partial<Page>, prev: Page, templates: Record<string, TemplateDef>, opts: { isAdmin: boolean; today: string }): { page: Page; changed: boolean } {
  const byId = new Map(prev.sections.map((s) => [s.sectionId, s]))
  const incoming = Array.isArray(next.sections) ? next.sections : prev.sections
  const order = [...new Set(incoming.map((s) => s?.sectionId).filter((id): id is string => !!id && byId.has(id)))]
  for (const s of prev.sections) if (!order.includes(s.sectionId)) order.push(s.sectionId)
  // the page header always stays first
  if (prev.sections[0] && order[0] !== prev.sections[0].sectionId) order.splice(order.indexOf(prev.sections[0].sectionId), 1), order.unshift(prev.sections[0].sectionId)
  const sections = order.map((id, i) => {
    const p = byId.get(id) as Section
    const n = incoming.find((s) => s?.sectionId === id) || p
    const s = cleanSection(n, p, templates[p.template])
    // the white space between sections stays where it was on the page
    s.before = prev.sections[i].before
    // keep the saved key order
    return { sectionId: s.sectionId, template: s.template, before: s.before, hidden: s.hidden, ...(s.lists ? { lists: s.lists } : {}), fields: s.fields } as Section
  })
  const seoIn = (next.seo || {}) as Partial<Page['seo']>
  const seo: Page['seo'] = {
    ...prev.seo,
    metaTitle: typeof seoIn.metaTitle === 'string' ? cleanText(seoIn.metaTitle).replace(/\s+/g, ' ').trim() : prev.seo.metaTitle,
    metaDescription: typeof seoIn.metaDescription === 'string' ? cleanText(seoIn.metaDescription).replace(/\s+/g, ' ').trim() : prev.seo.metaDescription,
    ogImage: typeof seoIn.ogImage === 'string' ? cleanHref(seoIn.ogImage) : prev.seo.ogImage,
    noindex: typeof seoIn.noindex === 'boolean' ? seoIn.noindex : prev.seo.noindex,
  }
  if ('ogImageMedia' in seoIn) {
    if (seoIn.ogImageMedia == null || seoIn.ogImageMedia === '') delete seo.ogImageMedia
    else seo.ogImageMedia = seoIn.ogImageMedia
  }
  if (opts.isAdmin && typeof seoIn.canonical === 'string') seo.canonical = cleanHref(seoIn.canonical)
  const page: Page = { ...prev, title: typeof next.title === 'string' && cleanText(next.title).trim() ? cleanText(next.title).trim() : prev.title, seo, sections }
  const changed = JSON.stringify(page) !== JSON.stringify(prev)
  if (changed && page.route) page.lastmod = opts.today
  return { page, changed }
}

/** The footer's words (its links and layout stay as they are). */
export function cleanFooter(next: Record<string, FieldValue>, prev: Record<string, FieldValue>, defs: Record<string, FieldDef>): Record<string, FieldValue> {
  return cleanFields(defs, next, prev, new Set(Object.keys(prev)))
}
