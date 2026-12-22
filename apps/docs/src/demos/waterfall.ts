import { Chart, type WaterfallStep, waterfall } from '@tabler/charts'
import type { Demo } from '../demo.ts'

/** A quarter of a small company, from revenue to net profit, in thousands of USD. */
const PROFIT: WaterfallStep[] = [
  { name: 'Revenue', value: 420, total: true },
  { name: 'Cost of goods', value: -168 },
  { name: 'Gross profit', total: true },
  { name: 'Salaries', value: -96 },
  { name: 'Marketing', value: -38 },
  { name: 'Grants', value: 24 },
  { name: 'Tax', value: -31 },
  { name: 'Net profit', total: true },
]

/** A year of subscribers: where the count started, what each quarter added or lost. */
const SUBSCRIBERS: WaterfallStep[] = [
  { name: 'January', value: 1840, total: true },
  { name: 'Q1', value: 310 },
  { name: 'Q2', value: -120 },
  { name: 'Q3', value: 460 },
  { name: 'Q4', value: -75 },
  { name: 'December', total: true },
]

/** The same steps with new changes; totals keep following them. */
const shuffle = (steps: readonly WaterfallStep[]): WaterfallStep[] =>
  steps.map((step, i) =>
    step.total && i > 0
      ? step
      : { ...step, value: Math.round((Math.random() - (step.total ? 0 : 0.55)) * 300) },
  )

export const waterfallDemo: Demo = {
  id: 'waterfall',
  title: 'Waterfall',
  description:
    'How a total comes about, step by step. Each bar starts where the one before ended and goes up (--tc-up-color) or down (--tc-negative-color) by its value; a step with total: true is a bar from zero (--tc-waterfall-total-color), set to its own value or showing the total reached so far. Thin connectors lead from one bar to the next; hovering a bar shows the change with its sign and the running total.',
  mount(el, controls) {
    const currency = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const
    const chart = new Chart(el, {
      type: waterfall,
      data: PROFIT,
      y: { format: { ...currency, suffix: 'K' } },
      locale: 'en-US',
      aspectRatio: 2.4,
      title: 'From revenue to net profit',
    })

    controls.select('Data', ['Profit (USD)', 'Subscribers'] as const, 'Profit (USD)', (v) =>
      chart.update(
        v === 'Subscribers'
          ? { data: SUBSCRIBERS, y: {}, title: 'Subscribers through the year' }
          : {
              data: PROFIT,
              y: { format: { ...currency, suffix: 'K' } },
              title: 'From revenue to net profit',
            },
      ),
    )
    controls.button('Random values', () =>
      chart.setData(shuffle(chart.config.data as WaterfallStep[])),
    )
    controls.select('Connectors', ['on', 'off'] as const, 'on', (value) =>
      chart.update({ connectors: value === 'on' }),
    )
    controls.select('Value labels', ['off', 'on'] as const, 'off', (value) =>
      chart.update({ valueLabels: value === 'on' }),
    )
    controls.range('Radius', { min: 0, max: 12, step: 1, value: 2 }, (radius) =>
      chart.update({ radius }),
    )
  },
}
