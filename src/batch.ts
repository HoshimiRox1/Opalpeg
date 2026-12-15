import {
  defaultSettings,
  type Job,
  type Media,
  type Range,
  type Settings,
  type Tool,
  type QueueReport,
} from './model'

export function getRange(m: Media | undefined, tool: Tool, ranges: Record<string, Range>): Range {
  const selected = ranges[tool + ':' + m?.path]
  if (selected) return selected
  if (m?.sample && m.name === 'coast.mp4' && (tool === 'trim' || tool === 'gif'))
    return { start: 3, end: 19 }
  return { start: 0, end: m?.duration || 0 }
}

export function jobsFor(
  targets: Media[],
  batch: boolean,
  tool: Tool,
  settings: Settings,
  ranges: Record<string, Range>,
  autoRate: boolean
): Job[] {
  if (tool === 'join') {
    if (targets.length < 2) return []
    return [
      {
        ...settings,
        tool,
        input: targets[0].path,
        clips: targets.map((m) => m.path),
        start: 0,
        end: targets.reduce((t, m) => t + m.duration, 0),
      },
    ]
  }
  return targets.map((m) => ({
    ...settings,
    ...(autoRate ? { bitrate: defaultSettings(tool, m).bitrate } : {}),
    ...getRange(m, tool, ranges),
    input: m.path,
    tool,
    batch,
  }))
}

export function summarize(report: QueueReport, total: number, batch: boolean) {
  const { succeeded, failures, cancelled, outputs } = report
  const ok = !cancelled && !failures.length
  if (!batch)
    return {
      ok,
      message: cancelled
        ? '已取消'
        : failures[0]?.message || outputs.map((p) => p.split(/[\\/]/).pop()).join('、'),
    }
  const lines = [
    (cancelled ? '已取消 · ' : '') +
      '成功 ' +
      succeeded +
      ' 项 · 失败 ' +
      failures.length +
      ' 项' +
      (cancelled ? ' · 未完成 ' + (total - succeeded - failures.length) + ' 项' : ''),
  ]
  for (const f of failures) lines.push(f.input + '\n' + f.message)
  return { ok, message: lines.join('\n\n') }
}
