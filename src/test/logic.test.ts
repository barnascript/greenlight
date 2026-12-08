import { describe, expect, it } from 'vitest'
import { buildControls } from '../data'
import {
  DEFAULT_VIEW,
  addDays,
  controlStatus,
  csvCell,
  failingFor,
  filterControls,
  frameworkReadiness,
  isoDate,
  parseQuery,
  sha256Hex,
  sortControls,
  statusReason,
  summarize,
  toCsv,
  toQuery,
} from '../logic'
import type { Control } from '../types'

const TODAY = new Date('2026-12-08T09:00:00Z')

function control(patch: Partial<Control> = {}): Control {
  return {
    id: 'T-01',
    name: 'Test control',
    area: 'Access',
    description: '',
    system: 'AWS',
    owner: 'Ama Mensah',
    frequency: 'Daily',
    frameworks: [{ framework: 'SOC 2', ref: 'CC6.1' }],
    results: [{ resource: 'prod', passed: true, detail: 'ok' }],
    history: ['pass', 'pass', 'pass'],
    evidence: { fileName: 'e.json', collectedAt: '2026-12-08', expiresAt: isoDate(addDays(TODAY, 60)), content: '{}' },
    fix: [],
    ...patch,
  }
}

describe('controlStatus', () => {
  it('is failing when any checked item fails', () => {
    const c = control({ results: [{ resource: 'a', passed: true, detail: '' }, { resource: 'b', passed: false, detail: '' }] })
    expect(controlStatus(c, TODAY)).toBe('failing')
    expect(statusReason(c, TODAY)).toBe('1 of 2 checked items failed.')
  })

  it('is not tested when nothing is connected', () => {
    expect(controlStatus(control({ results: [], evidence: null }), TODAY)).toBe('untested')
  })

  it('warns 14 days before evidence expires, and not 15', () => {
    const ev = (days: number) => ({ fileName: 'e', collectedAt: '2026-01-01', expiresAt: isoDate(addDays(TODAY, days)), content: '' })
    expect(controlStatus(control({ evidence: ev(15) }), TODAY)).toBe('passing')
    expect(controlStatus(control({ evidence: ev(14) }), TODAY)).toBe('expiring')
    expect(controlStatus(control({ evidence: ev(0) }), TODAY)).toBe('expiring')
    expect(statusReason(control({ evidence: ev(0) }), TODAY)).toBe('The evidence expires today.')
  })

  it('fails once the evidence has expired, even if every check passed', () => {
    const c = control({ evidence: { fileName: 'e', collectedAt: '2025-01-01', expiresAt: isoDate(addDays(TODAY, -1)), content: '' } })
    expect(controlStatus(c, TODAY)).toBe('failing')
    expect(statusReason(c, TODAY)).toBe('The evidence expired 1 day ago.')
  })
})

describe('failingFor', () => {
  it('counts failing days in a row up to today only', () => {
    expect(failingFor(control({ history: ['fail', 'pass', 'fail', 'fail'] }))).toBe(2)
    expect(failingFor(control({ history: ['fail', 'fail', 'pass'] }))).toBe(0)
  })
})

describe('frameworkReadiness', () => {
  it('counts only controls mapped to the framework and rounds down', () => {
    const list = [
      control({ id: 'A' }),
      control({ id: 'B', results: [{ resource: 'x', passed: false, detail: '' }] }),
      control({ id: 'C' }),
      control({ id: 'D', frameworks: [{ framework: 'GDPR', ref: 'Art. 32' }] }),
    ]
    const r = frameworkReadiness(list, 'SOC 2', TODAY)
    expect(r.total).toBe(3)
    expect(r.failing).toBe(1)
    // 2 of 3 is 66.6%, shown as 66 so a framework never looks readier than it is.
    expect(r.percent).toBe(66)
  })
})

