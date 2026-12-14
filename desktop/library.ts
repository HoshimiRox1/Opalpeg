import path from 'node:path'
import type { Media } from '../src/model'

const identity = (value: string) => (process.platform === 'win32' ? value.toLowerCase() : value)

// Compute the same relative path for display and export. A later import of a
// parent directory absorbs existing children without creating duplicate jobs.
export function organize(existing: Media[], imported: Media[]) {
  const files = new Map<string, Media>()
  const sources = new Map<string, string>()
  for (const item of [...existing, ...imported]) {
    files.set(identity(item.path), item)
    if (!item.sample) {
      const root = item.root || item.folder
      sources.set(identity(root), root)
    }
  }
  const names = new Map<string, string>()
  const used = new Set<string>()
  if ([...files.values()].some((m) => m.sample)) used.add('示例素材')
  function label(root: string) {
    const key = identity(root)
    if (names.has(key)) return names.get(key)!
    const base = path.basename(root) || root.replace(/[:\\/]/g, '') || '视频'
    let name = base,
      n = 1
    while (used.has(name.toLowerCase())) name = base + ' (' + n++ + ')'
    used.add(name.toLowerCase())
    names.set(key, name)
    return name
  }
  return [...files.values()].map((m) => {
    if (m.sample) return { ...m, folders: ['示例素材'] }
    let root = m.folder
    for (let p = m.folder; ; p = path.dirname(p)) {
      root = sources.get(identity(p)) || root
      if (path.dirname(p) === p) break
    }
    const parts = path.relative(root, m.folder).split(path.sep).filter(Boolean)
    return { ...m, root, folders: [label(root), ...parts] }
  })
}
