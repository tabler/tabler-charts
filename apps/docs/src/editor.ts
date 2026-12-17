/**
 * Editor: one chart, a panel of options to click through, and the code of
 * the result. The data is fixed. Every control writes one option; the chart
 * and the code are both made from the same object, which holds only the
 * options that differ from the defaults. The state is kept in the address,
 * so a configuration can be linked to.
 */
import '@tabler/charts/style.css'
import '@tabler/charts/export'
import './site.css'
import { area, bar, Chart, type ChartConfig, donut, line, pie } from '@tabler/charts'
import { setupThemeSwitch } from './theme.ts'

// -- Chart types and their data ---------------------------------------------------

const TYPES = { line, area, bar, donut, pie }
type TypeId = keyof typeof TYPES

const TYPE_LABELS: Record<TypeId, string> = {
  line: 'Line',
  area: 'Area',
  bar: 'Bar',
  donut: 'Donut',
  pie: 'Pie',
}

const CARTESIAN: readonly TypeId[] = ['line', 'area', 'bar']
const LINES: readonly TypeId[] = ['line', 'area']
const ROUND: readonly TypeId[] = ['donut', 'pie']
const ALL = Object.keys(TYPES) as TypeId[]

const LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug']
const SERIES = [
  { name: 'Online', values: [42_000, 51_000, 47_000, 63_000, 58_000, 71_000, 69_000, 82_000] },
  { name: 'Retail', values: [21_000, 26_000, 24_000, 30_000, 33_000, 28_000, 26_000, 34_000] },
  { name: 'Wholesale', values: [12_000, 14_000, 18_000, 16_000, 21_000, 23_000, 20_000, 26_000] },
]
const TARGET = {
  name: 'Target',
  values: [45_000, 50_000, 55_000, 60_000, 65_000, 70_000, 75_000, 80_000],
  type: 'line',
}
const SLICES = [
  { name: 'Direct', value: 4200 },
  { name: 'Search', value: 3100 },
  { name: 'Social', value: 1700 },
  { name: 'Email', value: 1000 },
  { name: 'Referral', value: 600 },
]

// -- Controls ---------------------------------------------------------------------

/** What a control can ask about the editor: the chart type and the other values. */
interface Context {
  type: TypeId
  get(id: string): unknown
}

interface ControlBase {
  /** Key of the value in the editor's state. */
  id: string
  group: string
  label: string
  /** Chart types that have the option. */
  types: readonly TypeId[]
  /** Option the value is written to, as a dotted path; none for controls that shape the data. */
  path?: string
  /** The library's default: a value equal to it is left out of the config. */
  default: unknown | ((ctx: Context) => unknown)
  /** Shown (and applied) only when this holds. */
  when?: (ctx: Context) => boolean
}

type Control = ControlBase &
  (
    | {
        kind: 'toggle' /** Option values when off and on. Defaults to `[false, true]`. */
        values?: [unknown, unknown]
      }
    | { kind: 'choice'; choices: readonly { label: string; value: unknown }[] }
    | { kind: 'range'; min: number; max: number; step: number }
  )

const COMPACT = { notation: 'compact' }
const CURRENCY = { style: 'currency', currency: 'USD', notation: 'compact' }
const FORMATS = [
  { label: 'Plain', value: undefined },
  { label: 'Compact', value: COMPACT },
  { label: 'Currency', value: CURRENCY },
]
const STACKS = [
  { label: 'Off', value: false },
  { label: 'On', value: true },
  { label: 'Percent', value: 'percent' },
]

