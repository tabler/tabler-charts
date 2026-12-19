/** The public types, checked by the compiler (`pnpm typecheck`). */
import type {
  BarOptions,
  Chart,
  ChartEvents,
  LineOptions,
  PieOptions,
  ScatterOptions,
  TrendInput,
} from '@tabler/charts'
import type { ComponentProps } from 'react'
import { describe, expectTypeOf, test } from 'vitest'
import {
  type BarChart,
  LineChart,
  type PieChart,
  type ScatterChart,
  type TablerChart,
  type UseChart,
  type useChart,
} from './index.ts'

describe('public types', () => {
  test('a typed component takes the options of its chart type, without `type`', () => {
    type Props = ComponentProps<typeof LineChart>
    expectTypeOf<Props['data']>().toEqualTypeOf<LineOptions['data']>()
    expectTypeOf<Props>().not.toHaveProperty('type')
    expectTypeOf<ComponentProps<typeof PieChart>['data']>().toEqualTypeOf<PieOptions['data']>()
    expectTypeOf<ComponentProps<typeof TablerChart>>().toHaveProperty('type')

    // @ts-expect-error `data` is required.
    const missing = <LineChart />
    // @ts-expect-error The data of a pie chart is not the data of a line chart.
    const mixed = <LineChart data={[{ name: 'A', value: 1 }]} />
    void [missing, mixed]
  })

  test('a series takes a trend line', () => {
    type Series<C> = C extends { data: { series: readonly (infer S)[] } } ? S : never
    expectTypeOf<Series<ComponentProps<typeof LineChart>>['trend']>().toEqualTypeOf<
      Series<LineOptions>['trend']
    >()
    expectTypeOf<TrendInput>().toExtend<Series<LineOptions>['trend']>()
    expectTypeOf<Series<ComponentProps<typeof BarChart>>>().toEqualTypeOf<Series<BarOptions>>()
    expectTypeOf<Series<ComponentProps<typeof ScatterChart>>['trend']>().toEqualTypeOf<
      Series<ScatterOptions>['trend']
    >()
    // A scatter series takes the line of best fit alone.
    expectTypeOf<'linear'>().toExtend<Series<ScatterOptions>['trend']>()
    expectTypeOf<'average'>().not.toExtend<Series<ScatterOptions>['trend']>()

    const named = (
      <LineChart
        data={{
          labels: ['Mon', 'Tue'],
          series: [
            { name: 'Visits', values: [1, 2], trend: 'linear' },
            { name: 'Orders', values: [1, 2], trend: [{ type: 'movingAverage', window: 3 }] },
          ],
        }}
      />
    )
    const unknown = (
      // @ts-expect-error There is no such trend line.
      <LineChart data={{ labels: ['Mon'], series: [{ name: 'A', values: [1], trend: 'cubic' }] }} />
    )
    void [named, unknown]
  })

  test('event props and the ref carry the chart types', () => {
    type Props = ComponentProps<typeof LineChart>
    expectTypeOf<NonNullable<Props['onClick']>>().parameter(0).toEqualTypeOf<ChartEvents['click']>()
    expectTypeOf<NonNullable<Props['onLegendToggle']>>()
      .parameter(0)
      .toEqualTypeOf<ChartEvents['legend-toggle']>()
    expectTypeOf<Props['ref']>().toExtend<React.Ref<Chart<LineOptions> | null> | undefined>()
  })

  test('useChart returns the chart of its config', () => {
    expectTypeOf<ReturnType<typeof useChart<LineOptions>>>().toEqualTypeOf<UseChart<LineOptions>>()
    expectTypeOf<UseChart<LineOptions>['chart']>().toEqualTypeOf<Chart<LineOptions> | null>()
    expectTypeOf<UseChart<LineOptions>['ref']>().parameter(0).toEqualTypeOf<HTMLElement | null>()
  })
})
