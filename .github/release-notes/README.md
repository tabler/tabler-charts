# Release notes

The Release workflow writes the body of the GitHub release from two parts.

The first part is the intro: the file in this directory named after the version, for example `0.5.0.md`. Every minor release gets one. A patch release gets one only when it has something users should hear about.

The second part is the list of changes, from `## Core changes` to `## Bootstrap changes`. `pnpm release-notes` builds it from the `CHANGELOG.md` files of the five packages. A changeset that lists several packages is shown once, under the first of them. Don't write these lists by hand.

The pull request `chore: version packages` shows the same text, so you can read the notes before the release. It has a warning when a minor release has no intro.

**The intro and its pictures have to be on `main` before that pull request is merged.** The workflow reads the intro from the commit it publishes.

## What goes in the intro

Take the facts from the changesets in `.changeset/` and check every option name in the source. Then follow the newest intro:

1. One paragraph: what the release is about, and roughly how many changes it has.
2. A `##` section per new feature, the most important first. The picture comes right after the heading, then two to four sentences: what it is, when to use it, and the option that turns it on.
3. A `---` line.
4. The smaller changes, grouped by theme, a short paragraph each.
5. `## Upgrading`, always last: what can break and what looks different.

Write simple English, to the reader ("you can"), without marketing words.

## Pictures

Make them with `apps/screenshots` (`pnpm screenshots <page>`). Copy the light and the dark file here as `<version>-<feature>.png` and `<version>-<feature>-dark.png`, or `.gif` for an animation. Use the normal size, not `@2x`.

Link them by their raw URL on `main`, in a `<picture>`, so that GitHub shows the one for the reader's color mode:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/tabler/tabler-charts/main/.github/release-notes/0.5.0-bullet-dark.png">
  <img alt="Bullet chart" src="https://raw.githubusercontent.com/tabler/tabler-charts/main/.github/release-notes/0.5.0-bullet.png">
</picture>
```

Link the branch, not the tag: a tag such as `@tabler/charts@0.5.0` has a slash, which the raw URL reads as part of the path. Don't delete or rename pictures of past releases, because the published notes still load them from here.

## Fixing a published release

Edit the release on GitHub. The workflow writes the body once, so a later change to the file here does not reach it. `pnpm release-notes 0.4.0 notes.md` builds the whole body of an older version, ready for `gh release edit`.
