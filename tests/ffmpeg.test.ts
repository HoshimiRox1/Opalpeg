import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, stat, rm, readdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { planJob } from '../desktop/commands'
import { scan, Runner } from '../desktop/runtime'
import { defaults, type Job } from '../src/model'
const exe = process.env.TEST_FFMPEG || resolve('bin/ffmpeg.exe')
test(
  'bundled FFmpeg exports and cancellation',
  { skip: process.platform !== 'win32' && !process.env.TEST_FFMPEG },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'opalpeg-'))
    try {
      const [m] = await scan(exe, [resolve('assets/coast.mp4')])
      assert.equal(m.duration, 24)
      const runner = new Runner()
      const create = (options: Partial<Job>) =>
        planJob(
          { ...defaults, tool: 'trim', start: 2, end: 3, input: m.path, ...options },
          m,
          dir,
          { version: '7', devices: [] },
          exe
        )
      async function run(options: Partial<Job>) {
        const plan = create(options)
        const values: number[] = []
        const result = await runner.start(exe, plan, (n) => values.push(n))
        assert.equal(values.at(-1), 100)
        for (const p of result) assert.ok((await stat(p)).size > 0)
        console.log(options.tool || 'trim', result, values)
        return result
      }
      const [out] = await run({})
      assert.notEqual(create({}).outputs[0], out)
      await run({ tool: 'clean' })
      const [video, audio] = await run({ tool: 'split' })
      assert.equal((await scan(exe, [video]))[0].audio, false)
      const [muxed] = await run({ tool: 'merge', audio })
      assert.ok((await scan(exe, [muxed]))[0].audio)
      await run({ tool: 'split', fine: true })
      await run({ tool: 'merge', audio, fine: true, alignment: '循环音频' })
      for (const fine of [false, true]) {
        const [gif] = await run({ tool: 'gif', fine, width: 240 })
        const data = execFileSync(exe, [
          '-loglevel',
          'error',
          '-i',
          gif,
          '-f',
          'framemd5',
          '-',
        ]).toString()
        assert.equal(data.split('\n').filter((line) => /^0,/.test(line)).length, 12)
      }
      const job = create({ tool: 'gif', fine: true, end: 23 })
      const pending = runner.start(exe, job, () => {})
      setTimeout(() => runner.cancel(), 100)
      await assert.rejects(pending, /取消/)
      assert.ok(!(await readdir(dir)).some((s) => s.startsWith('.opal-')))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
)

test(
  'join ordered clips, handle quotes and mixed silent audio',
  { skip: process.platform !== 'win32' && !process.env.TEST_FFMPEG },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "opal 旅行's-"))
    try {
      const runner = new Runner()
      const clips = await scan(exe, [resolve('assets/sunset.mp4'), resolve('assets/coast.mp4')])
      const [first] = clips
      const job: Job = { ...defaults, tool: 'join', input: first.path, start: 0, end: 0 }
      const engine = { version: '7', devices: [] }
      const plan = planJob(job, first, dir, engine, exe, clips)
      assert.equal(plan.error, undefined)
      assert.ok(plan.manifest!.indexOf('sunset') < plan.manifest!.indexOf('coast'))
      const [output] = await runner.start(exe, plan, () => {})
      const [merged] = await scan(exe, [output])
      assert.ok(Math.abs(merged.duration - plan.seconds) < 0.2 && merged.audio)
      const [silent] = await runner.start(
        exe,
        planJob({ ...job, tool: 'trim', end: 1, mute: true }, first, dir, engine, exe),
        () => {}
      )
      const mixed = await scan(exe, [silent, output])
      assert.match(planJob(job, mixed[0], dir, engine, exe, mixed).error!, /兼容拼接/)
      assert.ok(planJob({ ...job, fine: true }, mixed[0], dir, engine, exe, mixed).error)
      const fine = planJob(
        { ...job, fine: true },
        mixed[0],
        dir,
        { ...engine, devices: ['h264_nvenc'] },
        exe,
        mixed
      )
      assert.ok(fine.args.includes('h264_nvenc'))
      // Exercise the actual filter graph without needing an encoder on CI.
      execFileSync(exe, [
        '-v',
        'error',
        '-i',
        silent,
        '-t',
        '1',
        '-i',
        output,
        '-filter_complex',
        fine.args[fine.args.indexOf('-filter_complex') + 1],
        '-map',
        '[v]',
        '-map',
        '[a]',
        '-t',
        '2',
        '-f',
        'null',
        '-',
      ])
      const repeat = planJob(job, merged, dir, engine, exe, [merged, first])
      await runner.start(exe, repeat, () => {})
      const missing = { ...first, path: join(dir, 'missing.mp4') }
      const broken = planJob(job, first, dir, engine, exe, [first, missing])
      await assert.rejects(runner.start(exe, broken, () => {}))
      await assert.rejects(stat(broken.outputs[0]), { code: 'ENOENT' })
      assert.ok(!(await readdir(dir)).some((s) => s.startsWith('.opal-')))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
)
