import { bump, type IconShape } from '@tabler/charts'
import { C, definePage } from '../page.ts'

const ROUNDS =
  'AUS CHN JPN MIA CAN MON BAR AUT GBR BEL HUN NED ITA ESP AZE MAS SGP USA MEX BRA LVG QAT ABU'.split(
    ' ',
  )

/** A mark in the two colors of a team (not its logo, which is a trademark). */
const mark = (main: string, accent: string): IconShape => ({
  paths: [
    {
      d: 'M7 2H17A5 5 0 0 1 22 7V17A5 5 0 0 1 17 22H7A5 5 0 0 1 2 17V7A5 5 0 0 1 7 2Z',
      fill: main,
    },
    { d: 'M13.5 2H17A5 5 0 0 1 21.6 5L8 22H7A5 5 0 0 1 2.4 19Z', fill: accent },
  ],
})

/** The team of a driver's last race of the season. */
const TEAMS = {
  mercedes: mark('#00a19b', '#c6cdd1'),
  redBull: mark('#1e2f6b', '#e1213a'),
  mclaren: mark('#ff8000', '#33383d'),
  ferrari: mark('#dc0000', '#ffd400'),
  racingBulls: mark('#5b84f5', '#e8edfb'),
  alpine: mark('#0078c1', '#fd8ac0'),
  haas: mark('#9aa1a6', '#e6002b'),
  audi: mark('#3f4347', '#f50537'),
  williams: mark('#1450c8', '#6cc6ff'),
  astonMartin: mark('#00665e', '#cedc00'),
  cadillac: mark('#c8a45c', '#26282b'),
}

/** A driver outside the top seven: a thin gray line. */
const rest = (name: string, icon: IconShape, values: (number | null)[]) => ({
  name,
  icon,
  values,
  color: 'var(--tc-baseline-color)',
  width: 1.5,
})
const top = (name: string, icon: IconShape, color: string, values: number[]) => ({
  name,
  icon,
  values,
  color,
  width: 2.5,
})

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
        rest('Camara', TEAMS.haas, [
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
          TEAMS.cadillac,
          [
            16, 20, 20, 20, 20, 21, 21, 21, 21, 21, 22, 23, 23, 23, 23, 23, 23, 23, 24, 24, 24, 24,
            24,
          ],
        ),
        rest(
          'Bottas',
          TEAMS.cadillac,
          [
            21, 19, 19, 19, 19, 20, 20, 20, 20, 20, 21, 22, 22, 22, 22, 22, 22, 22, 23, 23, 23, 23,
            23,
          ],
        ),
        rest(
          'Stroll',
          TEAMS.astonMartin,
          [
            22, 22, 22, 22, 21, 22, 22, 22, 22, 22, 20, 21, 21, 21, 21, 21, 21, 21, 22, 22, 22, 22,
            22,
          ],
        ),
        rest('Hirakawa', TEAMS.haas, [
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
        rest('Tsunoda', TEAMS.racingBulls, [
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
          TEAMS.williams,
          [
            12, 18, 18, 17, 17, 15, 15, 15, 16, 16, 16, 17, 17, 17, 18, 19, 19, 19, 19, 19, 19, 19,
            19,
          ],
        ),
        rest(
          'Alonso',
          TEAMS.astonMartin,
          [
            20, 21, 21, 21, 22, 18, 18, 18, 18, 18, 19, 19, 19, 19, 19, 17, 17, 17, 17, 17, 18, 18,
            18,
          ],
        ),
        rest(
          'Ocon',
          TEAMS.haas,
          [
            11, 16, 15, 16, 16, 16, 16, 16, 17, 17, 17, 18, 18, 18, 16, 16, 16, 16, 16, 16, 17, 17,
            17,
          ],
        ),
        rest(
          'Sainz',
          TEAMS.williams,
          [
            15, 13, 14, 14, 13, 14, 14, 14, 15, 15, 15, 16, 16, 16, 17, 18, 18, 18, 18, 18, 16, 16,
            16,
          ],
        ),
        rest(
          'Hülkenberg',
          TEAMS.audi,
          [
            19, 17, 17, 18, 18, 19, 19, 19, 19, 19, 18, 15, 15, 15, 15, 15, 14, 14, 15, 15, 15, 15,
            15,
          ],
        ),
        rest(
          'Bortoleto',
          TEAMS.audi,
          [
            9, 14, 13, 15, 15, 17, 17, 17, 14, 14, 14, 14, 14, 14, 14, 14, 15, 15, 14, 14, 14, 14,
            14,
          ],
        ),
        rest(
          'Bearman',
          TEAMS.haas,
          [7, 5, 7, 8, 9, 11, 11, 11, 12, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13],
        ),
        rest(
          'Colapinto',
          TEAMS.alpine,
          [
            14, 15, 16, 11, 11, 12, 12, 12, 13, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12,
            12,
          ],
        ),
        rest(
          'Lindblad',
          TEAMS.racingBulls,
          [
            8, 10, 11, 12, 14, 13, 13, 13, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11,
            11,
          ],
        ),
        rest(
          'Gasly',
          TEAMS.alpine,
          [10, 7, 8, 9, 8, 10, 9, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
        ),
        rest(
          'Lawson',
          TEAMS.racingBulls,
          [13, 9, 10, 10, 10, 9, 10, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9],
        ),
        rest(
          'Hadjar',
          TEAMS.redBull,
          [17, 11, 12, 13, 12, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8],
        ),
        top(
          'Piastri',
          TEAMS.mclaren,
          C.green,
          [18, 12, 6, 6, 6, 5, 6, 4, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7],
        ),
        top(
          'Leclerc',
          TEAMS.ferrari,
          C.rose,
          [3, 3, 3, 3, 3, 4, 4, 6, 4, 4, 4, 5, 5, 5, 5, 4, 5, 5, 5, 5, 6, 6, 6],
        ),
        top(
          'Hamilton',
          TEAMS.ferrari,
          C.coral,
          [4, 4, 4, 5, 4, 2, 2, 3, 3, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 4, 3, 4, 5],
        ),
        top(
          'Norris',
          TEAMS.mclaren,
          C.amber,
          [5, 6, 5, 4, 5, 6, 5, 5, 5, 5, 5, 4, 4, 4, 4, 5, 6, 6, 6, 6, 5, 5, 4],
        ),
        top(
          'Russell',
          TEAMS.mercedes,
          C.violet,
          [1, 1, 2, 2, 2, 3, 3, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2, 4, 3, 4, 3, 3],
        ),
        top(
          'Verstappen',
          TEAMS.redBull,
          C.blue,
          [6, 8, 9, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 6, 6, 4, 4, 2, 2, 2, 2, 2],
        ),
        top(
          'Antonelli',
          TEAMS.mercedes,
          C.teal,
          [2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        ),
      ],
    },
    fontSize: 10.5,
    aspectRatio: 1.85,
  },
  style: { '--tc-font-size': '10.5px' },
})