const CONTROLS: Control[] = [
  // Data
  {
    id: 'series',
    group: 'Data',
    label: 'Series',
    types: CARTESIAN,
    kind: 'range',
    min: 1,
    max: 3,
    step: 1,
    default: 3,
  },
  {
    id: 'target',
    group: 'Data',
    label: 'Target as a line',
    types: ['bar'],
    kind: 'toggle',
    default: false,
  },
  {
    id: 'stacked',
    group: 'Data',
    label: 'Stacked',
    types: CARTESIAN,
    path: 'stacked',
    kind: 'choice',
    choices: STACKS,
    default: false,
    when: ({ get }) => (get('series') as number) > 1,
  },

  // Shape
  {
    id: 'curve',
    group: 'Shape',
    label: 'Curve',
    types: LINES,
    path: 'curve',
    kind: 'choice',
    choices: [
      { label: 'Monotone', value: 'monotone' },
      { label: 'Linear', value: 'linear' },
      { label: 'Step', value: 'step' },
    ],
    default: 'monotone',
  },
  {
    id: 'points',
    group: 'Shape',
    label: 'Points',
    types: LINES,
    path: 'points',
    kind: 'choice',
    choices: [
      { label: 'None', value: 'none' },
      { label: 'Last', value: 'last' },
      { label: 'All', value: 'all' },
    ],
    default: 'none',
  },
  {
    id: 'pointRadius',
    group: 'Shape',
    label: 'Point radius',
    types: LINES,
    path: 'pointRadius',
    kind: 'range',
    min: 2,
    max: 8,
    step: 1,
    default: 4,
    when: ({ get }) => get('points') !== 'none',
  },
  {
    id: 'fill',
    group: 'Shape',
    label: 'Fill',
    types: ['area'],
    path: 'fill',
    kind: 'choice',
    choices: [
      { label: 'Gradient', value: 'gradient' },
      { label: 'Solid', value: 'solid' },
    ],
    // Stacked areas are solid unless told otherwise.
    default: ({ get }: Context) => (get('stacked') ? 'solid' : 'gradient'),
  },
  {
    id: 'orientation',
    group: 'Shape',
    label: 'Orientation',
    types: ['bar'],
    path: 'orientation',
    kind: 'choice',
    choices: [
      { label: 'Vertical', value: 'vertical' },
      { label: 'Horizontal', value: 'horizontal' },
    ],
    default: 'vertical',
  },
  {
    id: 'radius',
    group: 'Shape',
    label: 'Corner radius',
    types: ['bar'],
    path: 'radius',
    kind: 'range',
    min: 0,
    max: 12,
    step: 1,
    default: 4,
  },
  {
    id: 'maxBarWidth',
    group: 'Shape',
    label: 'Max bar width',
    types: ['bar'],
    path: 'maxBarWidth',
    kind: 'range',
    min: 8,
    max: 64,
    step: 4,
    default: 24,
  },
  {
    id: 'gap',
    group: 'Shape',
    label: 'Gap',
    types: ['bar'],
    path: 'gap',
    kind: 'range',
    min: 0,
    max: 8,
    step: 1,
    default: 2,
  },
  {
    id: 'groupPadding',
    group: 'Shape',
    label: 'Group padding',
    types: ['bar'],
    path: 'groupPadding',
    kind: 'range',
    min: 0,
    max: 0.8,
    step: 0.05,
    default: 0.3,
  },
  {
    id: 'innerRadius',
    group: 'Shape',
    label: 'Inner radius',
    types: ROUND,
    path: 'innerRadius',
    kind: 'range',
    min: 0,
    max: 0.9,
    step: 0.02,
    default: ({ type }: Context) => (type === 'donut' ? 0.62 : 0),
  },
  {
    id: 'sliceGap',
    group: 'Shape',
    label: 'Gap',
    types: ROUND,
    path: 'gap',
    kind: 'range',
    min: 0,
    max: 8,
    step: 1,
    default: 2,
  },
  {
    id: 'cornerRadius',
    group: 'Shape',
    label: 'Corner radius',
    types: ROUND,
    path: 'cornerRadius',
    kind: 'range',
    min: 0,
    max: 12,
    step: 1,
    default: ({ type }: Context) => (type === 'donut' ? 4 : 0),
  },
  {
    id: 'startAngle',
    group: 'Shape',
    label: 'Start angle',
    types: ROUND,
    path: 'startAngle',
    kind: 'range',
    min: -180,
    max: 180,
    step: 15,
    default: 0,
  },

  // Axes
  {
    id: 'yGrid',
    group: 'Axes',
    label: 'Value grid',
    types: CARTESIAN,
    path: 'y.grid',
    kind: 'toggle',
    default: true,
  },
  {
    id: 'xGrid',
    group: 'Axes',
    label: 'Category grid',
    types: CARTESIAN,
    path: 'x.grid',
    kind: 'toggle',
    default: false,
  },
  {
    id: 'xLine',
    group: 'Axes',
    label: 'Axis line',
    types: CARTESIAN,
    path: 'x.line',
    kind: 'toggle',
    default: false,
  },
  {
    id: 'yShow',
    group: 'Axes',
    label: 'Value axis labels',
    types: CARTESIAN,
    path: 'y.show',
    kind: 'toggle',
    default: true,
  },
  {
    id: 'xShow',
    group: 'Axes',
    label: 'Category axis labels',
    types: CARTESIAN,
    path: 'x.show',
    kind: 'toggle',
    default: true,
  },
  {
    id: 'yFormat',
    group: 'Axes',
    label: 'Number format',
    types: CARTESIAN,
    path: 'y.format',
    kind: 'choice',
    choices: FORMATS,
    default: undefined,
  },

  // Labels
  {
    id: 'legend',
    group: 'Labels',
    label: 'Legend',
    types: ALL,
    path: 'legend',
    kind: 'toggle',
    // Shown for two or more entries.
    default: ({ type, get }: Context) =>
      ROUND.includes(type) ||
      (get('series') as number) > 1 ||
      (type === 'bar' && get('target') === true),
  },
  {
    id: 'valueLabels',
    group: 'Labels',
    label: 'Value labels',
    types: ALL,
    path: 'valueLabels',
    kind: 'toggle',
    default: false,
  },
  {
    id: 'endLabels',
    group: 'Labels',
    label: 'End labels',
    types: LINES,
    path: 'endLabels',
    kind: 'toggle',
    default: false,
  },
  {
    id: 'sliceLabels',
    group: 'Labels',
    label: 'Slice labels',
    types: ROUND,
    path: 'labels',
    kind: 'toggle',
    default: false,
  },
  {
    id: 'center',
    group: 'Labels',
    label: 'Total in the center',
    types: ROUND,
    path: 'center',
    kind: 'toggle',
    values: [false, undefined],
    default: undefined,
    when: ({ get }) => (get('innerRadius') as number) > 0,
  },
  {
    id: 'format',
    group: 'Labels',
    label: 'Number format',
    types: ROUND,
    path: 'format',
    kind: 'choice',
    choices: FORMATS,
    default: undefined,
  },
  {
    id: 'goal',
    group: 'Labels',
    label: 'Goal line',
    types: CARTESIAN,
    path: 'annotations',
    kind: 'toggle',
    values: [undefined, [{ y: 60_000, label: 'Goal' }]],
    default: undefined,
    when: ({ get }) => get('stacked') !== 'percent',
  },

  // Behavior
  {
    id: 'tooltip',
    group: 'Behavior',
    label: 'Tooltip',
    types: ALL,
    path: 'tooltip',
    kind: 'toggle',
    default: true,
  },
  {
    id: 'crosshair',
    group: 'Behavior',
    label: 'Crosshair',
    types: CARTESIAN,
    path: 'crosshair',
    kind: 'toggle',
    default: true,
  },
  {
    id: 'patterns',
    group: 'Behavior',
    label: 'Patterns',
    types: ALL,
    path: 'patterns',
    kind: 'toggle',
    values: ['auto', true],
    default: 'auto',
  },
  {
    id: 'table',
    group: 'Behavior',
    label: 'Data table',
    types: ALL,
    path: 'table',
    kind: 'toggle',
    values: [true, 'visible'],
    default: true,
  },
  {
    id: 'download',
    group: 'Behavior',
    label: 'Download menu',
    types: ALL,
    path: 'download',
    kind: 'toggle',
    values: [undefined, true],
    default: undefined,
  },
  {
    id: 'aspectRatio',
    group: 'Behavior',
    label: 'Aspect ratio',
    types: ALL,
    path: 'aspectRatio',
    kind: 'range',
    min: 1,
    max: 4,
    step: 0.25,
    default: 2,
  },
]

