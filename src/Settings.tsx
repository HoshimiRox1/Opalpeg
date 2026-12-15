import { useState, useEffect, type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, Zap, Crosshair, Music2, Info, Clock3 } from 'lucide-react'
import {
  clock,
  clamp,
  gpuNames,
  type Engine,
  type Tool,
  type Settings,
  type Range,
  type Media,
} from './model'

export const titles = {
  trim: '剪辑',
  join: '拼接',
  compress: '压缩',
  clean: '清理',
  split: '分离',
  merge: '合成',
  gif: 'GIF',
}
const modes = {
  join: [
    '快速拼接',
    '兼容拼接',
    '免转码，编码、画幅和音轨需一致。',
    'GPU 输出 MP4，按首段画幅补边并统一帧率，缺失音轨补静音。',
  ],
  trim: ['快速剪辑', '精确剪辑', '免转码，起点可能提前至关键帧。', '使用 GPU 重新编码，精确到帧。'],
  compress: [
    '快速压缩',
    '精细压缩',
    '优先编码速度，使用 H.264 硬件编码。',
    '使用更慢的 GPU 预设，改善同码率下的画质。',
  ],
  clean: [],
  split: [
    '原流分离',
    '兼容模式',
    '直接复制所选媒体流，音频保存为 MKA。',
    '音频转为 AAC 256 kbps，画面无需转码。',
  ],
  merge: [
    '快速合成',
    '兼容模式',
    '保留原始视频和所选音轨，封装为 MKV。',
    '保留原始画面，音频转为 AAC，封装为 MP4。',
  ],
  gif: [
    '快速生成',
    '精细生成',
    '优先硬件解码，缩放与 GIF 编码使用 CPU。',
    '优先硬件解码，CPU 逐帧优化调色板和抖动。',
  ],
}
type Props = {
  tool: Tool
  s: Settings
  set: (v: Partial<Settings>) => void
  range: Range
  change: (r: Range) => void
  time: number
  seek: (t: number) => void
  media?: Media
  engine?: Engine
}
function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      {label}
      <div className="select">
        {children}
        <ChevronDown />
      </div>
    </label>
  )
}
function Toggle({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="toggle">
      {label}
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}
function TimeField({
  label,
  n,
  set,
  mark,
}: {
  label: string
  n: number
  set: (n: number) => void
  mark: () => void
}) {
  const [v, edit] = useState(clock(n, true))
  useEffect(() => edit(clock(n, true)), [n])
  return (
    <div className="field">
      {label}
      <div className="row time">
        <div>
          <Clock3 />
          <input
            aria-label={label}
            value={v}
            onFocus={(e) => e.target.select()}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            onBlur={() => {
              if (/^\d+(?::\d+){0,2}(?:\.\d+)?$/.test(v))
                set(v.split(':').reduce((acc, s) => acc * 60 + Number(s), 0))
              edit(clock(n, true))
            }}
          />
        </div>
        <button title={'使用播放位置设置' + label} className="outline" onClick={mark}>
          设为当前
        </button>
      </div>
    </div>
  )
}
export function SettingsPanel({ tool, s, set, range, change, time, seek, media, engine }: Props) {
  const mode = modes[tool]
  const duration = media?.duration || 0
  function setPoint(key: 'start' | 'end', value: number) {
    if (!media) return
    const n = +(
      key === 'start' ? clamp(value, 0, range.end - 0.01) : clamp(value, range.start + 0.01, duration)
    ).toFixed(3)
    change({ ...range, [key]: n })
    seek(n)
  }
  const estimate = ((s.bitrate + (s.mute || !media?.audio ? 0 : 0.192)) * duration) / 8
  const gpu = tool === 'compress' || ((tool === 'trim' || tool === 'join') && s.fine)
  return (
    <>
      {tool === 'split' && (
        <Choice label="分离内容">
          <select value={s.splitOutput} onChange={(e) => set({ splitOutput: e.target.value })}>
            <option value="全部">画面和音频</option>
            <option>仅音频</option>
            <option>仅画面</option>
          </select>
        </Choice>
      )}
      {!!mode.length && !(tool === 'split' && s.splitOutput === '仅画面') && (
        <div className="mode">
          <div className="segments">
            {[false, true].map((fine, i) => (
              <button key={i} className={s.fine === fine ? 'active' : ''} onClick={() => set({ fine })}>
                {fine ? <Crosshair /> : <Zap />}
                {mode[i]}
              </button>
            ))}
          </div>
          <p>
            <Info />
            {mode[s.fine ? 3 : 2]}
          </p>
        </div>
      )}
      {(tool === 'trim' || tool === 'gif') && (
        <>
          <TimeField
            label="开始时间"
            n={range.start}
            set={(v) => setPoint('start', v)}
            mark={() => setPoint('start', time)}
          />
          <TimeField
            label="结束时间"
            n={range.end}
            set={(v) => setPoint('end', v)}
            mark={() => setPoint('end', time)}
          />
        </>
      )}
      {tool === 'trim' && (
        <Choice label="输出格式">
          <select
            value={s.fine && s.format === '原格式' ? 'MP4' : s.format}
            onChange={(e) => set({ format: e.target.value })}
          >
            {!s.fine && (
              <option value="原格式">
                与源文件相同{media ? ' (' + media.name.split('.').pop()?.toUpperCase() + ')' : ''}
              </option>
            )}
            <option>MP4</option>
            <option>MKV</option>
          </select>
        </Choice>
      )}
      {tool === 'compress' && (
        <>
          <div className="field">
            <div className="row">
              目标视频码率<b className="ml">{s.bitrate.toFixed(1)} Mbps</b>
            </div>
            <input
              type="range"
              style={{ '--fill': ((s.bitrate - 0.2) / 29.8) * 100 + '%' } as CSSProperties}
              min=".2"
              max="30"
              step=".1"
              value={s.bitrate}
              onChange={(e) => set({ bitrate: +e.target.value })}
            />
            <p>预计大小约 {estimate.toFixed(1)} MB · MP4</p>
            {media && estimate * 1e6 >= media.size && <p>预计大于源文件，建议降低码率。</p>}
          </div>
          <Choice label="输出分辨率">
            <select value={s.height} onChange={(e) => set({ height: +e.target.value })}>
              <option value="0">保持原始分辨率</option>
              {[2160, 1440, 1080, 720, 480].map((h) => (
                <option key={h} value={h}>
                  {h}p
                </option>
              ))}
            </select>
          </Choice>
        </>
      )}
      {(tool === 'trim' || tool === 'join' || tool === 'compress') && (
        <Toggle label="保留音频" value={!s.mute} onChange={(v) => set({ mute: !v })} />
      )}
      {gpu && (
        <Choice label="GPU 编码器">
          <select value={s.gpu} onChange={(e) => set({ gpu: e.target.value as Settings['gpu'] })}>
            <option value="">
              自动选择{engine?.devices[0] ? ' · ' + gpuNames[engine.devices[0]] : ''}
            </option>
            {engine?.devices.map((g) => (
              <option key={g} value={g}>
                {gpuNames[g]}
              </option>
            ))}
          </select>
        </Choice>
      )}
      {tool === 'clean' && (
        <>
          <p>移除文件和各轨道的可选标签、标题、作者、注释和章节，直接复制原始媒体流。</p>
          <Toggle label="仅保留画面和音频" value={s.onlyAV} onChange={(v) => set({ onlyAV: v })} />
          <p>
            {s.onlyAV ? '将同时删除字幕、封面、附件和数据轨。' : '保留字幕，删除封面、附件和数据轨。'}
          </p>
          <p>
            <Info />
            封装格式的必要字段、旋转信息和码流内数据可能保留，无法保证完全匿名。
          </p>
        </>
      )}
      {tool === 'merge' && (
        <>
          <div className="field">
            替换原音轨
            <button
              className="outline wide"
              title={s.audio}
              onClick={async () => {
                const audio = await window.opal.chooseAudio()
                if (audio) set({ audio })
              }}
            >
              <Music2 />
              <span className="ellipsis">{s.audio.split(/[\\/]/).pop() || '选择音频文件'}</span>
            </button>
          </div>
          <Choice label="时长对齐">
            <select value={s.alignment} onChange={(e) => set({ alignment: e.target.value })}>
              <option>以较短为准</option>
              <option>保留完整视频</option>
              <option>循环音频</option>
            </select>
          </Choice>
        </>
      )}
      {tool === 'split' && (
        <div className="field">
          输出文件
          <p>
            <span>
              {s.splitOutput !== '仅音频' && (
                <>
                  无声视频 · 与源文件同格式
                  <br />
                </>
              )}
              {s.splitOutput !== '仅画面' && <>独立音频 · {s.fine ? 'M4A' : 'MKA'}</>}
            </span>
          </p>
        </div>
      )}
      {tool === 'gif' && (
        <>
          <Choice label="宽度（等比缩放）">
            <select value={s.width} onChange={(e) => set({ width: +e.target.value })}>
              {[240, 320, 480, 640, 800, 960, 1280].map((w) => (
                <option key={w} value={w}>
                  {w} px
                </option>
              ))}
            </select>
          </Choice>
          <div className="field">
            <div className="row">
              帧率<b className="ml">{s.fps} fps</b>
            </div>
            <input
              type="range"
              style={{ '--fill': ((s.fps - 1) / 29) * 100 + '%' } as CSSProperties}
              min={1}
              max={30}
              value={s.fps}
              onChange={(e) => set({ fps: +e.target.value })}
            />
          </div>
          <Toggle label="无限循环" value={s.loop} onChange={(v) => set({ loop: v })} />
        </>
      )}
    </>
  )
}
