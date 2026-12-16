import type { Chart } from '../chart.ts'

/** The place of one chart among the charts of its `sync` group. */
export interface Membership {
  /** Join the group `name`, leaving the one before; no name is no group. */
  join(name: string | undefined): void
  leave(): void
  /** The charts of the group, this one included, in the order they joined; none without a group. */
  charts(): Chart<object>[]
}

/**
 * Charts by `sync` group, for one plugin: its charts of a group find each
 * other here. They are held weakly, so a chart taken out without `destroy()`
 * is let go, and a group ends with its last chart.
 */
export function chartGroups(): (chart: Chart<object>) => Membership {
  const groups = new Map<string, Set<WeakRef<Chart<object>>>>()
  return (chart) => {
    const self = new WeakRef(chart)
    let joined: string | undefined
    const leave = () => {
      const group = joined && groups.get(joined)
      if (group) {
        group.delete(self)
        if (group.size === 0) groups.delete(joined as string)
      }
      joined = undefined
    }
    return {
      join(name) {
        if ((name || undefined) === joined) return
        leave()
        if (!name) return
        joined = name
        groups.set(name, (groups.get(name) ?? new Set()).add(self))
      },
      leave,
      charts() {
        const group = joined ? groups.get(joined) : undefined
        const list: Chart<object>[] = []
        for (const ref of group ?? []) {
          const member = ref.deref()
          if (member) list.push(member)
          else group?.delete(ref)
        }
        return list
      },
    }
  }
}
