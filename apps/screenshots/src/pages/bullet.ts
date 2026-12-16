import { bullet } from '@tabler/charts'
import { chart, el } from '../dom.ts'
import { C, definePage } from '../page.ts'

// Made-up goals of a made-up team; a bar is the share of its own scale.
const GOALS = [
  { name: 'New customers', value: 412, target: 380, max: 500, color: C.teal },
  { name: 'Revenue, $k', value: 268, target: 300, max: 360, color: C.blue },
  { name: 'Trials started', value: 1840, target: 1600, max: 2200, color: C.violet },
  { name: 'Support score', value: 92, target: 90, max: 100, color: C.amber },
  { name: 'Articles published', value: 17, target: 24, max: 30, color: C.coral },
]

export default definePage({
  title: 'Goals of the quarter',
  subtitle: 'Where each number stands, with a line at its goal',
  width: 720,
  render(body) {
    const table = el('table', 'table goals')
    const head = el('tr')
    head.append(el('th', '', 'Goal'), el('th', 'numeric', 'Now'), el('th', 'numeric', 'Target'))
    head.append(el('th', '', 'Progress'))
    table.append(head)
    for (const { color, ...goal } of GOALS) {
      const row = el('tr')
      const now = el('td', 'numeric')
      now.append(el('strong', '', goal.value.toLocaleString('en-US')))
      const cell = el('td')
      row.append(el('td', '', goal.name), now)
      row.append(el('td', 'numeric muted', goal.target.toLocaleString('en-US')), cell)
      table.append(row)
      chart(cell, { type: bullet, title: goal.name, data: goal }, { '--tc-color-1': color })
    }
    body.append(table)
  },
})
