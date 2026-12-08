import { useEffect, useRef, useState } from 'react'
import { controlStatus, evidenceDaysLeft, failingFor, plural, sha256Hex, statusReason } from '../logic'
import type { Control } from '../types'
import { HistoryStrip, StatusBadge } from './bits'

interface Props {
  control: Control
  today: Date
  onClose: () => void
}

type Verify = { state: 'idle' } | { state: 'working' } | { state: 'done'; match: boolean; hash: string }

export function ControlDetail({ control: c, today, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [savedHash, setSavedHash] = useState<string | null>(null)
  const [content, setContent] = useState(c.evidence?.content ?? '')
  const [verify, setVerify] = useState<Verify>({ state: 'idle' })
  const [copied, setCopied] = useState(false)

  const status = controlStatus(c, today)
  const failed = c.results.filter((r) => !r.passed)
  const passed = c.results.filter((r) => r.passed)
  const left = evidenceDaysLeft(c, today)
  const tampered = content !== (c.evidence?.content ?? '')

  // The hash is worked out once when the evidence is opened, the same way
  // it would be saved at collection time.
  useEffect(() => {
    let live = true
    setContent(c.evidence?.content ?? '')
    setVerify({ state: 'idle' })
    setSavedHash(null)
    if (c.evidence) sha256Hex(c.evidence.content).then((h) => live && setSavedHash(h))
    return () => {
      live = false
    }
  }, [c])

  useEffect(() => {
    closeBtn.current?.focus()
  }, [c.id])

  // Keep keyboard focus inside the panel while it is open.
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !panel.current) return
    const focusable = panel.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], textarea, [tabindex]:not([tabindex="-1"])')
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  async function runVerify() {
    setVerify({ state: 'working' })
    const hash = await sha256Hex(content)
    setVerify({ state: 'done', match: hash === savedHash, hash })
  }

  function tamper() {
    // Flip one "passed": false to true, which is the change someone would want to make.
    const next = content.includes('"passed": false') ? content.replace('"passed": false', '"passed": true') : content.replace('"passed": true', '"passed": false')
    setContent(next)
    setVerify({ state: 'idle' })
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className="drawer" role="dialog" aria-modal="true" aria-labelledby="detail-title" onKeyDown={onKeyDown}>
        <div className="drawer-head">
          <div>
            <p className="eyebrow">
              <span className="mono">{c.id}</span> · {c.area} · checked {c.frequency.toLowerCase()}
            </p>
            <h2 id="detail-title">{c.name}</h2>
          </div>
          <button ref={closeBtn} type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="drawer-body">
          <div className={`callout callout-${status}`}>
            <StatusBadge status={status} />
            <p>
              {statusReason(c, today)}
              {failingFor(c) > 0 && ` Failing for ${plural(failingFor(c), 'day')} in a row.`}
            </p>
          </div>

          <p>{c.description}</p>

          <dl className="facts">
            <div><dt>System</dt><dd>{c.system}</dd></div>
            <div><dt>Owner</dt><dd>{c.owner}</dd></div>
            <div><dt>Frameworks</dt><dd>{c.frameworks.map((f) => `${f.framework} ${f.ref}`).join(', ')}</dd></div>
          </dl>

          <h3>Last 30 days</h3>
          <HistoryStrip history={c.history} cell={9} gap={3} height={22} />

          {failed.length > 0 && (
            <>
              <h3>What failed</h3>
              <ul className="results">
                {failed.map((r) => (
                  <li key={r.resource} className="result result-fail">
                    <StatusBadge status="failing" />
                    <div>
                      <strong>{r.resource}</strong>
                      <p>{r.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <h3>How to fix it</h3>
              <ol className="fix">
                {c.fix.map((step) => <li key={step}>{step}</li>)}
              </ol>
            </>
          )}

          {status === 'untested' && (
            <>
              <h3>How to start checking it</h3>
              <ol className="fix">
                {c.fix.map((step) => <li key={step}>{step}</li>)}
              </ol>
            </>
          )}

          {passed.length > 0 && (
            <details className="passed" open={failed.length === 0}>
              <summary>{plural(passed.length, 'item')} passed</summary>
              <ul className="results">
                {passed.map((r) => (
                  <li key={r.resource} className="result">
                    <StatusBadge status="passing" />
                    <div>
                      <strong>{r.resource}</strong>
                      <p>{r.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {c.evidence && (
            <section className="evidence" aria-labelledby="evidence-title">
              <h3 id="evidence-title">Evidence</h3>
              <dl className="facts">
                <div><dt>File</dt><dd className="mono">{c.evidence.fileName}</dd></div>
                <div><dt>Collected</dt><dd>{c.evidence.collectedAt}</dd></div>
                <div>
                  <dt>Expires</dt>
                  <dd>
                    {c.evidence.expiresAt}
                    {left !== null && (left < 0 ? ` (expired ${plural(-left, 'day')} ago)` : ` (in ${plural(left, 'day')})`)}
                  </dd>
                </div>
                <div><dt>SHA-256 saved</dt><dd className="mono hash">{savedHash ?? 'working it out…'}</dd></div>
              </dl>
              <label className="evidence-file">
                <span className="visually-hidden">Evidence file contents</span>
                <textarea value={content} readOnly rows={6} spellCheck={false} />
              </label>
              <div className="evidence-actions">
                <button type="button" className="btn" onClick={runVerify} disabled={!savedHash || verify.state === 'working'}>
                  Check it has not changed
                </button>
                <button type="button" className="btn btn-quiet" onClick={tamper}>
                  {tampered ? 'Change it again' : 'Try changing one result'}
                </button>
                {tampered && (
                  <button type="button" className="btn btn-quiet" onClick={() => { setContent(c.evidence?.content ?? ''); setVerify({ state: 'idle' }) }}>
                    Put it back
                  </button>
                )}
              </div>
              <p className="verify" role="status">
                {verify.state === 'working' && 'Checking…'}
                {verify.state === 'done' && verify.match && 'Matches the saved hash. This file has not changed since it was collected.'}
                {verify.state === 'done' && !verify.match && `Does not match. The file now hashes to ${verify.hash.slice(0, 16)}…, so it was changed after it was collected.`}
              </p>
            </section>
          )}
        </div>

        <div className="drawer-foot">
          <button type="button" className="btn" onClick={copyLink}>{copied ? 'Link copied' : 'Copy link to this control'}</button>
        </div>
      </div>
    </div>
  )
}