// -- State ------------------------------------------------------------------------

let type: TypeId = 'line'
/** Values the user picked; everything else follows the defaults. */
const picked = new Map<string, unknown>()

const byId = new Map(CONTROLS.map((control) => [control.id, control]))

const context: Context = {
  get type() {
    return type
  },
  get(id) {
    const control = byId.get(id)
    if (!control) return undefined
    return picked.has(id) ? picked.get(id) : defaultOf(control)
  },
}

function defaultOf(control: Control): unknown {
  return typeof control.default === 'function' ? control.default(context) : control.default
}

const active = (control: Control): boolean =>
  control.types.includes(type) && (control.when?.(context) ?? true)

/** Write `value` at a dotted path, making the objects on the way. */
function assign(target: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.')
  let node = target
  for (const key of keys.slice(0, -1)) {
    node[key] ??= {}
    node = node[key] as Record<string, unknown>
  }
  node[keys[keys.length - 1] as string] = value
}

/** The options of the chart as set in the panel: the data and what differs from the defaults. */
function buildOptions(): Record<string, unknown> {
  const options: Record<string, unknown> = {}
  if (ROUND.includes(type)) {
    options.data = SLICES
  } else {
    const series: object[] = SERIES.slice(0, context.get('series') as number)
    if (type === 'bar' && context.get('target')) series.push(TARGET)
    options.data = { labels: LABELS, series }
  }
  for (const control of CONTROLS) {
    if (!control.path || !active(control)) continue
    const value = context.get(control.id)
    if (value !== defaultOf(control)) assign(options, control.path, value)
  }
  return options
}

