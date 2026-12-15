import type { Media } from '../src/model'

// Compare stream order and decoding parameters, ignoring bitrate and tags.
export function streamKey(text: string) {
  return text
    .split(/\r?\n/)
    .flatMap((line) => {
      const stream = line.match(/Stream #0:\d+[^:]*: (Video|Audio|Subtitle|Data|Attachment): (.*)/)
      if (!stream) return []
      const [, kind, details] = stream
      if (kind === 'Video')
        return [
          kind,
          details.split(',')[0],
          details.split(',')[1],
          details.match(/\S+ tbn/)?.[0],
          details.includes('attached pic'),
        ]
      if (kind === 'Audio') return [kind, ...details.split(',').slice(0, 3)]
      return [kind]
    })
    .join('|')
}

export function manifestFor(clips: Media[]) {
  return clips
    .map((m) => {
      if (/[\r\n]/.test(m.path)) throw Error('文件名不能包含换行')
      const file = m.path.replaceAll('\\', '/').replaceAll("'", "'\\''")
      return "file 'file:" + file + "'\n"
    })
    .join('')
}

export function compatible(clips: Media[]) {
  const first = clips[0]
  return clips.every(
    (m) =>
      m.width === first.width &&
      m.height === first.height &&
      m.fps === first.fps &&
      m.audio === first.audio &&
      m.streamKey === first.streamKey &&
      m.rotation === first.rotation
  )
}

export function joinFilter(clips: Media[], audio: boolean) {
  const first = clips[0]
  const rotated = Math.abs(first.rotation || 0) % 180 === 90
  const w = Math.ceil((rotated ? first.height : first.width) / 2) * 2
  const h = Math.ceil((rotated ? first.width : first.height) / 2) * 2
  const filters: string[] = []
  let inputs = ''
  clips.forEach((m, i) => {
    filters.push(
      `[${i}:V:0]setpts=PTS-STARTPTS,scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${first.fps || 30},format=yuv420p[v${i}]`
    )
    inputs += `[v${i}]`
    if (audio) {
      const source = m.audio
        ? `[${i}:a:0]aresample=48000,aformat=channel_layouts=stereo,apad`
        : 'anullsrc=r=48000:cl=stereo'
      filters.push(`${source},atrim=duration=${m.duration},asetpts=PTS-STARTPTS[a${i}]`)
      inputs += `[a${i}]`
    }
  })
  filters.push(inputs + `concat=n=${clips.length}:v=1:a=${Number(audio)}[v]` + (audio ? '[a]' : ''))
  return filters.join(';')
}
