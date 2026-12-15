import { useEffect, useRef, useState, useMemo } from 'react'
import {
  ChevronDown,
  FileVideo,
  Folder,
  FolderOpen,
  Plus,
  Trash2,
  X,
  Cpu,
  CircleCheck,
  LoaderCircle,
} from 'lucide-react'
import { type Engine, type Media, clock, bytes, gpuNames } from './model'

import { makeTree, markFiles, type Branch } from './tree'

function FolderArt() {
  return (
    <svg width="78" height="62" viewBox="0 0 90 70" fill="none" aria-hidden>
      <defs>
        <linearGradient id="folder" x1="0" y1="0" x2="0.3" y2="1">
          <stop stopColor="#87eed3" />
          <stop offset="1" stopColor="#24cbab" />
        </linearGradient>
        <linearGradient id="back">
          <stop stopColor="#0eb799" />
          <stop offset="1" stopColor="#079c8c" />
        </linearGradient>
      </defs>
      <path d="M13 56L8 19Q7 13 13 13H32L41 20H72Q77 20 76 26L72 55Z" fill="url(#back)" />
      <g transform="rotate(-12 43 34)">
        <rect x="22" y="11" width="40" height="37" rx="4" fill="#c2f7ee" />
        <rect x="25" y="14" width="34" height="26" rx="2" fill="white" />
        <path d="M28 34L38 22L44 29L49 25L56 34" fill="#41d7b4" />
        <circle cx="50" cy="20" r="3" fill="#ffd682" />
      </g>
      <path
        d="M12 35Q12 30 18 30H75Q82 30 80 36L74 58Q73 62 68 62H19Q14 62 14 57Z"
        fill="url(#folder)"
      />
      <path
        d="M42 41L51 46L42 51Z"
        fill="#fff"
        stroke="white"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}
// Off-screen rows should not keep a decoder and file handle open.
function Thumbnail({ media }: { media: Media }) {
  const element = useRef<HTMLDivElement>(null)
  const [visible, show] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => show(entry.isIntersecting), {
      rootMargin: '100px',
    })
    observer.observe(element.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={element} className="thumb">
      <FileVideo />
      {visible && <video muted preload="metadata" src={media.url + '#t=0.1'} />}
      <small>{clock(media.duration)}</small>
    </div>
  )
}
type Props = {
  joining: boolean
  items: Media[]
  selected?: Media
  checked: Set<string>
  check: (paths: Set<string>) => void
  engine?: Engine
  busy: boolean
  pick: (m: Media) => void
  remove: (items: Media[]) => void
  add: (items: Media[]) => void
  fail: (s: string) => void
}
function Checkbox({
  count,
  total,
  label,
  disabled,
  change,
}: {
  count: number
  total: number
  label: string
  disabled: boolean
  change: (on: boolean) => void
}) {
  return (
    <input
      className="selectFile"
      type="checkbox"
      aria-label={label}
      title={label}
      disabled={disabled}
      checked={count > 0 && count === total}
      ref={(el) => {
        if (el) el.indeterminate = count > 0 && count < total
      }}
      onChange={(event) => change(event.target.checked)}
    />
  )
}

