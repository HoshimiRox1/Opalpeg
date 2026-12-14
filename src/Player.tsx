import { useEffect, useRef, useState, type RefObject, type CSSProperties } from 'react'
import {
  Play,
  Pause,
  Maximize,
  Minimize,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Film,
  FastForward,
} from 'lucide-react'
import { clamp, clock, type Media } from './model'

type Props = {
  convert?: () => void
  media?: Media
  video: RefObject<HTMLVideoElement | null>
  time: number
  update: (n: number) => void
}
const fill = (p: number) => ({ '--fill': p + '%' }) as CSSProperties
export function Player({ media, video, time, update, convert }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [playing, play] = useState(false),
    [full, setFull] = useState(false),
    [err, error] = useState(false)
  const [volume, vol] = useState(0.7),
    [muted, mute] = useState(false),
    [rate, speed] = useState(1)
  const [fast, setFast] = useState(false)
  const hold = useRef<number>(0),
    click = useRef<number>(0),
    wasPlaying = useRef(false),
    boost = useRef(false)
  const duration = media?.duration || 0
  function toggle() {
    const v = video.current
    if (!v || !media || err) return
    if (v.paused) v.play().catch(() => {})
    else v.pause()
  }
  function skip(delta: number) {
    if (video.current) video.current.currentTime = clamp(video.current.currentTime + delta, 0, duration)
  }
  function changeVolume(n: number) {
    vol(clamp(n, 0, 1))
    mute(false)
  }
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else box.current?.requestFullscreen()
  }
  function reset() {
    clearTimeout(hold.current)
    if (!boost.current) return false
    boost.current = false
    setFast(false)
    const v = video.current
    if (v) {
      v.playbackRate = rate
      if (!wasPlaying.current) v.pause()
    }
    return true
  }
  useEffect(() => {
    play(false)
    error(false)
    update(0)
    boost.current = false
    setFast(false)
    return () => {
      clearTimeout(click.current)
      clearTimeout(hold.current)
    }
  }, [media])
  useEffect(() => {
    const v = video.current
    if (v) {
      v.volume = volume
      v.muted = muted
      v.playbackRate = rate
    }
  }, [volume, muted, rate, media])
  useEffect(() => {
    function fs() {
      setFull(!!document.fullscreenElement)
    }
    function key(e: KeyboardEvent) {
      if (
        !media ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement)?.closest('input,select,textarea')
      )
        return
      switch (e.code) {
        case 'Space':
          if (!e.repeat) toggle()
          break
        case 'ArrowLeft':
          skip(-5)
          break
        case 'ArrowRight':
          skip(5)
          break
        case 'ArrowUp':
          changeVolume(volume + 0.05)
          break
        case 'ArrowDown':
          changeVolume(volume - 0.05)
          break
        case 'KeyM':
          mute(!muted)
          break
        case 'KeyF':
          fullscreen()
          break
        default:
          return
      }
      e.preventDefault()
    }
    document.addEventListener('fullscreenchange', fs)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('fullscreenchange', fs)
      window.removeEventListener('keydown', key)
    }
  })
  return (
    <div className="player" ref={box} onWheel={(e) => changeVolume(volume - Math.sign(e.deltaY) * 0.05)}>
      {media ? (
        <>
          <video
            key={media.url}
            ref={video}
            src={media.url}
            playsInline
            onTimeUpdate={(e) => update(e.currentTarget.currentTime)}
            onPlay={() => play(true)}
            onPause={() => play(false)}
            onError={() => error(true)}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget
              v.volume = volume
              v.muted = muted
              v.playbackRate = rate
              if (!v.videoWidth) error(true)
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              hold.current = window.setTimeout(() => {
                const v = video.current
                if (!v || err) return
                wasPlaying.current = !v.paused
                boost.current = true
                setFast(true)
                v.playbackRate = 2
                v.play().catch(() => {})
              }, 380)
            }}
            onPointerUp={(e) => {
              if (e.button === 0 && !reset()) {
                clearTimeout(click.current)
                click.current = window.setTimeout(toggle, 255)
              }
            }}
            onPointerCancel={reset}
            onDoubleClick={() => {
              clearTimeout(click.current)
              fullscreen()
            }}
          />
          {err && (
            <div className="empty">
              <Film />
              此格式暂不支持直接预览，仍可导出
              {convert && (
                <button className="solid" onClick={convert}>
                  使用 GPU 生成临时预览
                </button>
              )}
            </div>
          )}
          {fast && (
            <span className="boost">
              <FastForward /> 2× 播放
            </span>
          )}
        </>
      ) : (
        <div className="empty">
          <Film />
          添加视频以开始预览
        </div>
      )}
      <div className="controls">
        <input
          aria-label="播放进度"
          className="seek"
          type="range"
          value={time}
          min={0}
          max={duration || 1}
          step=".001"
          style={fill((time / (duration || 1)) * 100)}
          onChange={(e) => {
            if (video.current) {
              video.current.currentTime = +e.target.value
              update(+e.target.value)
            }
          }}
        />
        <div className="row">
          <button className="play" title={playing ? '暂停 (空格)' : '播放 (空格)'} onClick={toggle}>
            {playing ? <Pause /> : <Play />}
          </button>
          <button title="后退 5 秒" onClick={() => skip(-5)}>
            <RotateCcw />
          </button>
          <button title="快进 5 秒" onClick={() => skip(5)}>
            <RotateCw />
          </button>
          <span className="timer">
            {clock(time)} <i>/</i> {clock(duration)}
          </span>
          <select className="ml" title="播放速度" value={rate} onChange={(e) => speed(+e.target.value)}>
            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
          <button title="静音 (M)" onClick={() => (volume ? mute(!muted) : changeVolume(0.7))}>
            {muted || !volume ? <VolumeX /> : <Volume2 />}
          </button>
          <input
            aria-label="音量"
            type="range"
            min="0"
            max="1"
            step=".01"
            value={muted ? 0 : volume}
            style={fill(muted ? 0 : volume * 100)}
            onChange={(e) => changeVolume(+e.target.value)}
          />
          <button title="全屏 (F)" onClick={fullscreen}>
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
    </div>
  )
}
