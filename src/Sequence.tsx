import { ArrowUp, ArrowDown, X } from 'lucide-react'
import { clock, type Media } from './model'

type Props = {
  clips: Media[]
  selected?: Media
  pick: (clip: Media) => void
  change: (paths: string[]) => void
}

export function Sequence({ clips, selected, pick, change }: Props) {
  function move(from: number, to: number) {
    const paths = clips.map((m) => m.path)
    paths.splice(to, 0, ...paths.splice(from, 1))
    change(paths)
  }
  return (
    <div className="sequence">
      <div className="row">
        拼接顺序
        <span className="ml">
          {clips.length} 段 · {clock(clips.reduce((t, m) => t + m.duration, 0))}
        </span>
      </div>
      {clips.length < 2 && <p>在左侧按顺序勾选至少两个视频，再用箭头调整顺序。</p>}
      {clips.map((clip, i) => (
        <div className={'row clip' + (selected?.path === clip.path ? ' current' : '')} key={clip.path}>
          <button title={clip.path} onClick={() => pick(clip)}>
            <b>{i + 1}</b>
            <span className="ellipsis">{clip.name}</span>
            <small>{clock(clip.duration)}</small>
          </button>
          <button className="icon" title="上移" disabled={i === 0} onClick={() => move(i, i - 1)}>
            <ArrowUp />
          </button>
          <button
            className="icon"
            title="下移"
            disabled={i === clips.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ArrowDown />
          </button>
          <button
            className="icon"
            title="移出拼接"
            onClick={() => change(clips.filter((m) => m !== clip).map((m) => m.path))}
          >
            <X />
          </button>
        </div>
      ))}
    </div>
  )
}