describe('filterControls', () => {
  const list = [
    control({ id: 'AC-01', name: 'MFA for staff', system: 'Google Workspace', results: [{ resource: 'esi@x', passed: false, detail: '' }] }),
    control({ id: 'DP-01', name: 'Buckets encrypted', frameworks: [{ framework: 'PCI DSS', ref: '3.5.1' }] }),
  ]

  it('matches every search word, in any field, ignoring case', () => {
    expect(filterControls(list, { ...DEFAULT_VIEW.filters, q: 'mfa GOOGLE' }, TODAY).map((c) => c.id)).toEqual(['AC-01'])
    expect(filterControls(list, { ...DEFAULT_VIEW.filters, q: 'esi@' }, TODAY).map((c) => c.id)).toEqual(['AC-01'])
    expect(filterControls(list, { ...DEFAULT_VIEW.filters, q: 'mfa buckets' }, TODAY)).toEqual([])
  })

  it('combines status and framework filters', () => {
    expect(filterControls(list, { ...DEFAULT_VIEW.filters, status: 'failing' }, TODAY).map((c) => c.id)).toEqual(['AC-01'])
    expect(filterControls(list, { ...DEFAULT_VIEW.filters, framework: 'PCI DSS', status: 'failing' }, TODAY)).toEqual([])
  })
})

describe('sortControls', () => {
  it('puts failing first and breaks ties by ID in natural order', () => {
    const list = [
      control({ id: 'X-10' }),
      control({ id: 'X-2' }),
      control({ id: 'X-1', results: [{ resource: 'a', passed: false, detail: '' }] }),
    ]
    expect(sortControls(list, 'status', 'asc', TODAY).map((c) => c.id)).toEqual(['X-1', 'X-2', 'X-10'])
    expect(sortControls(list, 'status', 'desc', TODAY).map((c) => c.id)).toEqual(['X-2', 'X-10', 'X-1'])
  })

  it('does not change the list it was given', () => {
    const list = [control({ id: 'B' }), control({ id: 'A' })]
    sortControls(list, 'id', 'asc', TODAY)
    expect(list.map((c) => c.id)).toEqual(['B', 'A'])
  })
})

describe('CSV export', () => {
  it('quotes commas, quotes and new lines', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('two\nlines')).toBe('"two\nlines"')
    expect(csvCell(3)).toBe('3')
  })

  it('stops a spreadsheet from running text as a formula', () => {
    expect(csvCell('=HYPERLINK("http://bad")')).toBe(`"'=HYPERLINK(""http://bad"")"`)
    expect(csvCell('+1')).toBe("'+1")
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
  })

  it('writes a header and one row per control', () => {
    const lines = toCsv([control()], TODAY).trim().split('\r\n')
    expect(lines[0]).toBe('ID,Control,Status,Reason,System,Owner,Frameworks,Failing for (days),Evidence expires')
    expect(lines[1]).toContain('T-01,Test control,Passing,The 1 checked item passed.,AWS,Ama Mensah,SOC 2 CC6.1,0,2027-02-06')
  })
})

describe('address bar', () => {
  it('round-trips a view', () => {
    const view = { filters: { q: 'mfa', status: 'failing' as const, framework: 'ISO 27001' as const, system: 'AWS', owner: 'all' }, sort: 'name' as const, dir: 'desc' as const, control: 'AC-01' }
    expect(parseQuery(toQuery(view))).toEqual(view)
  })

  it('leaves defaults out and ignores values it does not know', () => {
    expect(toQuery(DEFAULT_VIEW)).toBe('')
    expect(parseQuery('?status=broken&sort=evil&dir=up&framework=SOC%203')).toEqual(DEFAULT_VIEW)
  })
})

describe('sha256Hex', () => {
  it('matches the standard test vector', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('sample data', () => {
  const controls = buildControls(TODAY)

  it('has unique IDs and 30 days of history for every control', () => {
    expect(new Set(controls.map((c) => c.id)).size).toBe(controls.length)
    for (const c of controls) expect(c.history).toHaveLength(30)
  })

  it('agrees with itself: today in the history matches the current result', () => {
    for (const c of controls) {
      const failingNow = controlStatus(c, TODAY) === 'failing'
      expect(c.history[c.history.length - 1] === 'fail').toBe(failingNow)
      // A failing control has a streak, and the streak never runs past the history.
      if (failingNow) expect(failingFor(c)).toBeGreaterThan(0)
    }
  })

  it('has a mix of every status, so each screen state shows up', () => {
    const s = summarize(controls, TODAY)
    expect(s.failing).toBeGreaterThan(0)
    expect(s.expiring).toBeGreaterThan(0)
    expect(s.untested).toBeGreaterThan(0)
    expect(s.passing).toBeGreaterThan(s.failing)
  })

  it('is the same on every load', () => {
    expect(buildControls(TODAY)).toEqual(controls)
  })
})
