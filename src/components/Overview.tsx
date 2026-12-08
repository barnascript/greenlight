import { controlStatus, failingFor, frameworkReadiness, plural, summarize } from '../logic'
import { FRAMEWORKS, type Control, type Framework, type Status } from '../types'
import { StatusBadge } from './bits'

interface Props {
  controls: Control[]
  today: Date
  activeFramework: Framework | 'all'
  activeStatus: Status | 'all'
  onFramework: (f: Framework | 'all') => void
  onStatus: (s: Status | 'all') => void
  onOpen: (id: string) => void
}

export function Overview({ controls, today, activeFramework, activeStatus, onFramework, onStatus, onOpen }: Props) {
  const s = summarize(controls, today)
  const worst = controls
    .filter((c) => controlStatus(c, today) === 'failing')
    .sort((a, b) => failingFor(b) - failingFor(a) || a.id.localeCompare(b.id))
    .slice(0, 5)

  const tiles: { status: Status; hint: string }[] = [
    { status: 'failing', hint: 'need a fix now' },
    { status: 'expiring', hint: 'evidence runs out within 14 days' },
    { status: 'untested', hint: 'no integration connected' },
    { status: 'passing', hint: `${s.total ? Math.floor((s.passing / s.total) * 100) : 0}% of all controls` },
  ]

  return (
    <section aria-labelledby="overview-title" className="overview">
      <h2 id="overview-title" className="visually-hidden">Overview</h2>

      <div className="tiles">
        {tiles.map((t) => (
          <button
            key={t.status}
            type="button"
            className={`tile tile-${t.status}`}
            aria-pressed={activeStatus === t.status}
            onClick={() => onStatus(activeStatus === t.status ? 'all' : t.status)}
          >
            <StatusBadge status={t.status} />
            <span className="tile-value">{s[t.status]}</span>
            <span className="tile-hint">{t.hint}</span>
          </button>
        ))}
      </div>

      <div className="overview-grid">
        <div className="panel">
          <h3>Framework readiness</h3>
          <p className="panel-note">One control often counts for several frameworks, so fixing it once helps each of them.</p>
          <ul className="frameworks">
            {FRAMEWORKS.map((f) => {
              const r = frameworkReadiness(controls, f, today)
              const active = activeFramework === f
              return (
                <li key={f}>
                  <button type="button" className="fw" aria-pressed={active} onClick={() => onFramework(active ? 'all' : f)}>
                    <span className="fw-name">{f}</span>
                    <span className="fw-pct">{r.percent}%</span>
                    <span
                      className="bar"
                      role="img"
                      aria-label={`${r.passing + r.expiring} of ${r.total} controls ready, ${r.failing} failing, ${r.untested} not tested`}
                    >
                      {(['passing', 'expiring', 'failing', 'untested'] as const)
                        .filter((k) => r[k] > 0)
                        .map((k) => (
                          <span key={k} className={`bar-seg bar-${k}`} style={{ width: `${(r[k] / r.total) * 100}%` }} />
                        ))}
                    </span>
                    <span className="fw-meta">
                      {r.failing > 0 ? `${r.failing} failing` : 'nothing failing'} · {plural(r.total, 'control')}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="panel">
          <h3>Failing the longest</h3>
          <p className="panel-note">Start here. These have been failing for the most days in a row.</p>
          {worst.length === 0 ? (
            <p className="empty">Nothing is failing. Good work.</p>
          ) : (
            <ol className="worst">
              {worst.map((c) => (
                <li key={c.id}>
                  <button type="button" className="linkish" onClick={() => onOpen(c.id)}>
                    <span className="mono">{c.id}</span> {c.name}
                  </button>
                  <span className="worst-meta">
                    {plural(failingFor(c), 'day')} · {c.system} · {c.owner}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  )
}
