import { Chart, radialBar } from '@tabler/charts'
import type { Demo } from '../demo.ts'

const NAMES = ['Email', 'Organic search', 'Social', 'Referral', 'Ads', 'Affiliates']

export const radialBarDemo: Demo = {
  id: 'radial-bar',
  title: 'Radial bar',
  description:
    'Bars bent around a center, one inside the other, all on the same scale: its values go around the bars, and each name stands where its bar starts, in the part of the circle the scale leaves open. Without that room the legend names the bars.',
  mount(el, controls) {
    let bars = 4
    const random = () => Math.round(200 + Math.random() * 1600)
    const data = () =>
      NAMES.slice(0, bars)
        .map((name) => ({ name, value: random() }))
        .sort((a, b) => b.value - a.value)

    const chart = new Chart(el, {
      type: radialBar,
      data: [
        { name: 'Email', value: 1680 },
        { name: 'Organic search', value: 1240 },
        { name: 'Social', value: 860 },
        { name: 'Referral', value: 410 },
      ],
      locale: 'en-US',
      aspectRatio: 2,
      title: 'Sign-ups by channel',
    })

    controls.button('Random values', () => chart.setData(data()))
    controls.select('Bars', ['2', '3', '4', '5', '6'] as const, '4', (value) => {
      bars = Number(value)
      chart.setData(data())
    })
    controls.select(
      'Shape',
      ['three quarters', 'half', 'full circle'] as const,
      'three quarters',
      (shape) =>
        chart.update(
          shape === 'three quarters'
            ? { startAngle: 0, angle: 270 }
            : shape === 'half'
              ? { startAngle: 0, angle: 180 }
              : { startAngle: 0, angle: 360 },
        ),
    )
    controls.select(
      'Names',
      ['beside the bars', 'in the legend'] as const,
      'beside the bars',
      (names) => chart.update({ labels: names === 'beside the bars' }),
    )
    controls.select('Ticks', ['on', 'off'] as const, 'on', (ticks) =>
      chart.update({ ticks: ticks === 'on' }),
    )
    controls.range('Gap', { min: 0, max: 12, step: 1, value: 4 }, (gap) => chart.update({ gap }))
  },
}
