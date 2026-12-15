export const tools = {
  trim: '视频剪辑',
  join: '视频拼接',
  compress: '视频压缩',
  clean: '清除元数据',
  split: '音画分离',
  merge: '音画合成',
  gif: '制作 GIF',
} as const
export type Tool = keyof typeof tools
export const gpuNames = { h264_nvenc: 'NVIDIA NVENC', h264_qsv: 'Intel QSV', h264_amf: 'AMD AMF' }
export type GPU = keyof typeof gpuNames
export interface Engine {
  version: string
  devices: GPU[]
  error?: string
}
export interface Media {
  path: string
  url: string
  name: string
  folder: string
  root?: string
  folders?: string[]
  size: number
  duration: number
  width: number
  height: number
  fps: number
  audio: boolean
  streamKey?: string
  rotation?: number
  outputRoot?: string
  sample?: boolean
}
export interface Range {
  start: number
  end: number
}
export const defaults = {
  fine: false,
  format: '原格式',
  mute: false,
  audio: '',
  alignment: '以较短为准',
  bitrate: 4,
  height: 0,
  fps: 12,
  width: 480,
  loop: true,
  onlyAV: true,
  splitOutput: '全部',
  gpu: '' as GPU | '',
}
export type Settings = typeof defaults
export interface Job extends Settings, Range {
  tool: Tool
  input: string
  clips?: string[]
  batch?: boolean
}
export interface Plan {
  manifest?: string
  args: string[]
  outputs: string[]
  seconds: number
  command: string
  error?: string
}
export interface QueueReport {
  succeeded: number
  outputs: string[]
  failures: { input: string; message: string }[]
  cancelled: boolean
}
export interface TaskProgress {
  input: string
  index: number
  total: number
  percent: number
  command?: string
}
export interface Bridge {
  init(): Promise<{ dir: string; samples: Media[] }>
  engine(): Promise<Engine>
  importFiles(kind: 'files' | 'folder' | 'drop', files?: File[]): Promise<Media[]>
  resume(): Promise<{ items: Media[]; paths: string[] }>
  forget(inputs: string[]): void
  chooseAudio(): Promise<string>
  directory(): Promise<string>
  openDirectory(): Promise<string>
  preview(job: Job): Promise<Plan>
  run(jobs: Job[]): Promise<QueueReport & { videos: number }>
  makePreview(input: string): Promise<string>
  cancel(): void
  progress(fn: (task: TaskProgress) => void): () => void
  control(action: 'min' | 'max' | 'close'): void
}
declare global {
  interface Window {
    opal: Bridge
  }
}
export function clock(time: number, precise = false) {
  const total = Math.max(0, Math.round(time * 1000)),
    sec = Math.floor(total / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  const hours = precise || sec >= 3600 ? pad(Math.floor(sec / 3600)) + ':' : ''
  return (
    hours +
    pad(Math.floor(sec / 60) % 60) +
    ':' +
    pad(sec % 60) +
    (precise ? '.' + String(total % 1000).padStart(3, '0') : '')
  )
}
export const bytes = (n: number) =>
  n < 1048576
    ? Math.ceil(n / 1024) + ' KB'
    : n < 1073741824
      ? (n / 1048576).toFixed(1) + ' MB'
      : (n / 1073741824).toFixed(2) + ' GB'
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))

export function defaultSettings(tool: Tool, media?: Media): Settings {
  if (tool !== 'compress' || !media) return defaults
  const mbps = (media.size * 8) / 1e6 / media.duration
  const budget = mbps * 0.65 - (media.audio ? 0.192 : 0)
  return { ...defaults, bitrate: clamp(Math.floor(budget * 10) / 10, 0.2, 30) }
}