// -- The address ------------------------------------------------------------------

const offOn = (control: Control & { kind: 'toggle' }): [unknown, unknown] =>
  control.values ?? [false, true]

/** A value as text for the address: 0 or 1, the label of a choice, or the number. */
function encode(control: Control, value: unknown): string {
  if (control.kind === 'toggle') return value === offOn(control)[1] ? '1' : '0'
  if (control.kind === 'choice') {
    return control.choices.find((choice) => choice.value === value)?.label.toLowerCase() ?? ''
  }
  return String(value)
}

/** The value a text from the address stands for, in a list; nothing when it stands for none. */
function decode(control: Control, text: string): [unknown] | [] {
  if (control.kind === 'toggle') {
    const index = ['0', '1'].indexOf(text)
    return index < 0 ? [] : [offOn(control)[index]]
  }
  if (control.kind === 'choice') {
    const choice = control.choices.find((item) => item.label.toLowerCase() === text)
    return choice ? [choice.value] : []
  }
  const value = Number(text)
  return text !== '' && value >= control.min && value <= control.max ? [value] : []
}

/** Take the chart type and the picked values from the address; what it does not name stays default. */
function readAddress(): void {
  const params = new URLSearchParams(location.search)
  const name = params.get('type')
  if (name && name in TYPES) type = name as TypeId
  for (const control of CONTROLS) {
    const text = params.get(control.id)
    if (text === null) continue
    const found = decode(control, text)
    if (found.length) picked.set(control.id, found[0])
  }
}

let addressTimer: ReturnType<typeof setTimeout> | undefined

/** Put the state in the address, once it has settled: browsers limit how often it may change. */
function writeAddress(): void {
  clearTimeout(addressTimer)
  addressTimer = setTimeout(() => {
    const params = new URLSearchParams()
    if (type !== 'line') params.set('type', type)
    for (const control of CONTROLS) {
      if (!picked.has(control.id)) continue
      const value = picked.get(control.id)
      if (value !== defaultOf(control)) params.set(control.id, encode(control, value))
    }
    const query = params.toString()
    history.replaceState(
      null,
      '',
      `${location.pathname}${query ? `?${query}` : ''}${location.hash}`,
    )
  }, 150)
}

// -- Code -------------------------------------------------------------------------

const WIDTH = 80

/** Integers get digit groups from five digits on, as in the examples. */
const number = (value: number): string =>
  Number.isInteger(value) && Math.abs(value) >= 10_000
    ? String(value).replace(/\B(?=(\d{3})+$)/g, '_')
    : String(value)

