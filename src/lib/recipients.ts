/**
 * Who gets the enquiry emails (v2.0.2). To and CC are each worked out in the same order:
 *
 *   1. Site Settings (GYA only): Enquiry recipients / Enquiry copies (CC)
 *   2. the variables ENQUIRY_TO / ENQUIRY_CC (comma separated)
 *   3. the built-in defaults below
 *
 * The first of these with at least one valid address wins. Invalid addresses are skipped, duplicates are
 * dropped, and any CC address that is already in To is taken out of CC, so nobody gets two copies.
 */

export const DEFAULT_TO = ['admin@lynehamdentalcare.com.au']
export const DEFAULT_CC = ['rowayne@gyaclients.com']

const EMAIL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/

export const validEmail = (s: string) => s.length <= 254 && EMAIL.test(s)

/** A comma separated list: its valid addresses (no duplicates, any capitals), and how many were skipped. */
export function parseList(raw: unknown): { valid: string[]; skipped: number } {
  const seen = new Set<string>()
  const valid: string[] = []
  let skipped = 0
  for (const part of String(raw ?? '').split(/[,;]/)) {
    const a = part.trim()
    if (!a) continue
    if (!validEmail(a)) { skipped++; continue }
    if (seen.has(a.toLowerCase())) continue
    seen.add(a.toLowerCase())
    valid.push(a)
  }
  return { valid, skipped }
}

export interface RecipientSources {
  settingsTo?: string | null
  settingsCc?: string | null
  envTo?: string | null
  envCc?: string | null
}

export interface Recipients {
  to: string[]
  cc: string[]
  /** where each list came from, for the logs (never the addresses) */
  toFrom: 'settings' | 'variable' | 'default'
  ccFrom: 'settings' | 'variable' | 'default'
  skipped: number
}

function pick(settings: unknown, env: unknown, fallback: string[]) {
  const s = parseList(settings)
  const e = parseList(env)
  if (s.valid.length) return { list: s.valid, from: 'settings' as const, skipped: s.skipped + e.skipped }
  if (e.valid.length) return { list: e.valid, from: 'variable' as const, skipped: s.skipped + e.skipped }
  return { list: [...fallback], from: 'default' as const, skipped: s.skipped + e.skipped }
}

export function resolveRecipients(src: RecipientSources): Recipients {
  const to = pick(src.settingsTo, src.envTo, DEFAULT_TO)
  const cc = pick(src.settingsCc, src.envCc, DEFAULT_CC)
  const inTo = new Set(to.list.map((a) => a.toLowerCase()))
  return {
    to: to.list,
    cc: cc.list.filter((a) => !inTo.has(a.toLowerCase())),
    toFrom: to.from,
    ccFrom: cc.from,
    skipped: to.skipped + cc.skipped,
  }
}
