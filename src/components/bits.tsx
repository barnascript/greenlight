import { historyLabel } from '../logic'
import { STATUS_LABEL, type DayResult, type Status } from '../types'

const ICON: Record<Status, string> = {
  failing: 'M4 4l8 8M12 4l-8 8',
  expiring: 'M8 4v5M8 11.5v.5',
  untested: 'M4 8h8',
  passing: 'M3.5 8.5l3 3 6-7',
}

/** Status is always shown as an icon and words, never colour alone. */
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`badge badge-${status}`}>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
        <path d={ICON[status]} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {STATUS_LABEL[status]}
    </span>
  )
}

/** One small block per day, oldest on the left. */
export function HistoryStrip({ history, cell = 5, gap = 1.5, height = 14 }: { history: DayResult[]; cell?: number; gap?: number; height?: number }) {
  const width = history.length * (cell + gap) - gap
  return (
    <svg className="strip" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={historyLabel(history)}>
      {history.map((d, i) => (
        <rect key={i} className={`day day-${d}`} x={i * (cell + gap)} y={d === 'fail' ? 0 : height * 0.25} width={cell} height={d === 'fail' ? height : height * 0.75} rx={1} />
      ))}
    </svg>
  )
}