const key = (name: string): string => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : quote(name))
const quote = (text: string): string => `'${text.replace(/[\\']/g, '\\$&')}'`

function inline(value: unknown): string {
  if (typeof value === 'string') return quote(value)
  if (typeof value === 'number') return number(value)
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).map(([name, item]) => `${key(name)}: ${inline(item)}`)
    return entries.length ? `{ ${entries.join(', ')} }` : '{}'
  }
  return String(value)
}

/** A value as source: on one line when it fits after `column`, broken into lines when not. */
function print(value: unknown, indent: string, column: number): string {
  const flat = inline(value)
  if (column + flat.length <= WIDTH || typeof value !== 'object' || value === null) return flat
  const inner = `${indent}  `
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== 'object')) return fill(value, inner, indent)
    const items = value.map((item) => `${inner}${print(item, inner, inner.length)},`)
    return `[\n${items.join('\n')}\n${indent}]`
  }
  return `{\n${entries(value, inner)}\n${indent}}`
}

/** A list of plain values that is too long for one line: as many on each line as fit. */
function fill(values: readonly unknown[], inner: string, indent: string): string {
  const lines: string[] = []
  let current = inner
  for (const value of values) {
    const item = `${inline(value)},`
    if (current !== inner && current.length + 1 + item.length > WIDTH) {
      lines.push(current)
      current = inner
    }
    current += current === inner ? item : ` ${item}`
  }
  lines.push(current)
  return `[\n${lines.join('\n')}\n${indent}]`
}

function entries(value: object, indent: string): string {
  return Object.entries(value)
    .map(([name, item]) => {
      const prefix = `${indent}${key(name)}: `
      return `${prefix}${print(item, indent, prefix.length + 1)},`
    })
    .join('\n')
}

function buildCode(options: Record<string, unknown>): string {
  const names = [type, 'Chart'].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
  const imports = [
    `import { ${names.join(', ')} } from '@tabler/charts'`,
    ...(options.download ? [`import '@tabler/charts/export'`] : []),
    `import '@tabler/charts/style.css'`,
  ]
  return `${imports.join('\n')}\n\nnew Chart('#chart', {\n  type: ${type},\n${entries(options, '  ')}\n})\n`
}

const TOKEN =
  /('(?:\\.|[^'\\])*')|\b(import|from|new|true|false|null|undefined)\b|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=:)/g
const TOKEN_CLASSES = ['', 'tok-string', 'tok-keyword', 'tok-number', 'tok-key']

/** The code with its strings, numbers, keywords and option names in spans. */
function highlight(code: string): DocumentFragment {
  const fragment = document.createDocumentFragment()
  let last = 0
  for (const match of code.matchAll(TOKEN)) {
    fragment.append(code.slice(last, match.index))
    const span = document.createElement('span')
    span.className =
      TOKEN_CLASSES[match.findIndex((group, i) => i > 0 && group !== undefined)] ?? ''
    span.textContent = match[0]
    fragment.append(span)
    last = match.index + match[0].length
  }
  fragment.append(code.slice(last))
  return fragment
}

// -- The page ---------------------------------------------------------------------

setupThemeSwitch()
document.querySelector('.site-nav a[href="/editor.html"]')?.setAttribute('aria-current', 'page')

const panel = document.getElementById('editor-controls') as HTMLFormElement
const host = document.getElementById('editor-chart') as HTMLElement
const codeBox = document.getElementById('editor-code') as HTMLElement
const copy = document.getElementById('editor-copy') as HTMLButtonElement

/** Per control: its row in the panel and how to show a value in its input. */
const rows = new Map<string, { row: HTMLElement; show(value: unknown): void }>()
const groups = new Map<string, HTMLFieldSetElement>()

function fieldset(title: string): HTMLFieldSetElement {
  const group = document.createElement('fieldset')
  group.className = 'editor-group'
  const legend = document.createElement('legend')
  legend.textContent = title
  group.append(legend)
  panel.append(group)
  return group
}

