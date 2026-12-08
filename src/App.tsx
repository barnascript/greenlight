import { useEffect, useMemo, useRef, useState } from 'react'
import { ControlDetail } from './components/ControlDetail'
import { ControlsTable, Toolbar } from './components/ControlsTable'
import { Overview } from './components/Overview'
import { COMPANY, buildControls } from './data'
import { controlStatus, filterControls, isoDate, parseQuery, sortControls, summarize, toCsv, toQuery, uniqueSorted } from './logic'
import { STATUS_LABEL, type Control, type Filters, type SortKey, type Status, type ViewState } from './types'

type Theme = 'light' | 'dark' | 'system'

function readTheme(): Theme {
  try {
    const t = localStorage.getItem('greenlight-theme')
    return t === 'light' || t === 'dark' ? t : 'system'
  } catch {
    return 'system'
  }
}

interface Props {
  /** Fixed in tests; the real app uses the day it is opened. */
  today?: Date
  controls?: Control[]
}

export default function App(props: Props) {
  const [today] = useState(() => props.today ?? new Date())
  const [controls] = useState(() => props.controls ?? buildControls(today))
  const [view, setView] = useState<ViewState>(() => parseQuery(window.location.search))
  const [theme, setTheme] = useState<Theme>(readTheme)
  const opener = useRef<HTMLElement | null>(null)
  const tableRef = useRef<HTMLElement>(null)

  // The address bar always holds the current view, so any screen can be shared as a link.
  useEffect(() => {
    const q = toQuery(view)
    window.history.replaceState(null, '', q ? `?${q}` : window.location.pathname)
  }, [view])

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme
    try {
      if (theme === 'system') localStorage.removeItem('greenlight-theme')
      else localStorage.setItem('greenlight-theme', theme)
    } catch {
      /* private mode: the choice is just not remembered */
    }
  }, [theme])

  const systems = useMemo(() => uniqueSorted(controls.map((c) => c.system)), [controls])
  const owners = useMemo(() => uniqueSorted(controls.map((c) => c.owner)), [controls])

  // Each status button shows how many controls it would show with the other filters kept.
  const statusCounts = useMemo(() => {
    const s = summarize(filterControls(controls, { ...view.filters, status: 'all' }, today), today)
    return { all: s.total, failing: s.failing, expiring: s.expiring, untested: s.untested, passing: s.passing }
  }, [controls, view.filters, today])

  const rows = useMemo(
    () => sortControls(filterControls(controls, view.filters, today), view.sort, view.dir, today),
    [controls, view.filters, view.sort, view.dir, today],
  )

  const open = controls.find((c) => c.id === view.control) ?? null

  const setFilters = (filters: Filters) => setView((v) => ({ ...v, filters }))
  const onSort = (key: SortKey) =>
    setView((v) => ({
      ...v,
      sort: key,
      dir: v.sort === key ? (v.dir === 'asc' ? 'desc' : 'asc') : key === 'failingFor' ? 'desc' : 'asc',
    }))

  const openControl = (id: string) => {
    opener.current = document.activeElement as HTMLElement | null
    setView((v) => ({ ...v, control: id }))
  }

  const closeControl = () => {
    const id = view.control
    setView((v) => ({ ...v, control: null }))
    // Give focus back to what opened the panel, or to the control's row.
    requestAnimationFrame(() => {
      const back =
        opener.current && opener.current !== document.body && opener.current.isConnected
          ? opener.current
          : document.querySelector<HTMLElement>(`[data-control="${id}"]`)
      back?.focus()
    })
  }

  const pickFromOverview = (patch: Partial<Filters>) => {
    setFilters({ ...view.filters, ...patch })
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    tableRef.current?.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }

  const exportCsv = () => {
    const blob = new Blob([toCsv(rows, today)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `controls-${isoDate(today)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const failingNow = controls.filter((c) => controlStatus(c, today) === 'failing').length

  return (
    <>
      <a href="#controls" className="skip">Skip to the controls table</a>
      <header className="top">
        <div className="brand">
          <svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true">
            <rect x="1" y="1" width="18" height="18" rx="5" className="brand-mark" />
            <path d="M5.5 10.5l3 3 6-7" fill="none" className="brand-tick" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Greenlight</span>
        </div>
        <p className="workspace">
          <span className="sample">Sample data</span>
          <span>
            {COMPANY} · checked {today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        </p>
        <label className="theme">
          <span className="visually-hidden">Colour theme</span>
          <select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
            <option value="system">Theme: system</option>
            <option value="light">Theme: light</option>
            <option value="dark">Theme: dark</option>
          </select>
        </label>
      </header>

      <main>
        <div className="intro">
          <h1>Controls</h1>
          <p>
            {failingNow === 0
              ? 'Every tested control is passing.'
              : `${failingNow} of ${controls.length} controls are failing today. Open one to see what broke, who owns it and how to fix it.`}
          </p>
          <p className="print-only">Report printed {isoDate(today)}. Filters: {describeFilters(view.filters)}.</p>
        </div>

        <Overview
          controls={controls}
          today={today}
          activeFramework={view.filters.framework}
          activeStatus={view.filters.status}
          onFramework={(framework) => pickFromOverview({ framework })}
          onStatus={(status: Status | 'all') => pickFromOverview({ status })}
          onOpen={openControl}
        />

        <section id="controls" ref={tableRef} aria-labelledby="controls-title" className="controls-section" tabIndex={-1}>
          <h2 id="controls-title">All controls</h2>
          <Toolbar
            filters={view.filters}
            onChange={setFilters}
            systems={systems}
            owners={owners}
            statusCounts={statusCounts}
            onExport={exportCsv}
            onPrint={() => window.print()}
          />
          <ControlsTable rows={rows} total={controls.length} today={today} sort={view.sort} dir={view.dir} onSort={onSort} onOpen={openControl} />
        </section>
      </main>

      <footer className="foot">
        <p>
          A demo I built with React and TypeScript. The company, people and results are all made up.{' '}
          <a href="https://github.com/barnascript/greenlight">Source code</a>
        </p>
      </footer>

      {open && <ControlDetail control={open} today={today} onClose={closeControl} />}
    </>
  )
}

function describeFilters(f: Filters): string {
  const parts: string[] = []
  if (f.status !== 'all') parts.push(STATUS_LABEL[f.status])
  if (f.framework !== 'all') parts.push(f.framework)
  if (f.system !== 'all') parts.push(f.system)
  if (f.owner !== 'all') parts.push(f.owner)
  if (f.q.trim()) parts.push(`"${f.q.trim()}"`)
  return parts.length ? parts.join(', ') : 'none'
}