export function Library({
  joining,
  items,
  selected,
  engine,
  busy,
  pick,
  remove,
  add,
  fail,
  checked,
  check,
}: Props) {
  const [loading, setLoading] = useState(false),
    [drag, setDrag] = useState(false)
  const [fold, setFold] = useState<string[]>([])
  const area = useRef<HTMLDivElement>(null)
  async function load(kind: 'files' | 'folder' | 'drop', files?: File[]) {
    if (loading || busy) return
    setLoading(true)
    try {
      const media = await window.opal.importFiles(kind, files)
      if (media.length) {
        add(media)
        setFold([])
      } else if (kind === 'drop') fail('未找到可读取的视频文件')
    } catch (e) {
      fail(String(e).split('Error: ').pop() || '导入失败')
    } finally {
      setLoading(false)
    }
  }
  const groups = useMemo(() => makeTree(items), [items])
  function removeButton(label: string, members: Media[]) {
    return (
      <button
        disabled={busy || loading}
        aria-label={label}
        title={label + '（仅从素材库移除）'}
        className="icon"
        onClick={() => remove(members)}
      >
        <X />
      </button>
    )
  }
  function branch(node: Branch, depth = 0) {
    const collapsed = fold.includes(node.key)
    const n = node.members.reduce((count, m) => count + Number(checked.has(m.path)), 0)
    return (
      <section
        key={node.key}
        className="branch"
        style={{ '--indent': Math.min(5, depth) * 12 + 'px' } as React.CSSProperties}
      >
        <div className="treeRow">
          <Checkbox
            count={n}
            total={node.members.length}
            label={'选择文件夹 ' + node.name}
            disabled={busy}
            change={(on) => check(markFiles(checked, node.members, on))}
          />
          <button
            className="group"
            title={node.members[0].root || node.name}
            aria-expanded={!collapsed}
            onClick={() => setFold(collapsed ? fold.filter((k) => k !== node.key) : [...fold, node.key])}
          >
            <ChevronDown className={collapsed ? 'fold' : ''} />
            <Folder />
            <strong className="ellipsis">{node.name}</strong>
            <span>
              {n ? n + '/' : ''}
              {node.members.length}
            </span>
          </button>
          {removeButton('移除文件夹 ' + node.name, node.members)}
        </div>
        {!collapsed && (
          <>
            {node.files.map((m) => (
              <div key={m.path} className={'file ' + (m.path === selected?.path ? 'selected' : '')}>
                <Checkbox
                  count={Number(checked.has(m.path))}
                  total={1}
                  label={'选择 ' + m.name}
                  disabled={busy}
                  change={(on) => check(markFiles(checked, [m], on))}
                />
                <button disabled={busy} className="fileInfo" onClick={() => pick(m)} title={m.path}>
                  <Thumbnail media={m} />
                  <div className="info">
                    <strong className="ellipsis">{m.name}</strong>
                    <span>{bytes(m.size)}</span>
                  </div>
                </button>
                {removeButton('移除 ' + m.name, [m])}
              </div>
            ))}
            {Array.from(node.children.values(), (child) => branch(child, depth + 1))}
          </>
        )}
      </section>
    )
  }
  return (
    <aside className="library card">
      <div className="row">
        <h2>素材库</h2>
        <b className="count">{items.length}</b>
        <button
          className="link ml"
          disabled={!items.length || busy || loading}
          onClick={() => remove(items)}
        >
          <Trash2 />
          清空
        </button>
      </div>
      <div
        className={'drop ' + (drag ? 'drag' : '')}
        ref={area}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={(e) => {
          if (!area.current?.contains(e.relatedTarget as Node)) setDrag(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          load('drop', Array.from(e.dataTransfer.files))
        }}
      >
        <FolderArt />
        <span>{loading ? '正在读取素材…' : drag ? '松开以添加素材' : '拖放视频或文件夹到这里'}</span>
        <div className="row">
          <button className="solid" disabled={busy || loading} onClick={() => load('files')}>
            <Plus />
            添加文件
          </button>
          <button className="outline" disabled={busy || loading} onClick={() => load('folder')}>
            <FolderOpen />
            文件夹
          </button>
        </div>
      </div>
      {items.length > 0 && (
        <div className="batchBar row">
          <label>
            <Checkbox
              count={checked.size}
              total={items.length}
              label="全选"
              disabled={busy}
              change={(on) => check(markFiles(checked, items, on))}
            />
            全选
          </label>
          {checked.size > 0 ? (
            <button className="link ml" disabled={busy} onClick={() => check(new Set())}>
              已选 {checked.size} 项 · 取消选择
            </button>
          ) : (
            <span className="ml">{joining ? '按顺序勾选视频' : '勾选以批量处理'}</span>
          )}
        </div>
      )}
      <div className="files">{Array.from(groups.values(), (g) => branch(g))}</div>
      <footer className="engine">
        <div className="row">
          {!engine ? <LoaderCircle className="spin" /> : engine.error ? <X /> : <CircleCheck />}
          <span>
            {engine?.error
              ? '引擎不可用'
              : engine
                ? 'FFmpeg ' + engine.version.split('-')[0]
                : '正在检测引擎'}
          </span>
        </div>
        <div className="row">
          <Cpu />
          {!engine
            ? '检测硬件中…'
            : engine.devices.length
              ? gpuNames[engine.devices[0]]
              : '未检测到 GPU 编码器'}
        </div>
      </footer>
    </aside>
  )
}
