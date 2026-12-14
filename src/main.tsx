import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Scissors,
  Shrink,
  Eraser,
  Split,
  Combine,
  Clapperboard,
  Settings2,
  Minus,
  Square,
  X,
  Copy,
  Check,
  Terminal,
  FolderOpen,
  Download,
  Keyboard,
  Folder,
  RotateCcw,
  AlertCircle,
  FileVideo,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  type Tool,
  type Media,
  type Engine,
  type Settings,
  type Plan,
  type Range,
  defaultSettings,
  tools,
} from './model'
import { Library } from './Library'
import { Player } from './Player'
import { Timeline } from './Timeline'
import { SettingsPanel, titles } from './Settings'
import logo from './logo.svg'
import './style.css'

const icons = {
  trim: Scissors,
  compress: Shrink,
  clean: Eraser,
  split: Split,
  merge: Combine,
  gif: Clapperboard,
}
const opal = window.opal
const formatError = (e: unknown) =>
  String(e).replace(/^.*?Error invoking remote method .*?: Error: /, '')
function Toolbar({ tool, choose, busy }: { tool: Tool; choose: (t: Tool) => void; busy: boolean }) {
  const help = useRef<HTMLDialogElement>(null)
  return (
    <header>
      <div className="logo">
        <img src={logo} />
        Opalpeg
      </div>
      <nav>
        {(Object.keys(tools) as Tool[]).map((t) => {
          const Icon = icons[t]
          return (
            <button
              key={t}
              disabled={busy}
              onClick={() => choose(t)}
              className={tool === t ? 'active' : ''}
            >
              <Icon />
              {tools[t]}
            </button>
          )
        })}
      </nav>
      <div className="window">
        <button title="快捷键与使用帮助" onClick={() => help.current?.showModal()}>
          <Keyboard />
        </button>
        <i />
        <button title="最小化" onClick={() => opal.control('min')}>
          <Minus />
        </button>
        <button title="最大化 / 还原" onClick={() => opal.control('max')}>
          <Square />
        </button>
        <button title="关闭" onClick={() => opal.control('close')}>
          <X />
        </button>
      </div>
      <dialog
        ref={help}
        onClick={(e) => {
          if (e.target === help.current) help.current?.close()
        }}
      >
        <div className="row">
          <h2>播放快捷键</h2>
          <button className="icon ml" onClick={() => help.current?.close()}>
            <X />
          </button>
        </div>
        {Object.entries({
          '单击画面 / 空格': '播放或暂停',
          长按画面: '临时 2 倍速',
          '← / →': '后退 / 快进 5 秒',
          '滚轮 / ↑ / ↓': '调整音量',
          M: '静音或恢复',
          '双击画面 / F': '切换全屏',
          Esc: '退出全屏',
        }).map(([a, b]) => (
          <div key={a} className="help">
            {b}
            <kbd>{a}</kbd>
          </div>
        ))}
        <p>拖动时间轴两端选择范围，时间框支持输入秒数或时分秒。每次处理当前素材，重名文件自动编号。</p>
        <p>精确剪辑和压缩需要可用的 GPU 编码器。自动解码、滤镜、音频处理与 GIF 生成可能使用 CPU。</p>
      </dialog>
    </header>
  )
}

