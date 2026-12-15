import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dirname, join, resolve } from 'node:path'
import { organize } from '../desktop/library'
import { planJob } from '../desktop/commands'
import { ExportQueue } from '../desktop/queue'
import { Runner } from '../desktop/runtime'
import { jobsFor, summarize } from '../src/batch'
import { makeTree, markFiles } from '../src/tree'
import { defaults, type Media, type Plan } from '../src/model'

function source(root: string, relative: string): Media {
  const path = resolve(root, relative)
  return {
    root: resolve(root),
    folder: dirname(path),
    path,
    name: relative.split('/').pop()!,
    url: '',
    size: 12000000,
    duration: 12,
    width: 1280,
    height: 720,
    fps: 24,
    audio: true,
  }
}
const first = source('A/旅行', '海岸.mp4')
const second = source('A/旅行', '一天/湖区/片段.mp4')
const other = source('B/旅行', '海岸.mp4')
const all = organize([], [first, second, other])
const jobs = jobsFor(all, true, 'split', { ...defaults, splitOutput: '仅音频' }, {}, false)
const plan = (i: number) =>
  planJob(jobs[i], all[i], 'outputs', { version: '7', devices: [] }, 'ffmpeg.exe')

test('nested import and overlapping roots keep one copy under the outermost folder', () => {
  const child = source('A/旅行/一天', '湖区/片段.mp4')
  for (const items of [organize([child], [first, second]), organize([first, second], [child])]) {
    assert.equal(items.length, 2)
    assert.deepEqual(items.find((m) => m.path === second.path)?.folders, ['旅行', '一天', '湖区'])
  }
})
test('folder checks include descendants and do not affect same-named siblings', () => {
  const tree = makeTree(all)
  assert.equal(tree.size, 2)
  const travel = tree.get('旅行')!
  assert.equal(travel.members.length, 2)
  let selection = markFiles(new Set(), travel.members, true)
  assert.deepEqual(selection, new Set([first.path, second.path]))
  selection = markFiles(selection, travel.children.get('一天')!.members, false)
  assert.deepEqual(selection, new Set([first.path]))
})
test('output paths reflect roots, separate aliases and respect single-file behavior', () => {
  assert.deepEqual(plan(0).outputs, [join('outputs', '旅行', '海岸_音频.mka')])
  assert.deepEqual(plan(1).outputs, [join('outputs', '旅行', '一天', '湖区', '片段_音频.mka')])
  assert.deepEqual(plan(2).outputs, [join('outputs', '旅行 (1)', '海岸_音频.mka')])
  const video = planJob(
    { ...jobs[0], batch: false, splitOutput: '仅画面' },
    { ...first, audio: false },
    'outputs',
    { version: '7', devices: [] },
    'ffmpeg.exe'
  )
  assert.equal(video.error, undefined)
  assert.deepEqual(video.outputs, [join('outputs', '海岸_无声.mp4')])
})
test('clip times and automatic bitrates are calculated per input', () => {
  const range = { start: 1, end: 3 }
  const clip = jobsFor(all, true, 'trim', defaults, { ['trim:' + first.path]: range }, false)
  assert.deepEqual(
    clip.map((j) => j.end),
    [3, 12, 12]
  )
  const rates = jobsFor([first, { ...second, size: 1000000 }], true, 'compress', defaults, {}, true)
  assert.ok(rates[0].bitrate > rates[1].bitrate)
})
class MockRunner extends Runner {
  override async start(_exe: string, operation: Plan) {
    if (operation.error) throw Error(operation.error)
    return operation.outputs
  }
}
test('failed items are reported without interrupting the queue', async () => {
  const queue = new ExportQueue(new MockRunner())
  const result = await queue.run(
    '',
    jobs,
    async (j) => ({ ...plan(jobs.indexOf(j)), error: j === jobs[1] ? '无音轨' : undefined }),
    () => {}
  )
  assert.deepEqual(result.failures, [{ input: second.path, message: '无音轨' }])
  assert.equal(result.succeeded, 2)
  assert.match(summarize(result, 3, true).message, /失败 1 项/)
})
test('cancel stops the queue before starting the next item', async () => {
  const queue = new ExportQueue(new MockRunner())
  let planned = 0
  const result = await queue.run(
    '',
    jobs,
    async () => plan(planned++),
    (task) => {
      if (task.percent === 100) queue.cancel()
    }
  )
  assert.equal(planned, 1)
  assert.equal(result.cancelled, true)
  assert.equal(result.succeeded, 1)
  assert.equal(queue.active, false)
})

test('join produces a single ordered job and resumed batches stay in their original subfolders', () => {
  const clips = [second, first]
  assert.deepEqual(jobsFor([first], false, 'join', defaults, {}, false), [])
  const sequence = jobsFor(clips, false, 'join', defaults, {}, false)
  assert.equal(sequence.length, 1)
  assert.deepEqual(sequence[0].clips, [second.path, first.path])
  const result = source('outputs', '旅行/一天/湖区/片段_剪辑.mp4')
  const [item] = organize([], [{ ...result, outputRoot: result.root }])
  const [job] = jobsFor([item], true, 'clean', defaults, {}, false)
  const plan = planJob(job, item, 'exports', { version: '7', devices: [] }, 'ffmpeg.exe')
  assert.deepEqual(plan.outputs, [join('exports', '旅行', '一天', '湖区', '片段_剪辑_已清理.mp4')])
})
