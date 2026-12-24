import { bump } from '@tabler/charts'
import { C, definePage } from '../page.ts'

const ROUNDS =
  'AUS CHN JPN MIA CAN MON BAR AUT GBR BEL HUN NED ITA ESP AZE MAS SGP USA MEX BRA LVG QAT ABU'.split(
    ' ',
  )

/** A driver outside the top seven: a thin gray line. */
const rest = (name: string, values: (number | null)[]) => ({
  name,
  values,
  color: 'var(--tc-baseline-color)',
  width: 1.5,
})
const top = (name: string, color: string, values: number[]) => ({ name, values, color, width: 2.5 })

// The official position of every driver after each round (equal points are
// ordered by results, so the points alone would not do). The leaders come last,
// to be drawn over the others.
export default definePage({
  title: 'Antonelli led the 2026 season from the third race on',
  subtitle: 'Position in the Formula 1 drivers’ standings after each round',
  source: 'Jolpica F1 API, 2026 season',
  width: 896,
  config: {
    type: bump,
    ascending: true,
    points: 'last',
    pointRadius: 3,
    data: {
      labels: ROUNDS,
      series: [
        rest('Camara', [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          25,
          25,
          25,
          25,
        ]),
        rest(
          'Pérez',
          [
            16, 20, 20, 20, 20, 21, 21, 21, 21, 21, 22, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 24,
            24,
          ],
        ),
        rest(
          'Bottas',
          [
            21, 19, 19, 19, 19, 20, 20, 20, 20, 20, 21, 22, 22, 22, 22, 22, 22, 22, 23, 23, 23, 23,
            23,
          ],
        ),
        rest(
          'Stroll',
          [
            22, 22, 22, 22, 21, 22, 22, 22, 22, 22, 20, 21, 21, 21, 21, 21, 21, 21, 22, 22, 22, 22,
            22,
          ],
        ),
        rest('Hirakawa', [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          21,
          21,
          21,
          21,
          21,
        ]),
        rest('Tsunoda', [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          20,
          20,
          20,
          20,
          20,
          20,
          20,
          20,
          20,
          20,
          20,
          20,
        ]),
        rest(
          'Albon',
          [
            12, 18, 18, 17, 17, 15, 15, 15, 16, 16, 16, 17, 17, 17, 18, 19, 19, 19, 19, 19, 19, 19,
            19,
          ],
        ),
        rest(
          'Alonso',
          [
            20, 21, 21, 21, 22, 18, 18, 18, 18, 18, 19, 19, 19, 19, 19, 17, 17, 17, 17, 17, 18, 18,
            18,
          ],
        ),
        rest(
          'Ocon',
          [
            11, 16, 15, 16, 16, 16, 16, 16, 17, 17, 17, 18, 18, 18, 16, 16, 16, 16, 16, 16, 17, 17,
            17,
          ],
        ),
        rest(
          'Sainz',
          [
            15, 13, 14, 14, 13, 14, 14, 14, 15, 15, 15, 16, 16, 16, 17, 18, 18, 18, 18, 18, 16, 16,
            16,
          ],
        ),
        rest(
          'Hülkenberg',
          [
            19, 17, 17, 18, 18, 19, 19, 19, 19, 19, 18, 15, 15, 15, 15, 15, 14, 14, 15, 15, 15, 15,
            15,
          ],
        ),
        rest(
          'Bortoleto',
          [
            9, 14, 13, 15, 15, 17, 17, 17, 14, 14, 14, 14, 14, 14, 14, 14, 15, 15, 14, 14, 14, 14,
            14,
          ],
        ),
        rest(
          'Bearman',
          [7, 5, 7, 8, 9, 11, 11, 11, 12, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13],
        ),
        rest(
          'Colapinto',
          [
            14, 15, 16, 11, 11, 12, 12, 12, 13, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12,
            12,
          ],
        ),
        rest(
          'Lindblad',
          [
            8, 10, 11, 12, 14, 13, 13, 13, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11,
            11,
          ],
        ),
        rest(
          'Gasly',
          [10, 7, 8, 9, 8, 10, 9, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
        ),
        rest('Lawson', [13, 9, 10, 10, 10, 9, 10, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9]),
        rest('Hadjar', [17, 11, 12, 13, 12, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8]),
        top(
          'Piastri',
          C.green,
          [18, 12, 6, 6, 6, 5, 6, 4, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7],
        ),
        top(
          'Leclerc',
          C.rose,
          [3, 3, 3, 3, 3, 4, 4, 6, 4, 4, 4, 5, 5, 5, 5, 4, 5, 5, 5, 5, 6, 6, 6],
        ),
        top(
          'Hamilton',
          C.coral,
          [4, 4, 4, 5, 4, 2, 2, 3, 3, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 4, 3, 4, 5],
        ),
        top(
          'Norris',
          C.amber,
          [5, 6, 5, 4, 5, 6, 5, 5, 5, 5, 5, 4, 4, 4, 4, 5, 6, 6, 6, 6, 5, 5, 4],
        ),
        top(
          'Russell',
          C.violet,
          [1, 1, 2, 2, 2, 3, 3, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2, 4, 3, 4, 3, 3],
        ),
        top(
          'Verstappen',
          C.blue,
          [6, 8, 9, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 6, 6, 4, 4, 2, 2, 2, 2, 2],
        ),
        top(
          'Antonelli',
          C.teal,
          [2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        ),
      ],
    },
    fontSize: 11,
    aspectRatio: 1.85,
  },
  style: { '--tc-font-size': '11px' },
})
