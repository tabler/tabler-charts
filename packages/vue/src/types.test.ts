/** The public types, checked by the compiler (`pnpm typecheck`). */
import type {
  BarOptions,
  Chart,
  ChartConfig,
  LineOptions,
  ScatterOptions,
  TrendInput,
} from '@tabler/charts'
import { describe, expectTypeOf, test } from 'vitest'
import type { Ref, ShallowRef } from 'vue'
import type {
  BarChart,
  ChartEmits,
  ChartProps,
  LineChart,
  ScatterChart,
  useChart,
} from './index.ts'

describe('public types', () => {
  test('a typed component takes the options of its chart type, without `type`', () => {
    type Props = InstanceType<typeof LineChart>['$props']
    expectTypeOf<Props['data']>().toEqualTypeOf<LineOptions['data']>()
    expectTypeOf<Props>().not.toHaveProperty('type')
    expectTypeOf<ChartProps<LineOptions>>().not.toHaveProperty('class')
    expectTypeOf<ChartProps<LineOptions>['type']>().toEqualTypeOf<
      ChartConfig<LineOptions>['type']
    >()
  })

  test('a series takes a trend line', () => {
    type Series<C> = C extends { data: { series: readonly (infer S)[] } } ? S : never
    type Props<C extends abstract new (...args: never) => { $props: unknown }> =
      InstanceType<C>['$props']
    expectTypeOf<Series<Props<typeof LineChart>>['trend']>().toEqualTypeOf<
      Series<LineOptions>['trend']
    >()
    expectTypeOf<TrendInput>().toExtend<Series<LineOptions>['trend']>()
    expectTypeOf<Series<Props<typeof BarChart>>>().toEqualTypeOf<Series<BarOptions>>()
    expectTypeOf<Series<Props<typeof ScatterChart>>['trend']>().toEqualTypeOf<
      Series<ScatterOptions>['trend']
    >()
    // A scatter series takes the line of best fit alone.
    expectTypeOf<'linear'>().toExtend<Series<ScatterOptions>['trend']>()
    expectTypeOf<'average'>().not.toExtend<Series<ScatterOptions>['trend']>()

    const data: Props<typeof LineChart>['data'] = {
      labels: ['Mon', 'Tue'],
      series: [{ name: 'Visits', values: [1, 2], trend: { type: 'movingAverage', window: 3 } }],
    }
    const unknown: Props<typeof LineChart>['data'] = {
      labels: ['Mon'],
      // @ts-expect-error There is no such trend line.
      series: [{ name: 'A', values: [1], trend: 'cubic' }],
    }
    void [data, unknown]
  })

  test('every chart event is emitted', () => {
    expectTypeOf<keyof ChartEmits>().toEqualTypeOf<
      'hover' | 'click' | 'legend-toggle' | 'render' | 'select'
    >()
  })

  test('useChart returns the chart of its config', () => {
    type Use = typeof useChart<LineOptions>
    expectTypeOf<ReturnType<Use>>().toEqualTypeOf<ShallowRef<Chart<LineOptions> | null>>()
    expectTypeOf<Parameters<Use>[0]>().toEqualTypeOf<Ref<HTMLElement | null | undefined>>()
  })
})
