import {
  FRAMEWORKS,
  STATUSES,
  STATUS_LABEL,
  type Control,
  type Filters,
  type Framework,
  type SortDir,
  type SortKey,
  type Status,
  type ViewState,
  type DayResult,
} from './types'

/** Evidence that runs out within this many days is shown as "expiring". */
export const EXPIRY_WARNING_DAYS = 14

const DAY = 86_400_000

function utcDay(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

/** Whole days from `from` to `to` (negative when `to` is in the past). */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((utcDay(to) - utcDay(from)) / DAY)
}

export function addDays(d: Date, days: number): Date {
  return new Date(utcDay(d) + days * DAY)
}

export function isoDate(d: Date): string {
  return new Date(utcDay(d)).toISOString().slice(0, 10)
}

export function evidenceDaysLeft(c: Control, today: Date): number | null {
  if (!c.evidence) return null
  return daysBetween(today, new Date(c.evidence.expiresAt))
}

export function controlStatus(c: Control, today: Date): Status {
  if (c.results.length === 0) return 'untested'
  if (c.results.some((r) => !r.passed)) return 'failing'
  const left = evidenceDaysLeft(c, today)
  if (left !== null && left < 0) return 'failing'
  if (left !== null && left <= EXPIRY_WARNING_DAYS) return 'expiring'
  return 'passing'
}

/** Why a control has its status, in one plain sentence. */
export function statusReason(c: Control, today: Date): string {
  const status = controlStatus(c, today)
  const failed = c.results.filter((r) => !r.passed).length
  const left = evidenceDaysLeft(c, today)
  switch (status) {
    case 'untested':
      return 'No integration is connected for this control yet.'
    case 'failing':
      if (failed > 0) return `${failed} of ${c.results.length} checked ${c.results.length === 1 ? 'item' : 'items'} failed.`
      return `The evidence expired ${plural(-(left ?? 0), 'day')} ago.`
    case 'expiring':
      return left === 0 ? 'The evidence expires today.' : `The evidence expires in ${plural(left ?? 0, 'day')}.`
    case 'passing':
      return c.results.length === 1 ? 'The 1 checked item passed.' : `All ${c.results.length} checked items passed.`
  }
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** How many days in a row, up to today, the control has failed. */
export function failingFor(c: Control): number {
  let n = 0
  for (let i = c.history.length - 1; i >= 0 && c.history[i] === 'fail'; i--) n++
  return n
}

export type Summary = Record<Status, number> & { total: number }

export function summarize(controls: Control[], today: Date): Summary {
  const s: Summary = { failing: 0, expiring: 0, untested: 0, passing: 0, total: controls.length }
  for (const c of controls) s[controlStatus(c, today)]++
  return s
}

export interface Readiness extends Summary {
  framework: Framework
  /** Share of the framework's controls that are tested and not failing. */
  percent: number
}

export function frameworkReadiness(controls: Control[], framework: Framework, today: Date): Readiness {
  const inFramework = controls.filter((c) => c.frameworks.some((f) => f.framework === framework))
  const s = summarize(inFramework, today)
  const ready = s.passing + s.expiring
  return { ...s, framework, percent: s.total === 0 ? 0 : Math.floor((ready / s.total) * 100) }
}

export const DEFAULT_FILTERS: Filters = { q: '', status: 'all', framework: 'all', system: 'all', owner: 'all' }

export function filterControls(controls: Control[], f: Filters, today: Date): Control[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean)
  return controls.filter((c) => {
    if (f.status !== 'all' && controlStatus(c, today) !== f.status) return false
    if (f.framework !== 'all' && !c.frameworks.some((x) => x.framework === f.framework)) return false
    if (f.system !== 'all' && c.system !== f.system) return false
    if (f.owner !== 'all' && c.owner !== f.owner) return false
    if (words.length === 0) return true
    const haystack = [c.id, c.name, c.area, c.system, c.owner, ...c.results.map((r) => r.resource)]
      .join(' ')
      .toLowerCase()
    return words.every((w) => haystack.includes(w))
  })
}

