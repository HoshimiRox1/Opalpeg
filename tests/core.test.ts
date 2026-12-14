import test from 'node:test'
import assert from 'node:assert/strict'
import { planJob } from '../desktop/commands'
import { parseMedia } from '../desktop/runtime'
import { type Media, type Job, defaults, clock, type Engine, gpuNames } from '../src/model'
const media: Media = {
  path: 'A B/示例 & 1.mp4',
  url: '',
  name: '示例 & 1.mp4',
  folder: 'A B',
  size: 5,
  duration: 24,
  width: 1280,
  height: 720,
  fps: 24,
  audio: true,
}
const base: Job = { ...defaults, input: media.path, tool: 'trim', start: 3, end: 19 }
const engine: Engine = { version: '7', devices: [] }
const plan = (props: Partial<Job>, env = engine, m = media) =>
  planJob({ ...base, ...props }, m, 'out', env, 'bin/ffmpeg.exe')
test('read metadata with cover art and fractional rates', () => {
  assert.deepEqual(
    parseMedia(
      'Duration: 01:00:02.50, start: 0\n Stream #0:0: Video: png, 900x900 (attached pic)\n Stream #0:1: Video: h264, yuv420p, 1920x1080, 29.97 fps\n Stream #0:2: Audio: aac'
    ),
    { duration: 3602.5, width: 1920, height: 1080, fps: 29.97, audio: true }
  )
  assert.equal(parseMedia('Duration: 00:01:05.00\n Stream #0:0: Audio: wav'), null)
  assert.equal(clock(3602.5, true), '01:00:02.500')
})
test('copy mode and range checks', () => {
  const p = plan({})
  assert.equal(p.seconds, 16)
  assert.ok(p.args.includes('copy') && p.args.includes(media.path) && p.args.includes('-n'))
  assert.ok(!p.error)
  assert.throws(() => plan({ start: 25 }))
  assert.throws(() => plan({ end: 1 }))
  assert.throws(() => plan({ tool: 'gif', fps: NaN }))
})
test('only working hardware encoders, including every speed setting', () => {
  for (const gpu of Object.keys(gpuNames) as (keyof typeof gpuNames)[]) {
    for (const options of [
      { tool: 'compress' as const },
      { tool: 'compress' as const, fine: true },
      { fine: true },
    ]) {
      const p = plan(options, { version: '7', devices: [gpu] })
      assert.ok(!p.error && p.args.includes(gpu) && p.args.includes('auto'))
      assert.ok(plan(options).error)
    }
  }
})
test('remove chapters and per-stream tags', () => {
  const p = plan({ tool: 'clean' })
  for (const f of ['-map_metadata', '-map_metadata:s', '-map_chapters'])
    assert.equal(p.args[p.args.indexOf(f) + 1], '-1')
})
test('two outputs, missing audio and looping', () => {
  assert.equal(plan({ tool: 'split' }).outputs.length, 2)
  assert.ok(plan({ tool: 'split' }, engine, { ...media, audio: false }).error)
  assert.ok(plan({ tool: 'merge' }).error)
  const p = plan({ tool: 'merge', alignment: '循环音频', audio: 'a.wav' })
  assert.ok(p.args.includes('-stream_loop') && p.args.includes('-shortest'))
})
test('GIF input time limit before filters and per-frame palette', () => {
  const p = plan({ tool: 'gif', fine: true })
  assert.ok(p.args.indexOf('-t') < p.args.indexOf('-i'))
  assert.match(p.command, /paletteuse=new=1/)
})
