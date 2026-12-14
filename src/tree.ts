import type { Media } from './model'

export interface Branch {
  name: string
  key: string
  children: Map<string, Branch>
  files: Media[]
  members: Media[]
}

export function makeTree(items: Media[]) {
  const roots = new Map<string, Branch>()
  for (const item of items) {
    let children = roots
    let parent: Branch | undefined
    let key = ''
    for (const name of item.folders || [item.folder]) {
      key += '/' + name
      let branch = children.get(name)
      if (!branch) {
        branch = { name, key, children: new Map(), members: [], files: [] }
        children.set(name, branch)
      }
      branch.members.push(item)
      children = branch.children
      parent = branch
    }
    parent?.files.push(item)
  }
  return roots
}

export function markFiles(selection: Set<string>, items: Media[], value: boolean) {
  const next = new Set(selection)
  for (const item of items) {
    if (value) next.add(item.path)
    else next.delete(item.path)
  }
  return next
}
