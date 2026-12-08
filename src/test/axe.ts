import axe from 'axe-core'

/** Runs axe on the page and returns a readable list of problems (empty when clean). */
export async function axeProblems(root: Element = document.body): Promise<string[]> {
  const result = await axe.run(root, {
    // jsdom has no layout engine, so colour contrast cannot be measured here.
    rules: { 'color-contrast': { enabled: false } },
  })
  return result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)
}
