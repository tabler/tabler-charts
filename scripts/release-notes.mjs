/**
 * Build the body of the GitHub release of a version, by default the one in
 * packages/core/package.json: the hand-written intro from
 * .github/release-notes/<version>.md, when there is one, and under it the
 * changes of that version from the packages' changelogs.
 *
 * A changeset that lists several packages lands in the changelog of each, so
 * every entry is shown once, under the first package that has it: core, then
 * the adapters. "Updated dependencies" lines are left out.
 *
 * Run: pnpm release-notes [version] [outputFile]
 * Without a version it takes the current one, without a file it prints to stdout.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const ROOT = new URL('../', import.meta.url)
const SECTIONS = [
  ['core', 'Core changes'],
  ['react', 'React changes'],
  ['vue', 'Vue changes'],
  ['elements', 'Web Component changes'],
  ['bootstrap', 'Bootstrap changes'],
]

const read = (path) => readFileSync(new URL(path, ROOT), 'utf8')

/** The `## <version>` block of a changelog, without its heading. */
function versionBlock(changelog, version) {
  const lines = changelog.split('\n')
  const start = lines.indexOf(`## ${version}`)
  if (start === -1) return []
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => line.startsWith('## '))
  return end === -1 ? rest : rest.slice(0, end)
}

/** Every top-level bullet with the lines indented under it, as one flat list. */
function bullets(lines) {
  const entries = []
  for (const line of lines) {
    if (line.startsWith('- ')) entries.push(line)
    else if (line.startsWith('  ') && entries.length > 0) entries.push(`${entries.pop()}\n${line}`)
  }
  return entries.filter((entry) => !entry.startsWith('- Updated dependencies'))
}

const args = process.argv.slice(2)
const version = /^\d+\.\d+\.\d+/.test(args[0] ?? '')
  ? args.shift()
  : JSON.parse(read('packages/core/package.json')).version
const intro = `.github/release-notes/${version}.md`
const parts = existsSync(new URL(intro, ROOT)) ? [read(intro).trim()] : []

const seen = new Set()
for (const [dir, title] of SECTIONS) {
  const entries = bullets(versionBlock(read(`packages/${dir}/CHANGELOG.md`), version)).filter(
    (entry) => !seen.has(entry),
  )
  for (const entry of entries) seen.add(entry)
  if (entries.length > 0) parts.push(`## ${title}\n\n${entries.join('\n')}`)
}

const body = `${parts.join('\n\n')}\n`
const [output] = args
if (output) writeFileSync(output, body)
else process.stdout.write(body)