function Command({ text }: { text: string }) {
  const [copied, copy] = useState(false),
    [expand, show] = useState(false)
  return (
    <section className={'card command ' + (expand ? 'expanded' : '')}>
      <div className="row">
        <Terminal />
        <h2>FFmpeg 命令</h2>
        <button
          className="ml link"
          disabled={!text}
          onClick={async () => {
            await navigator.clipboard.writeText(text)
            copy(true)
            setTimeout(() => copy(false), 1400)
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? '已复制' : '复制'}
        </button>
        <button className="icon" title={expand ? '收起' : '展开命令'} onClick={() => show(!expand)}>
          {expand ? <ChevronDown /> : <ChevronUp />}
        </button>
      </div>
      <code>{text || '选择视频后显示命令'}</code>
    </section>
  )
}
type Result = { ok: boolean; message: string }
function App() {
  const [tool, switchTo] = useState<Tool>('trim'),
    [items, list] = useState<Media[]>([]),
    [media, select] = useState<Media>()
  const [engine, engineState] = useState<Engine>(),
    [dir, directory] = useState(''),
    [time, update] = useState(0)
  const [ranges, setRanges] = useState<Record<string, Range>>({}),
    [options, configure] = useState<Record<string, Settings>>({})
  const [plan, preview] = useState<Plan>(),
    [progress, percent] = useState(0),
    [busy, processing] = useState(false)
  const [result, status] = useState<Result>()
  const video = useRef<HTMLVideoElement>(null)
  const ranged = tool === 'trim' || tool === 'gif'
  const id = tool + ':' + media?.path
  const key = tool === 'compress' ? id : tool
  const s = useMemo(() => options[key] || defaultSettings(tool, media), [options, key, tool, media])
  const [converting, convert] = useState(false)
  const [proxies, setProxies] = useState<Record<string, string>>({})
  const playable = useMemo(
    () => (media && proxies[media.path] ? { ...media, url: proxies[media.path] } : media),
    [media, proxies]
  )
  async function makePreview() {
    if (!media || busy) return
    reset()
    processing(true)
    convert(true)
    try {
      const url = await opal.makePreview(media.path)
      setProxies({ ...proxies, [media.path]: url })
    } catch (e) {
      fail(formatError(e))
    } finally {
      processing(false)
      convert(false)
      percent(0)
    }
  }
  const range = useMemo(
    () =>
      ranges[id] ||
      (media?.sample && media.name === 'coast.mp4' && ranged
        ? { start: 3, end: 19 }
        : { start: 0, end: media?.duration || 0 }),
    [ranges, id, media, ranged]
  )
  const job = useMemo(
    () => media && { ...s, ...range, tool, input: media.path },
    [media, s, tool, range]
  )
  function reset() {
    status(undefined)
    percent(0)
  }
  function fail(message: string) {
    status({ ok: false, message })
  }
  function pick(m?: Media) {
    if (media !== m) {
      select(m)
      reset()
    }
  }
  function seek(n: number) {
    if (video.current && !video.current.error) video.current.currentTime = n
    update(n)
  }
  useEffect(() => {
    opal
      .init()
      .then(({ samples, dir }) => {
        directory(dir)
        list((prev) => [...prev, ...samples])
        select((prev) => prev || samples[0])
      })
      .catch((e) => fail(formatError(e)))
    opal
      .engine()
      .then(engineState)
      .catch((e) => fail(formatError(e)))
    return opal.progress(percent)
  }, [])
  useEffect(() => {
    let active = true
    preview(undefined)
    if (job)
      opal
        .preview(job)
        .then((p) => {
          if (active) preview(p)
        })
        .catch((e) => {
          if (active) fail(formatError(e))
        })
    return () => {
      active = false
    }
  }, [job, dir, result?.ok])
  function remove(m?: Media) {
    const next = m ? items.filter((v) => v !== m) : []
    list(next)
    if (!m || m === media) pick(next[0])
    if (!m) {
      setRanges({})
      setProxies({})
    } else
      setRanges((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([key]) => !key.endsWith(':' + m.path)))
      )
  }
  async function run() {
    if (!job || !plan || plan.error) return
    processing(true)
    reset()
    try {
      const files = await opal.run(job)
      status({ ok: true, message: files.map((p) => p.split(/[\\/]/).pop()).join('、') })
    } catch (e) {
      fail(formatError(e))
      percent(0)
    } finally {
      processing(false)
    }
  }
  const error = engine?.error || plan?.error
  return (
    <>
      <Toolbar
        tool={tool}
        busy={busy}
        choose={(t) => {
          switchTo(t)
          reset()
        }}
      />
      <main>
        <Library
          items={items}
          selected={media}
          engine={engine}
          busy={busy}
          fail={fail}
          remove={remove}
          pick={pick}
          add={(arr) => {
            const seen = new Set(items.map((m) => m.path))
            list((prev) => [...arr.filter((m) => !seen.has(m.path)), ...prev])
            pick(items.find((m) => m.path === arr[0].path) || arr[0])
          }}
        />
        <article>
          <div className="preview">
            <div className="row caption">
              <FileVideo />
              <h2 className="ellipsis">{media?.name || '视频预览'}</h2>
              {media && (
                <span className="ml">
                  {media.width} × {media.height} <i /> {media.fps} fps
                </span>
              )}
            </div>
            <Player
              media={playable}
              convert={!busy && engine?.devices.length && playable === media ? makePreview : undefined}
              video={video}
              time={time}
              update={update}
            />
          </div>
          <Timeline
            video={video}
            media={playable}
            time={time}
            editable={ranged}
            busy={busy}
            seek={seek}
            range={range}
            change={(r) => {
              reset()
              setRanges((prev) => ({ ...prev, [id]: r }))
            }}
          />
          <Command text={plan?.command || ''} />
        </article>
        <aside className="card side">
          <div className="row sideTitle">
            <Settings2 />
            <h2>{titles[tool]}设置</h2>
            <button
              title="重置设置"
              className="icon ml"
              disabled={busy}
              onClick={() => {
                configure({ ...options, [key]: defaultSettings(tool, media) })
                setRanges({ ...ranges, [id]: { start: 0, end: media?.duration || 0 } })
                reset()
              }}
            >
              <RotateCcw />
            </button>
          </div>
          <fieldset disabled={busy} className="form">
            <SettingsPanel
              tool={tool}
              s={s}
              set={(v) => {
                configure({ ...options, [key]: { ...s, ...v } })
                reset()
              }}
              range={range}
              change={(r) => {
                reset()
                setRanges((prev) => ({ ...prev, [id]: r }))
              }}
              time={time}
              seek={seek}
              media={media}
              engine={engine}
            />
          </fieldset>
          <div className="export">
            <div className="row">
              导出目录
              <button
                className="ml link"
                title={dir}
                onClick={() =>
                  opal
                    .openDirectory()
                    .then((e) => {
                      if (e) fail(e)
                    })
                    .catch((e) => fail(formatError(e)))
                }
              >
                打开目录
              </button>
            </div>
            <button
              className="directory"
              disabled={busy}
              title={dir}
              onClick={async () => {
                directory(await opal.directory())
                reset()
              }}
            >
              <Folder />
              <span>{dir}</span>
              <FolderOpen className="ml" />
            </button>
            {result && (
              <div className={'message ' + (result.ok ? 'ok' : '')}>
                <div>{result.ok ? '已导出 ' + result.message : result.message}</div>
                <button className="icon" onClick={reset}>
                  <X />
                </button>
              </div>
            )}
            {error && !result && (
              <div className="message">
                <AlertCircle />
                {error}
              </div>
            )}
            <div className="row status">
              {converting ? '正在生成预览…' : busy ? '正在处理…' : result?.ok ? '处理完成' : '处理进度'}
              <span className="ml">{progress}%</span>
            </div>
            <progress value={progress} max="100" />
            <button
              className={'solid action ' + (busy ? 'cancel' : '')}
              disabled={!busy && (!plan || !!error)}
              onClick={busy ? () => opal.cancel() : run}
            >
              {busy ? (
                <>
                  <Square />
                  取消处理
                </>
              ) : (
                <>
                  <Download />
                  开始{tool === 'gif' ? '制作 GIF' : titles[tool]}
                </>
              )}
            </button>
          </div>
        </aside>
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
