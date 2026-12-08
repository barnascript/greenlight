import { controlStatus, failingFor, plural, statusReason } from '../logic'
import { FRAMEWORKS, STATUSES, STATUS_LABEL, type Control, type Filters, type SortDir, type SortKey, type Status } from '../types'
import { HistoryStrip, StatusBadge } from './bits'

interface ToolbarProps {
  filters: Filters
  onChange: (f: Filters) => void
  systems: string[]
  owners: string[]
  statusCounts: Record<Status | 'all', number>
  onExport: () => void
  onPrint: () => void
}

export function Toolbar({ filters, onChange, systems, owners, statusCounts, onExport, onPrint }: ToolbarProps) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value })
  const changed = filters.q !== '' || filters.status !== 'all' || filters.framework !== 'all' || filters.system !== 'all' || filters.owner !== 'all'

  return (
    <div className="toolbar">
      <div className="toolbar-row">
        <label className="search">
          <span className="visually-hidden">Search controls</span>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            placeholder="Search controls, systems, people, accounts"
            value={filters.q}
            onChange={(e) => set('q', e.target.value)}
          />
        </label>
        <div className="actions">
          <button type="button" className="btn" onClick={onExport}>Download CSV</button>
          <button type="button" className="btn" onClick={onPrint}>Print report</button>
        </div>
      </div>

      <div className="toolbar-row">
        <div className="segmented" role="group" aria-label="Filter by status">
          {(['all', ...STATUSES] as const).map((s) => (
            <button key={s} type="button" aria-pressed={filters.status === s} onClick={() => set('status', s)}>
              {s === 'all' ? 'All' : STATUS_LABEL[s]} <span className="count">{statusCounts[s]}</span>
            </button>
          ))}
        </div>

        <div className="selects">
          <Select label="Framework" value={filters.framework} options={FRAMEWORKS} onChange={(v) => set('framework', v as Filters['framework'])} />
          <Select label="System" value={filters.system} options={systems} onChange={(v) => set('system', v)} />
          <Select label="Owner" value={filters.owner} options={owners} onChange={(v) => set('owner', v)} />
          {changed && (
            <button type="button" className="btn btn-quiet" onClick={() => onChange({ q: '', status: 'all', framework: 'all', system: 'all', owner: 'all' })}>
              Clear filters
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (v: string) => void }) {
  return (
    <label className="select">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="all">All</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </label>
  )
}

interface TableProps {
  rows: Control[]
  total: number
  today: Date
  sort: SortKey
  dir: SortDir
  onSort: (key: SortKey) => void
  onOpen: (id: string) => void
}

const COLUMNS: { key: SortKey | null; label: string; className?: string }[] = [
  { key: 'status', label: 'Status' },
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Control' },
  { key: 'system', label: 'System', className: 'hide-sm' },
  { key: 'owner', label: 'Owner', className: 'hide-sm' },
  { key: null, label: 'Frameworks', className: 'hide-md' },
  { key: 'failingFor', label: 'Last 30 days' },
]

export function ControlsTable({ rows, total, today, sort, dir, onSort, onOpen }: TableProps) {
  return (
    <>
      <p className="result-count" role="status">
        Showing {rows.length} of {plural(total, 'control')}
      </p>
      <div className="table-wrap">
        <table className="controls">
          <caption className="visually-hidden">Controls, with their status and the last 30 days of results. Column headers sort the table.</caption>
          <thead>
            <tr>
              {COLUMNS.map((col) => {
                const active = col.key === sort
                return (
                  <th
                    key={col.label}
                    scope="col"
                    className={col.className}
                    aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {col.key ? (
                      <button type="button" className="sort" onClick={() => onSort(col.key as SortKey)}>
                        {col.label}
                        <span className="sort-arrow" aria-hidden="true">{active ? (dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length} className="empty">
                  No controls match these filters.
                </td>
              </tr>
            )}
            {rows.map((c) => {
              const status = controlStatus(c, today)
              const days = failingFor(c)
              return (
                <tr key={c.id} className={`row-${status}`} onClick={() => onOpen(c.id)}>
                  <td><StatusBadge status={status} /></td>
                  <td className="mono">{c.id}</td>
                  <td className="name-cell">
                    <button type="button" className="row-open" data-control={c.id} onClick={(e) => { e.stopPropagation(); onOpen(c.id) }}>
                      {c.name}
                    </button>
                    <span className="reason">{statusReason(c, today)}</span>
                  </td>
                  <td className="hide-sm">{c.system}</td>
                  <td className="hide-sm">{c.owner}</td>
                  <td className="hide-md">
                    <ul className="chips">
                      {c.frameworks.map((f) => (
                        <li key={f.framework} className="chip">{f.framework}</li>
                      ))}
                    </ul>
                  </td>
                  <td className="history-cell">
                    <HistoryStrip history={c.history} />
                    {days > 0 && <span className="streak">failing {plural(days, 'day')}</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
