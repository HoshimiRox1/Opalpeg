import { compatible, joinFilter, manifestFor } from './join'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { type Job, type Plan, type GPU, type Engine, type Media } from '../src/model'

const labels = {
  trim: '剪辑',
  join: '拼接',
  compress: '压缩',
  clean: '已清理',
  split: '无声',
  merge: '合成',
  gif: '动图',
}
function videoOptions(gpu: GPU, fine: boolean, rate?: number) {
  const speed = {
    h264_nvenc: ['-preset', fine ? 'p6' : 'p2'],
    h264_amf: ['-quality', fine ? 'quality' : 'speed'],
    h264_qsv: ['-preset', fine ? 'slow' : 'veryfast'],
  }[gpu]
  const quality = {
    h264_nvenc: ['-rc', 'vbr', '-cq', '18', '-b:v', '0'],
    h264_amf: ['-rc', 'cqp', '-qp_i', '18', '-qp_p', '20'],
    h264_qsv: ['-global_quality', '18'],
  }[gpu]
  return [
    '-c:v',
    gpu,
    ...speed,
    ...(rate ? ['-b:v', Math.round(rate * 1000) + 'k'] : quality),
    '-pix_fmt',
    'nv12',
  ]
}
function bounded(n: number, min: number, max: number) {
  if (!Number.isFinite(n) || n < min || n > max) throw Error('参数超出范围')
  return n
}
export function planJob(
  j: Job,
  m: Media,
  dir: string,
  engine: Engine,
  exe: string,
  clips: Media[] = []
): Plan {
  const { name, ext } = path.parse(m.path)
  // Only the scanner can supply directory names. Never join user-specified job paths.
  if (j.batch && m.folders)
    dir = path.join(
      dir,
      ...(m.outputRoot ? path.relative(m.outputRoot, m.folder).split(path.sep) : m.folders)
    )
  const joining = j.tool === 'join'
  if (joining && (clips.length < 2 || clips[0] !== m)) throw Error('请至少选择两个视频')
  let manifest: string | undefined
  const isRange = j.tool === 'trim' || j.tool === 'gif'
  const needsEncoder = j.tool === 'compress' || ((j.tool === 'trim' || joining) && j.fine)
  const gpu = engine.devices.find((g) => !j.gpu || g === j.gpu)
  const seconds = isRange
    ? Number((j.end - j.start).toFixed(3))
    : joining
      ? clips.reduce((sum, c) => sum + c.duration, 0)
      : m.duration
  let error = engine.error
  if (isRange) {
    bounded(j.start, 0, m.duration)
    bounded(j.end, 0, m.duration + 0.001)
    if (seconds <= 0) throw Error('结束时间必须大于开始时间')
  }
  if (needsEncoder && !gpu)
    return {
      seconds,
      outputs: [],
      args: [],
      command: '等待可用的 GPU 编码器',
      error: error || '未检测到可用的显卡编码器，请检查驱动或切换到免转码功能。',
    }
  const args = ['-hide_banner', '-nostdin', '-n', '-progress', 'pipe:1', '-nostats']
  if (!joining) {
    if (needsEncoder || j.tool === 'gif') args.push('-hwaccel', 'auto')
    if (isRange) args.push('-ss', j.start.toFixed(3))
    if (j.tool === 'gif') args.push('-t', seconds.toFixed(3))
    args.push('-i', m.path)
    if (j.tool === 'trim') args.push('-t', seconds.toFixed(3))
  }
  const outputs: string[] = []
  function output(suffix: string, extension: string) {
    let idx = 0,
      file: string
    do {
      file = path.join(dir, name + '_' + suffix + (idx ? ' (' + idx + ')' : '') + extension)
      idx++
    } while (existsSync(file))
    outputs.push(file)
    args.push(file)
  }
  const video = ['-map', '0:V:0']
  const audio = j.mute ? ['-an'] : ['-map', '0:a:0?']
  const encodedAudio = j.mute ? [] : ['-c:a', 'aac', '-b:a', '192k']
  const label = labels[j.tool]
  switch (j.tool) {
    case 'join': {
      if (!j.fine) {
        if (!compatible(clips)) error = '视频或音轨参数不同，请切换到兼容拼接。'
        manifest = manifestFor(clips)
        args.push(
          '-f',
          'concat',
          '-safe',
          '0',
          '-protocol_whitelist',
          'file',
          '-i',
          'clips.ffconcat',
          ...video,
          ...audio,
          '-c',
          'copy'
        )
        output(label, ext)
      } else {
        const sound = !j.mute && clips.some((c) => c.audio)
        for (const c of clips) args.push('-hwaccel', 'auto', '-i', c.path)
        args.push(
          '-filter_complex',
          joinFilter(clips, sound),
          '-map',
          '[v]',
          ...videoOptions(gpu!, false)
        )
        if (sound) args.push('-map', '[a]', ...encodedAudio)
        args.push('-movflags', '+faststart')
        output(label, '.mp4')
      }
      break
    }
    case 'trim':
      args.push(
        ...video,
        ...audio,
        ...(j.fine
          ? ['-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', ...videoOptions(gpu!, true), ...encodedAudio]
          : ['-c', 'copy'])
      )
      output(label, j.format === 'MKV' ? '.mkv' : j.format === 'MP4' || j.fine ? '.mp4' : ext)
      break
    case 'compress':
      args.push(...video, ...audio)
      if (![0, 480, 720, 1080, 1440, 2160].includes(j.height)) throw Error('分辨率无效')
      args.push(
        '-vf',
        j.height ? 'scale=-2:' + j.height : 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
        ...videoOptions(gpu!, j.fine, bounded(j.bitrate, 0.1, 200)),
        ...encodedAudio,
        '-movflags',
        '+faststart'
      )
      output(label, '.mp4')
      break
    case 'clean':
      args.push(
        '-map',
        '0:V',
        '-map',
        '0:a?',
        ...(j.onlyAV ? [] : ['-map', '0:s?']),
        '-map_metadata',
        '-1',
        '-map_metadata:s',
        '-1',
        '-map_chapters',
        '-1',
        '-metadata',
        'encoder=',
        '-fflags',
        '+bitexact',
        '-c',
        'copy'
      )
      output(label, ext)
      break
    case 'split':
      if (j.splitOutput !== '仅音频') {
        args.push(...video, '-c:v', 'copy')
        output(label, ext)
      }
      if (j.splitOutput !== '仅画面') {
        if (!m.audio) error = '当前素材没有音轨，请选择带声音的视频。'
        args.push('-map', '0:a:0', ...(j.fine ? ['-c:a', 'aac', '-b:a', '256k'] : ['-c:a', 'copy']))
        output('音频', j.fine ? '.m4a' : '.mka')
      }
      break
    case 'merge':
      if (!j.audio) error = '请选择要合成的音频文件。'
      if (j.alignment === '循环音频') args.push('-stream_loop', '-1')
      args.push(
        '-i',
        j.audio || '<音频文件>',
        ...video,
        '-map',
        '1:a:0',
        '-c:v',
        'copy',
        ...(j.fine ? ['-c:a', 'aac', '-b:a', '256k'] : ['-c:a', 'copy'])
      )
      if (j.alignment === '保留完整视频') args.push('-t', m.duration.toFixed(3))
      else args.push('-shortest')
      output(label, j.fine ? '.mp4' : '.mkv')
      break
    case 'gif': {
      const base = 'fps=' + bounded(j.fps, 1, 60) + ',scale=' + bounded(j.width, 64, 1920) + ':-1:flags='
      const filter = j.fine
        ? base +
          'lanczos,split[a][b];[a]palettegen=stats_mode=single[p];[b][p]paletteuse=new=1:dither=sierra2_4a'
        : base + 'bilinear'
      args.push(...video, '-an', '-vf', filter, '-loop', j.loop ? '0' : '-1')
      output(label, '.gif')
      break
    }
    default:
      throw Error('未知操作')
  }
  // This is display text only. The process always receives an argv array.
  const command = [exe, ...args].map((s) => (/^[\w.:/\\?+-]+$/.test(s) ? s : '"' + s + '"')).join(' ')
  return {
    args,
    outputs,
    seconds,
    command: manifest ? command + '\n\n# clips.ffconcat\n' + manifest : command,
    error,
    manifest,
  }
}