const STATUS_ORDER: Record<Status, number> = { failing: 0, expiring: 1, untested: 2, passing: 3 }

export function sortControls(controls: Control[], key: SortKey, dir: SortDir, today: Date): Control[] {
  const sign = dir === 'asc' ? 1 : -1
  const value = (c: Control): string | number => {
    switch (key) {
      case 'status':
        return STATUS_ORDER[controlStatus(c, today)]
      case 'failingFor':
        return failingFor(c)
      default:
        return c[key]
    }
  }
  return [...controls].sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    const cmp =
      typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va).localeCompare(String(vb), 'en', { numeric: true })
    // Ties fall back to the control ID so the order never jumps around.
    return cmp !== 0 ? cmp * sign : a.id.localeCompare(b.id, 'en', { numeric: true })
  })
}

/**
 * One CSV cell. Quotes when needed, and puts a ' in front of text that a
 * spreadsheet would run as a formula (=, +, -, @), so an exported report can
 * never run code on the auditor's computer.
 */
export function csvCell(value: string | number): string {
  let s = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(controls: Control[], today: Date): string {
  const header = ['ID', 'Control', 'Status', 'Reason', 'System', 'Owner', 'Frameworks', 'Failing for (days)', 'Evidence expires']
  const rows = controls.map((c) => [
    c.id,
    c.name,
    STATUS_LABEL[controlStatus(c, today)],
    statusReason(c, today),
    c.system,
    c.owner,
    c.frameworks.map((f) => `${f.framework} ${f.ref}`).join('; '),
    failingFor(c),
    c.evidence?.expiresAt ?? '',
  ])
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

const SORT_KEYS: SortKey[] = ['status', 'id', 'name', 'system', 'owner', 'failingFor']

export const DEFAULT_VIEW: ViewState = { filters: DEFAULT_FILTERS, sort: 'status', dir: 'asc', control: null }

/** Reads the view from the address bar, ignoring anything it does not know. */
export function parseQuery(search: string): ViewState {
  const p = new URLSearchParams(search)
  const pick = <T extends string>(v: string | null, allowed: readonly T[], fallback: T): T =>
    v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : fallback
  return {
    filters: {
      q: p.get('q') ?? '',
      status: pick(p.get('status'), ['all', ...STATUSES] as const, 'all'),
      framework: pick(p.get('framework'), ['all', ...FRAMEWORKS] as const, 'all'),
      system: p.get('system') || 'all',
      owner: p.get('owner') || 'all',
    },
    sort: pick(p.get('sort'), SORT_KEYS, 'status'),
    dir: pick(p.get('dir'), ['asc', 'desc'] as const, 'asc'),
    control: p.get('control'),
  }
}

/** Writes the view to a query string, leaving out anything at its default. */
export function toQuery(v: ViewState): string {
  const p = new URLSearchParams()
  const f = v.filters
  if (f.q.trim()) p.set('q', f.q)
  if (f.status !== 'all') p.set('status', f.status)
  if (f.framework !== 'all') p.set('framework', f.framework)
  if (f.system !== 'all') p.set('system', f.system)
  if (f.owner !== 'all') p.set('owner', f.owner)
  if (v.sort !== DEFAULT_VIEW.sort) p.set('sort', v.sort)
  if (v.dir !== DEFAULT_VIEW.dir) p.set('dir', v.dir)
  if (v.control) p.set('control', v.control)
  return p.toString()
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b))
}

export function historyLabel(history: DayResult[]): string {
  const pass = history.filter((d) => d === 'pass').length
  const fail = history.filter((d) => d === 'fail').length
  if (pass + fail === 0) return `Not tested in the last ${history.length} days`
  return `Last ${history.length} days: passed ${pass}, failed ${fail}`
}
