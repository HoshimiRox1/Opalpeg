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
