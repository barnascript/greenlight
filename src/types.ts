export type Status = 'failing' | 'expiring' | 'untested' | 'passing'

export const STATUSES: Status[] = ['failing', 'expiring', 'untested', 'passing']

export const STATUS_LABEL: Record<Status, string> = {
  failing: 'Failing',
  expiring: 'Evidence expiring',
  untested: 'Not tested',
  passing: 'Passing',
}

export type Framework = 'SOC 2' | 'ISO 27001' | 'PCI DSS' | 'GDPR' | 'Ghana DPA'

export const FRAMEWORKS: Framework[] = ['SOC 2', 'ISO 27001', 'PCI DSS', 'GDPR', 'Ghana DPA']

export type DayResult = 'pass' | 'fail' | 'none'

export interface CheckResult {
  resource: string
  passed: boolean
  detail: string
}

export interface Evidence {
  fileName: string
  collectedAt: string
  expiresAt: string
  content: string
}

export interface Control {
  id: string
  name: string
  area: string
  description: string
  system: string
  owner: string
  frequency: 'Hourly' | 'Daily' | 'Quarterly' | 'Yearly'
  frameworks: { framework: Framework; ref: string }[]
  results: CheckResult[]
  /** Oldest first, one entry per day, the last entry is today. */
  history: DayResult[]
  evidence: Evidence | null
  fix: string[]
}

export interface Filters {
  q: string
  status: Status | 'all'
  framework: Framework | 'all'
  system: string
  owner: string
}

export type SortKey = 'status' | 'id' | 'name' | 'system' | 'owner' | 'failingFor'
export type SortDir = 'asc' | 'desc'

export interface ViewState {
  filters: Filters
  sort: SortKey
  dir: SortDir
  control: string | null
}
