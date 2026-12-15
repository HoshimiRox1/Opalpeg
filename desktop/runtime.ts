import { streamKey } from './join'
import { execFile, spawn } from 'node:child_process'
import {
  writeFile,
  readdir,
  stat,
  mkdir,
  link,
  rm,
  mkdtemp,
  copyFile,
  constants,
} from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { type Media, type Engine, type Plan, gpuNames, type GPU } from '../src/model'

export const extensions =
  'mp4 mkv mov avi m4v webm flv mpg mpeg ts mts m2ts vob wmv ogv 3gp 3g2 mxf f4v asf divx rm rmvb hevc h264 h265 av1'.split(
    ' '
  )
function inspect(exe: string, args: string[], timeout = 15000) {
  return new Promise<{ text: string; success: boolean }>((resolve) => {
    execFile(
      exe,
      ['-nostdin', '-hide_banner', ...args],
      { windowsHide: true, timeout, maxBuffer: 1024 * 1024 },
      (err, out, log) => resolve({ text: out + '\n' + log, success: !err })
    )
  })
}
export async function detect(exe: string): Promise<Engine> {
  const version = (await inspect(exe, ['-version'])).text.match(/ffmpeg version (\S+)/)?.[1]
  if (!version) return { version: '', devices: [], error: '无法启动 bin/ffmpeg.exe，请检查程序文件。' }
  const all = Object.keys(gpuNames) as GPU[]
  const checks = await Promise.all(
    all.map((enc) =>
      inspect(
        exe,
        [
          '-loglevel',
          'error',
          '-f',
          'lavfi',
          '-i',
          'color=s=640x480:r=24',
          '-frames:v',
          '1',
          '-c:v',
          enc,
          '-pix_fmt',
          'nv12',
          '-f',
          'null',
          '-',
        ],
        10000
      )
    )
  )
  return { version, devices: all.filter((_, i) => checks[i].success) }
}
export function parseMedia(text: string) {
  const video = text
    .split('\n')
    .find((line) => /Stream #.*Video:/.test(line) && !line.includes('attached pic'))
  const duration = text.match(/Duration:\s*(\d+):(\d+):([0-9.]+)/)
  if (!video || !duration) return null
  const dims = video.match(/\b(\d{2,6})x(\d{2,6})\b/)
  return {
    width: Number(dims?.[1] || 0),
    height: Number(dims?.[2] || 0),
    fps: Number(video.match(/([\d.]+) fps/)?.[1] || 0),
    audio: /Stream #.*Audio:/.test(text),
    duration: Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]),
  }
}
export async function scan(exe: string, paths: string[], sample = false) {
  const files = new Map<string, string>()
  async function visit(file: string, root?: string) {
    const info = await stat(file).catch(() => null)
    if (info?.isDirectory()) {
      const list = await readdir(file, { withFileTypes: true }).catch(() => [])
      for (const child of list)
        if (child.isDirectory() || child.isFile()) await visit(path.join(file, child.name), root || file)
    } else if (info?.isFile() && extensions.includes(path.extname(file).slice(1).toLowerCase())) {
      const source = root || path.dirname(file)
      if (!files.has(file) || source.length < files.get(file)!.length) files.set(file, source)
    }
  }
  for (const p of paths) if (path.isAbsolute(p)) await visit(path.normalize(p))
  const entries = [...files.keys()]
  const result: Media[] = []
  let cursor = 0
  async function worker() {
    while (cursor < entries.length) {
      const i = cursor++,
        file = entries[i]
      const { text } = await inspect(exe, ['-protocol_whitelist', 'file,pipe', '-i', file])
      const info = parseMedia(text)
      const size = (await stat(file).catch(() => null))?.size
      if (info && size && info.duration > 0)
        result[i] = {
          ...info,
          streamKey: streamKey(text),
          rotation: Number(text.match(/rotation of ([-.0-9]+)/)?.[1] || 0),
          path: file,
          root: files.get(file),
          url: pathToFileURL(file).href,
          name: path.basename(file),
          folder: sample ? '示例素材' : path.dirname(file),
          size,
          sample,
        }
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return result.filter(Boolean)
}

export class Runner {
  private abort?: () => void
  get active() {
    return !!this.abort
  }
  cancel() {
    this.abort?.()
  }
  async start(exe: string, plan: Plan, onProgress: (n: number) => void) {
    if (this.active) throw Error('已有任务正在运行')
    if (plan.error) throw Error(plan.error)
    let cancelled = false
    let staging: string | undefined
    this.abort = () => {
      cancelled = true
    }
    try {
      await mkdir(path.dirname(plan.outputs[0]), { recursive: true })
      if (cancelled) throw Error('已取消')
      // Only remove our private staging directory on failure, never a user's file.
      for (const p of plan.outputs)
        if (await stat(p).catch(() => null)) throw Error('目标文件已存在，请重试。')
      staging = await mkdtemp(path.join(path.dirname(plan.outputs[0]), '.opal-'))
      const files = new Map(plan.outputs.map((p) => [p, path.join(staging!, path.basename(p))]))
      if (cancelled) throw Error('已取消')
      const list = path.join(staging, 'clips.ffconcat')
      if (plan.manifest) await writeFile(list, plan.manifest)
      if (cancelled) throw Error('已取消')
      const child = spawn(
        exe,
        plan.args.map((a) => (a === 'clips.ffconcat' ? list : (files.get(a) ?? a))),
        { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
      )
      this.abort = () => {
        cancelled = true
        child.kill()
      }
      let log = '',
        tail = ''
      child.stderr.setEncoding('utf8').on('data', (chunk) => {
        log = (log + chunk).slice(-6000)
      })
      child.stdout.setEncoding('utf8').on('data', (chunk) => {
        const lines = (tail + chunk).split(/\r?\n/)
        tail = lines.pop()!
        for (const line of lines)
          if (line.startsWith('out_time_us=')) {
            const n = Number(line.slice(12))
            if (n > 0) onProgress(Math.min(99, Math.floor(n / 10000 / plan.seconds)))
          }
      })
      const code = await new Promise<number | null>((resolve, reject) => {
        child.once('error', reject)
        child.once('close', resolve)
      })
      // FFmpeg can exit successfully after skipping a missing concat input.
      if (plan.manifest && /Impossible to open|Error during demuxing/.test(log))
        throw Error('拼接中断，请检查所有片段是否可读取。')
      if (cancelled || code !== 0) {
        throw Error(cancelled ? '已取消' : log.trim().slice(-1100) || 'FFmpeg 处理失败')
      }
      // Publish atomically on NTFS. Use an exclusive copy on FAT and network drives.
      for (const [dest, temp] of files) {
        try {
          await link(temp, dest)
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw Error('输出文件已存在，请重试。')
          await copyFile(temp, dest, constants.COPYFILE_EXCL)
        }
      }
      onProgress(100)
      return plan.outputs
    } finally {
      if (staging) await rm(staging, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
      this.abort = undefined
    }
  }
}
