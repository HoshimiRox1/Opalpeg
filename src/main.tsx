import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ListVideo,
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
  type TaskProgress,
  type Range,
  defaultSettings,
  tools,
} from './model'
import { getRange, jobsFor, summarize } from './batch'
import { Sequence } from './Sequence'
import { Library } from './Library'
import { Player } from './Player'
import { Timeline } from './Timeline'
import { SettingsPanel, titles } from './Settings'
import logo from './logo.svg'
import './style.css'

const icons = {
  join: ListVideo,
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
        <p>
          拖动时间轴两端选择范围，时间框支持输入秒数或时分秒。拼接按勾选顺序生成一段视频。其他工具未勾选时处理当前素材。勾选视频或文件夹后，按目录批量导出，重名文件自动编号。
        </p>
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
  const [checked, check] = useState(new Set<string>())
  const [current, showTask] = useState<TaskProgress>()
  const [batchRate, setBatchRate] = useState<number>()
  const joining = tool === 'join'
  const [recent, setRecent] = useState(0)
  const [reading, setReading] = useState(false)
  const batch = !joining && checked.size > 0
  const targets = useMemo(() => {
    if (!joining) return batch ? items.filter((m) => checked.has(m.path)) : media ? [media] : []
    const lookup = new Map(items.map((m) => [m.path, m]))
    return Array.from(checked, (path) => lookup.get(path)!).filter(Boolean)
  }, [joining, batch, checked, items, media])
  const [result, status] = useState<Result>()
  const video = useRef<HTMLVideoElement>(null)
  const ranged = tool === 'trim' || tool === 'gif'
  const id = tool + ':' + media?.path
  const key = tool === 'compress' && !batch ? id : tool
  const autoRate = batch && tool === 'compress' && batchRate === undefined
  const s = useMemo(() => {
    const defaults = defaultSettings(tool, media)
    const saved = options[key] || defaults
    return batch && tool === 'compress' ? { ...saved, bitrate: batchRate ?? defaults.bitrate } : saved
  }, [options, key, tool, media, batch, batchRate])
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
  const range = useMemo(() => getRange(media, tool, ranges), [media, tool, ranges])
  const jobs = useMemo(
    () => jobsFor(targets, batch, tool, s, ranges, autoRate),
    [targets, batch, tool, s, ranges, autoRate]
  )
  const job = jobs.find((j) => j.input === media?.path) || jobs[0]
  const silentCount =
    tool === 'split' && s.splitOutput !== '仅画面' ? targets.filter((m) => !m.audio).length : 0
  function reset() {
    status(undefined)
    showTask(undefined)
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
        list((prev) => (prev.length ? prev : samples))
        select((prev) => prev || samples[0])
      })
      .catch((e) => fail(formatError(e)))
    opal
      .engine()
      .then(engineState)
      .catch((e) => fail(formatError(e)))
    return opal.progress((task) => {
      showTask((last) => ({ ...task, command: task.command ?? last?.command }))
      percent(Math.floor((task.index * 100 + task.percent) / task.total))
    })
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
  function remove(members: Media[]) {
    const removed = new Set(members.map((item) => item.path))
    const remaining = items.filter((item) => !removed.has(item.path))
    opal.forget([...removed])
    list(remaining)
    if (!remaining.length) setRecent(0)
    check(new Set([...checked].filter((path) => !removed.has(path))))
    if (media && removed.has(media.path)) select(remaining[0])
    reset()

    // Per-file settings use "tool:absolute path". Keep settings shared by the whole panel.
    const keep = ([key]: [string, unknown]) => !removed.has(key.slice(key.indexOf(':') + 1))
    setRanges((prev) => Object.fromEntries(Object.entries(prev).filter(keep)))
    configure((prev) => Object.fromEntries(Object.entries(prev).filter(keep)))
    setProxies((prev) => Object.fromEntries(Object.entries(prev).filter(([path]) => !removed.has(path))))
  }
  async function resume(next: Tool) {
    setReading(true)
    try {
      const { items, paths } = await opal.resume()
      list(items)
      select(items[0])
      check(new Set(paths.length > 1 || items[0].folder !== items[0].outputRoot ? paths : []))
      switchTo(next)
      reset()
      if (paths.length < recent) fail('部分结果无法读取，已载入 ' + paths.length + ' 个视频。')
      setRecent(0)
    } catch (e) {
      fail(formatError(e))
    } finally {
      setReading(false)
    }
  }
  async function run() {
    if (!job || !plan || error || busy) return
    processing(true)
    reset()
    try {
      const report = await opal.run(jobs)
      setRecent(report.videos)
      status(summarize(report, jobs.length, batch))
      if (!report.cancelled) percent(100)
    } catch (e) {
      fail(formatError(e))
      percent(0)
    } finally {
      processing(false)
    }
  }
  const error =
    engine?.error || (batch && silentCount > 0 && silentCount < jobs.length ? undefined : plan?.error)
  const locked = busy || reading
  const command = busy && !converting && current?.command ? current.command : plan?.command || ''
  return (
    <>
      <Toolbar
        tool={tool}
        busy={locked}
        choose={(t) => {
          switchTo(t)
          reset()
        }}
      />
      <main>
        <Library
          joining={joining}
          items={items}
          selected={media}
          checked={checked}
          check={(paths) => {
            check(paths)
            reset()
          }}
          engine={engine}
          busy={locked}
          fail={fail}
          remove={remove}
          pick={pick}
          add={(arr) => {
            list(arr)
            pick(arr[0])
            const paths = new Set(arr.map((m) => m.path))
            check((prev) => new Set([...prev].filter((p) => paths.has(p))))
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
              convert={!locked && engine?.devices.length && playable === media ? makePreview : undefined}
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
            busy={locked}
            seek={seek}
            range={range}
            change={(r) => {
              reset()
              setRanges((prev) => ({ ...prev, [id]: r }))
            }}
          />
          <Command text={command} />
        </article>
        <aside className="card side">
          <div className="row sideTitle">
            <Settings2 />
            <h2>{titles[tool]}设置</h2>
            <button
              title="重置设置"
              className="icon ml"
              disabled={locked}
              onClick={() => {
                if (batch && tool === 'compress') setBatchRate(undefined)
                configure({ ...options, [key]: defaultSettings(tool, media) })
                setRanges({ ...ranges, [id]: { start: 0, end: media?.duration || 0 } })
                reset()
              }}
            >
              <RotateCcw />
            </button>
          </div>
          <fieldset key={tool} disabled={locked} className="form">
            {joining && (
              <Sequence
                clips={targets}
                selected={media}
                pick={pick}
                change={(paths) => {
                  check(new Set(paths))
                  reset()
                }}
              />
            )}
            {batch && (
              <div className="batchNote">
                <b>已勾选 {jobs.length} 个视频</b>
                {ranged
                  ? '各视频分别设置时间区间，其余参数共用。'
                  : tool === 'merge'
                    ? '所有视频使用同一条外部音轨。'
                    : autoRate
                      ? '自动按源文件估算码率，拖动滑块可统一设置。'
                      : silentCount
                        ? '有 ' + silentCount + ' 个视频没有音轨。其他视频将继续处理。'
                        : '按下方设置依次处理，保留源目录结构。'}
              </div>
            )}
            <SettingsPanel
              tool={tool}
              s={s}
              set={(v) => {
                if (batch && tool === 'compress' && v.bitrate !== undefined) setBatchRate(v.bitrate)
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
            {batch && (
              <div className="exportHint">
                <Folder />
                按原文件夹层级导出
              </div>
            )}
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
              disabled={locked}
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
                <div>{result.ok && !batch ? '已导出 ' + result.message : result.message}</div>
                <button className="icon" onClick={reset}>
                  <X />
                </button>
              </div>
            )}
            {recent > 0 && !busy && (
              <div className="nextStep">
                <b>
                  {reading
                    ? '正在读取…'
                    : (result ? '继续处理' : '上次导出') + (recent > 1 ? ' · ' + recent + ' 项' : '')}
                </b>
                {(['trim', 'compress', 'clean'] as const).map((next) => (
                  <button
                    key={next}
                    disabled={reading}
                    className="link"
                    title={'载入上次导出的视频并打开' + tools[next]}
                    onClick={() => resume(next)}
                  >
                    {next === 'trim' ? '剪辑' : next === 'clean' ? '清除元数据' : '压缩'}
                  </button>
                ))}
                <button
                  className="icon"
                  title="收起继续处理"
                  disabled={reading}
                  onClick={() => setRecent(0)}
                >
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
            {busy && !converting && batch && current && (
              <div className="currentFile ellipsis" title={current.input}>
                {current.input.split(/[\\/]/).pop()} · {current.percent}%
              </div>
            )}
            <div className="row status">
              {busy && !converting && batch && current
                ? '第 ' + (current.index + 1) + ' / ' + current.total + ' 项'
                : converting
                  ? '正在生成预览…'
                  : busy
                    ? '正在处理…'
                    : result?.ok
                      ? '处理完成'
                      : '处理进度'}
              <span className="ml">{progress}%</span>
            </div>
            <progress value={progress} max="100" />
            <button
              className={'solid action ' + (busy ? 'cancel' : '')}
              disabled={reading || (!busy && (!plan || !!error))}
              onClick={busy ? () => opal.cancel() : run}
            >
              {busy ? (
                <>
                  <Square />
                  {batch && !converting ? '取消全部' : '取消处理'}
                </>
              ) : (
                <>
                  <Download />
                  {batch ? '批量' : '开始'}
                  {tool === 'gif' ? '制作 GIF' : titles[tool]}
                  {batch
                    ? '（' + jobs.length + '）'
                    : joining && targets.length
                      ? '（' + targets.length + ' → 1）'
                      : ''}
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
