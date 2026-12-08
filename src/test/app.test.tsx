import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { buildControls } from '../data'
import { controlStatus } from '../logic'
import { axeProblems } from './axe'

const TODAY = new Date('2026-12-08T09:00:00Z')
const CONTROLS = buildControls(TODAY)
const FAILING = CONTROLS.filter((c) => controlStatus(c, TODAY) === 'failing').length

function setup(url = '/') {
  window.history.replaceState(null, '', url)
  const user = userEvent.setup()
  render(<App today={TODAY} controls={CONTROLS} />)
  return { user, table: screen.getByRole('table') }
}

const bodyRows = (table: HTMLElement) => within(table).getAllByRole('row').slice(1)

describe('controls screen', () => {
  it('shows every control, failing ones first', () => {
    const { table } = setup()
    expect(screen.getByText(`Showing ${CONTROLS.length} of ${CONTROLS.length} controls`)).toBeInTheDocument()
    const first = bodyRows(table)[0]
    expect(within(first).getByText('Failing')).toBeInTheDocument()
  })

  it('filters by status and says how many are shown', async () => {
    const { user, table } = setup()
    await user.click(within(screen.getByRole('group', { name: 'Filter by status' })).getByRole('button', { name: /^Failing/ }))
    expect(screen.getByText(`Showing ${FAILING} of ${CONTROLS.length} controls`)).toBeInTheDocument()
    for (const row of bodyRows(table)) expect(within(row).getByText('Failing')).toBeInTheDocument()
    expect(window.location.search).toBe('?status=failing')
  })

  it('searches across accounts as well as control names', async () => {
    const { user, table } = setup()
    await user.type(screen.getByRole('searchbox', { name: 'Search controls' }), 'esi.ansah')
    const names = bodyRows(table).map((r) => within(r).getAllByRole('cell')[1].textContent)
    expect(names).toContain('AC-01')
    expect(names).not.toContain('DP-01')
  })

  it('shows a plain message when nothing matches', async () => {
    const { user } = setup()
    await user.type(screen.getByRole('searchbox', { name: 'Search controls' }), 'nothing like this')
    expect(screen.getByText('No controls match these filters.')).toBeInTheDocument()
  })

  it('sorts by a column and tells screen readers the direction', async () => {
    const { user, table } = setup()
    const header = screen.getByRole('columnheader', { name: /Control/ })
    await user.click(within(header).getByRole('button'))
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    const names = bodyRows(table).map((r) => within(r).getAllByRole('cell')[2].querySelector('button')!.textContent!)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })))
    await user.click(within(header).getByRole('button'))
    expect(header).toHaveAttribute('aria-sort', 'descending')
  })

  it('filters by framework from the readiness panel', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: /^PCI DSS/ }))
    expect(screen.getByRole('combobox', { name: 'Framework' })).toHaveValue('PCI DSS')
    expect(screen.getByRole('button', { name: /^PCI DSS/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens a filtered view straight from a link', () => {
    setup('/?framework=GDPR&status=passing')
    expect(screen.getByRole('combobox', { name: 'Framework' })).toHaveValue('GDPR')
    const group = screen.getByRole('group', { name: 'Filter by status' })
    expect(within(group).getByRole('button', { name: /^Passing/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('has no accessibility problems', async () => {
    setup()
    expect(await axeProblems()).toEqual([])
  })
})

describe('control detail panel', () => {
  it('opens with what failed and how to fix it, and closes with Escape back to the row', async () => {
    const { user } = setup()
    const open = screen.getAllByRole('button', { name: 'Every staff account uses 2-step sign-in' }).find((b) => b.dataset.control === 'AC-01')!
    await user.click(open)

    const dialog = screen.getByRole('dialog', { name: 'Every staff account uses 2-step sign-in' })
    expect(within(dialog).getByRole('heading', { name: 'What failed' })).toBeInTheDocument()
    expect(within(dialog).getByText('esi.ansah@kolapay.example')).toBeInTheDocument()
    expect(within(dialog).getByRole('heading', { name: 'How to fix it' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Close details' })).toHaveFocus()
    expect(window.location.search).toBe('?control=AC-01')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(open).toHaveFocus())
    expect(window.location.search).toBe('')
  })

  it('keeps Tab inside the panel', async () => {
    const { user } = setup('/?control=AC-04')
    const dialog = screen.getByRole('dialog')
    for (let i = 0; i < 12; i++) {
      await user.tab()
      expect(dialog.contains(document.activeElement)).toBe(true)
    }
  })

  it('proves the evidence has not changed, and catches it when it has', async () => {
    const { user } = setup('/?control=AC-01')
    const dialog = screen.getByRole('dialog')
    const check = within(dialog).getByRole('button', { name: 'Check it has not changed' })
    await waitFor(() => expect(check).toBeEnabled())

    await user.click(check)
    expect(await within(dialog).findByText(/Matches the saved hash/)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Try changing one result' }))
    await user.click(check)
    expect(await within(dialog).findByText(/Does not match/)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Put it back' }))
    await user.click(check)
    expect(await within(dialog).findByText(/Matches the saved hash/)).toBeInTheDocument()
  })

  it('tells you how to start when a control is not tested', () => {
    setup('/?control=IR-02')
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('No integration is connected for this control yet.')).toBeInTheDocument()
    expect(within(dialog).getByRole('heading', { name: 'How to start checking it' })).toBeInTheDocument()
  })

  it('has no accessibility problems while open', async () => {
    setup('/?control=CM-04')
    await act(async () => {})
    expect(await axeProblems()).toEqual([])
  })
})
