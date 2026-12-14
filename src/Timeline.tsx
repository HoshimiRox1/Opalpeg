import { useState, useRef, useEffect, type RefObject, type PointerEvent } from 'react'
import { RotateCcw, Timer, PlayCircle, PauseCircle } from 'lucide-react'
import { clock, clamp, type Media, type Range } from './model'

function Filmstrip({ media }: { media?: Media }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = canvas.current!,
      ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    if (!media) return
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'auto'
    v.src = media.url
    let index = 0
    const seek = () => {
      v.currentTime = ((index + 0.5) * v.duration) / 10
    }
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration)) seek()
    }
    v.onseeked = () => {
      const side = Math.min(v.videoWidth, v.videoHeight * 1.35)
      ctx.drawImage(v, (v.videoWidth - side) / 2, 0, side, v.videoHeight, 160 * index, 0, 160, 120)
      if (++index < 10) seek()
    }
    return () => {
      v.onloadedmetadata = v.onseeked = null
      v.removeAttribute('src')
      v.load()
    }
  }, [media])
  return <canvas ref={canvas} width="1600" height="120" />
}
type Props = {
  video: RefObject<HTMLVideoElement | null>
  media?: Media
  time: number
  range: Range
  editable: boolean
  seek: (n: number) => void
  change: (r: Range) => void
  busy: boolean
}
export function Timeline({ media, time, range, editable, seek, change, busy, video }: Props) {
  const [audition, preview] = useState(false)
  useEffect(() => {
    const player = video.current
    if (!player || !audition) return
    const stop = () => preview(false)
    let frame = 0
    function watch() {
      if (!player) return
      if (player.currentTime >= range.end) {
        player.pause()
        player.currentTime = range.end
        stop()
      } else frame = requestAnimationFrame(watch)
    }
    player.addEventListener('pause', stop)
    player.currentTime = range.start
    player
      .play()
      .then(() => {
        if (!player.paused) watch()
      })
      .catch(stop)
    return () => {
      player.removeEventListener('pause', stop)
      cancelAnimationFrame(frame)
      player.pause()
    }
  }, [audition, video, range, media])
  useEffect(() => preview(false), [media, editable, range])

  const [drag, setDrag] = useState<'start' | 'end' | 'seek' | null>(null)
  const dur = media?.duration || 1,
    pct = (n: number) => clamp((n * 100) / dur, 0, 100) + '%'
  function move(e: PointerEvent<HTMLDivElement>, edge = drag) {
    if (!edge || !media) return
    const rect = e.currentTarget.getBoundingClientRect()
    const n = Math.round(clamp((e.clientX - rect.left) / rect.width, 0, 1) * dur * 1000) / 1000
    if (edge === 'seek') seek(n)
    else if (!busy) {
      const next =
        edge === 'start' ? clamp(n, 0, Math.max(0, range.end - 0.01)) : clamp(n, range.start + 0.01, dur)
      change({ ...range, [edge]: next })
      seek(next)
    }
  }
  return (
    <section className="timeline card">
      <div className="row">
        <h2>{editable ? '剪辑时间轴' : '视频时间轴'}</h2>
        {editable && (
          <>
            <span className="pill">
              <Timer />
              {clock(range.end - range.start, true)}
            </span>
            <button className="link ml" disabled={!media} onClick={() => preview(!audition)}>
              {audition ? (
                <>
                  <PauseCircle />
                  暂停
                </>
              ) : (
                <>
                  <PlayCircle />
                  预览选段
                </>
              )}
            </button>
            <button
              className="link"
              disabled={busy || !media}
              onClick={() => change({ start: 0, end: dur })}
            >
              <RotateCcw />
              重置区间
            </button>
          </>
        )}
      </div>
      <div
        className="track"
        onPointerDown={(e) => {
          if (e.button !== 0 || !media) return
          const edge = (e.target as HTMLElement).closest('[data-edge]')?.getAttribute('data-edge') as
            'start' | 'end' | null
          e.currentTarget.setPointerCapture(e.pointerId)
          setDrag(edge || 'seek')
          move(e, edge || 'seek')
        }}
        onPointerMove={(e) => move(e)}
        onLostPointerCapture={() => setDrag(null)}
      >
        <div className="ruler">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i}>{clock(((media?.duration || 0) * i) / 6)}</span>
          ))}
        </div>
        <div className="ticks" />
        <div className="strip">
          <Filmstrip media={media} />
          {media && editable && (
            <div
              className="shade"
              style={{
                background: `linear-gradient(90deg,#0d1b3399 ${pct(range.start)}, transparent ${pct(range.start)} ${pct(range.end)}, #0d1b3399 ${pct(range.end)})`,
              }}
            />
          )}
          {media && editable && (
            <div className="selection" style={{ left: pct(range.start), right: pct(dur - range.end) }}>
              <b title="拖动设置起点" data-edge="start" />
              <b title="拖动设置终点" data-edge="end" />
            </div>
          )}
          {media && <i className="head" style={{ left: pct(time) }} />}
        </div>
      </div>
    </section>
  )
}