/** A row of radio buttons drawn as one segmented control. */
function segmented(
  name: string,
  labels: readonly string[],
  onPick: (index: number) => void,
): { element: HTMLElement; show(index: number): void } {
  const element = document.createElement('span')
  element.className = 'editor-segmented'
  const inputs = labels.map((text, index) => {
    const label = document.createElement('label')
    const input = document.createElement('input')
    input.type = 'radio'
    input.name = name
    input.addEventListener('change', () => onPick(index))
    label.append(input, text)
    element.append(label)
    return input
  })
  return {
    element,
    show(index) {
      for (const [i, input] of inputs.entries()) input.checked = i === index
    },
  }
}

function set(id: string, value: unknown): void {
  picked.set(id, value)
  refresh()
}

function addControl(control: Control): void {
  let group = groups.get(control.group)
  if (!group) {
    group = fieldset(control.group)
    groups.set(control.group, group)
  }
  const name = document.createElement('span')
  name.className = 'editor-label'
  name.textContent = control.label
  let row: HTMLElement
  let show: (value: unknown) => void

  if (control.kind === 'toggle') {
    const [off, on] = control.values ?? [false, true]
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.role = 'switch'
    input.className = 'editor-switch'
    input.addEventListener('change', () => set(control.id, input.checked ? on : off))
    row = document.createElement('label')
    row.append(name, input)
    show = (value) => {
      input.checked = value === on
    }
  } else if (control.kind === 'choice') {
    const { choices } = control
    const buttons = segmented(
      control.id,
      choices.map((choice) => choice.label),
      (index) => set(control.id, choices[index]?.value),
    )
    row = document.createElement('div')
    row.role = 'group'
    row.ariaLabel = control.label
    row.append(name, buttons.element)
    show = (value) => buttons.show(choices.findIndex((choice) => choice.value === value))
  } else {
    const input = document.createElement('input')
    input.type = 'range'
    Object.assign(input, { min: control.min, max: control.max, step: control.step })
    const output = document.createElement('output')
    input.addEventListener('input', () => set(control.id, Number(input.value)))
    row = document.createElement('label')
    row.append(name, input, output)
    show = (value) => {
      input.value = String(value)
      output.textContent = String(value)
    }
  }

  row.classList.add('editor-field', `editor-field-${control.kind}`)
  group.append(row)
  rows.set(control.id, { row, show })
}

// The chart type and the reset button come first; the options follow in their groups.
const typeIds = Object.keys(TYPES) as TypeId[]
const typeGroup = fieldset('Chart type')
const typeButtons = segmented(
  'type',
  typeIds.map((id) => TYPE_LABELS[id]),
  (index) => {
    type = typeIds[index] ?? 'line'
    refresh()
  },
)
typeGroup.append(typeButtons.element)
for (const control of CONTROLS) addControl(control)

const reset = document.createElement('button')
reset.type = 'button'
reset.className = 'editor-button'
reset.textContent = 'Reset options'
reset.addEventListener('click', () => {
  picked.clear()
  refresh()
})
panel.append(reset)
panel.addEventListener('submit', (event) => event.preventDefault())

let chart: Chart | undefined
let code = ''

/** Bring the panel, the chart and the code in line with the state. */
function refresh(): void {
  typeButtons.show(typeIds.indexOf(type))
  for (const control of CONTROLS) {
    const entry = rows.get(control.id)
    if (!entry) continue
    entry.row.hidden = !active(control)
    entry.show(context.get(control.id))
  }
  for (const group of groups.values()) {
    group.hidden = !group.querySelector('.editor-field:not([hidden])')
  }
  reset.disabled = picked.size === 0

  const options = buildOptions()
  const config = { type: TYPES[type], ...options } as unknown as ChartConfig
  if (chart) chart.setConfig(config)
  else chart = new Chart(host, config)

  code = buildCode(options)
  codeBox.replaceChildren(highlight(code))
  writeAddress()
}

copy.addEventListener('click', async () => {
  await navigator.clipboard?.writeText(code)
  copy.textContent = 'Copied'
  setTimeout(() => {
    copy.textContent = 'Copy'
  }, 1200)
})

readAddress()
refresh()
