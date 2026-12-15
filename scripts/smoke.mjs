// Exercise the built Electron window and bundled FFmpeg, using a temporary library.
import { _electron } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, copyFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join, dirname } from 'node:path'
const root = await mkdtemp(join(tmpdir(), 'opal-desktop-'))
const paths = [join(root, 'A', '旅行日记'), join(root, 'B', '旅行日记')]
const out = join(root, '导出')
const executablePath = process.argv[2]
let app
try {
  for (const [to, src] of [
    ['A/旅行日记/海岸.mp4', 'coast'],
    ['A/旅行日记/第一天/片段.mp4', 'sunset'],
    ['A/旅行日记/第一天/湖区/片段.mp4', 'mountain'],
    ['B/旅行日记/海岸.mp4', 'coast'],
  ]) {
    await mkdir(dirname(join(root, to)), { recursive: true })
    await copyFile(resolve('assets', src + '.mp4'), join(root, to))
  }
  await mkdir(out)
  app = await _electron.launch({ executablePath, args: process.argv.slice(3) })
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(45000)
  await page.waitForSelector('button.action:enabled')
  await page.getByText('清空', { exact: true }).click()
  // Substitute only the OS file chooser. Import, playback and export use the production IPC code.
  await app.evaluate(
    ({ dialog }, params) => {
      dialog.showOpenDialog = async (_win, options) => ({
        filePaths: options.defaultPath ? [params.out] : params.paths,
      })
    },
    { out, paths }
  )
  await page.locator('.drop .outline').click()
  await page.waitForSelector('.file')
  assert.equal(await page.locator('.file').count(), 4)
  const select = (label) => page.getByLabel(label, { exact: true })
  await select('选择文件夹 旅行日记').check()
  assert.equal(await page.locator('.file input:checked').count(), 3)
  await select('选择文件夹 湖区').uncheck()
  assert(await select('选择文件夹 旅行日记').evaluate((e) => e.indeterminate))
  await page.locator('.group').filter({ hasText: '第一天' }).click()
  assert.equal(await page.locator('.file').count(), 2)
  await page.locator('.group').filter({ hasText: '第一天' }).click()
  await select('选择文件夹 旅行日记 (1)').check()
  await page.locator('.directory').click()
  await page.getByRole('button', { name: '音画分离', exact: true }).click()
  await page.locator('.form select').selectOption({ label: '仅音频' })
  if (process.env.OPAL_SCREENSHOT) await page.screenshot({ path: process.env.OPAL_SCREENSHOT })
  await page.locator('.action').click()
  await page.waitForSelector('.message.ok')
  for (const file of [
    '旅行日记/第一天/片段_音频.mka',
    '旅行日记/海岸_音频.mka',
    '旅行日记 (1)/海岸_音频.mka',
  ]) {
    assert((await stat(join(out, file))).size > 0)
  }
  await assert.rejects(stat(join(out, '旅行日记/第一天/湖区')), { code: 'ENOENT' })
  await page.getByRole('button', { name: '清除元数据', exact: true }).click()
  await select('全选').check()
  await page.locator('.fileInfo').filter({ hasText: '海岸.mp4' }).first().click()
  await page.locator('.group').filter({ hasText: '第一天' }).click()
  await rm(join(paths[0], '第一天/片段.mp4'), { recursive: true, maxRetries: 5 })
  await page.locator('.group').filter({ hasText: '第一天' }).click()
  await page.locator('.action').click()
  await page.waitForSelector('.message')
  assert.match(await page.locator('.message').innerText(), /成功 3 项 · 失败 1 项/)
  assert((await stat(join(out, '旅行日记/第一天/湖区/片段_已清理.mp4'))).size > 0)
  // Removing a collapsed branch includes the previewed file and its hidden siblings.
  const removeFolder = (name) =>
    page.getByRole('button', { name: '移除文件夹 ' + name, exact: true }).click()
  await page.locator('.fileInfo').filter({ hasText: '片段.mp4' }).last().click()
  await page.locator('.group').filter({ hasText: '第一天' }).click()
  await removeFolder('第一天')
  assert.equal(await page.locator('.group').count(), 2)
  assert.equal(await page.locator('.file input:checked').count(), 2)
  assert.match(await page.locator('.caption').innerText(), /海岸.mp4/)
  assert((await stat(join(paths[0], '第一天/湖区/片段.mp4'))).size > 0)

  await removeFolder('旅行日记')
  const survivor = join(paths[1], '海岸.mp4')
  assert.equal(await page.locator('.fileInfo').getAttribute('title'), survivor)
  assert.equal(await page.locator('.file input:checked').count(), 1)
  assert((await stat(join(paths[0], '海岸.mp4'))).size > 0)
  await removeFolder('旅行日记 (1)')
  assert.equal(await page.locator('.file').count(), 0)
  assert.equal(await page.locator('.player video').count(), 0)

  // Re-import one file. Stale main-process entries must not reappear.
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ filePaths: [file] })
  }, survivor)
  await page.locator('.drop .solid').click()
  await page.waitForSelector('.file')
  assert.equal(await page.locator('.file').count(), 1)
  assert.equal(await page.locator('.file input:checked').count(), 0)
  await page.locator('.file .icon').click()
  assert.equal(await page.locator('.file').count(), 0)
  await page.locator('.drop .solid').click()
  await page.waitForSelector('.file')
  await page.getByText('清空', { exact: true }).click()
  assert.equal(await page.locator('.file').count(), 0)
  // Join in a custom order, then trim and clean the new file without a file dialog.
  await app.evaluate(
    ({ dialog }, files) => {
      dialog.showOpenDialog = async () => ({ filePaths: files })
    },
    [survivor, join(paths[0], '第一天/湖区/片段.mp4')]
  )
  await page.locator('.drop .solid').click()
  await page.waitForSelector('.file')
  await page.getByRole('button', { name: '视频拼接', exact: true }).click()
  await select('选择 海岸.mp4').check()
  assert(await page.locator('.action').isDisabled())
  await select('选择 片段.mp4').check()
  await page.locator('.clip [title="上移"]').last().click()
  assert.match(await page.locator('.clip').first().innerText(), /片段.mp4/)
  if (process.env.OPAL_SCREENSHOT)
    await page.screenshot({ path: process.env.OPAL_SCREENSHOT + '.join.png' })
  await page.locator('.action').click()
  await page.waitForSelector('.message.ok')
  assert((await stat(join(out, '片段_拼接.mp4'))).size > 0)
  const next = (name) => page.locator('.nextStep').getByRole('button', { name, exact: true }).click()
  await next('剪辑')
  await page.waitForSelector('.caption:has-text("片段_拼接.mp4")')
  assert.equal(await page.locator('.file input:checked').count(), 0)
  await select('结束时间').fill('3')
  await select('结束时间').press('Enter')
  await page.locator('.action').click()
  await page.waitForSelector('.message.ok')
  if (process.env.OPAL_SCREENSHOT)
    await page.screenshot({ path: process.env.OPAL_SCREENSHOT + '.next.png' })
  await next('清除元数据')
  await page.waitForSelector('.caption:has-text("片段_拼接_剪辑.mp4")')
  await page.locator('.action').click()
  await page.waitForSelector('.message.ok')
  assert((await stat(join(out, '片段_拼接_剪辑_已清理.mp4'))).size > 0)
  await next('压缩')
  await page.waitForSelector('.caption:has-text("片段_拼接_剪辑_已清理.mp4")')
  assert.equal(await page.locator('.file').count(), 5)
  await page.getByRole('button', { name: '清除元数据', exact: true }).click()
  await select('选择 海岸.mp4').check()
  await select('选择 片段.mp4').check()
  await page.locator('.action').click()
  await page.waitForSelector('.message.ok')
  await next('剪辑')
  await page.waitForSelector('.nextStep', { state: 'hidden' })
  assert.equal(await page.locator('.file input:checked').count(), 2)
  assert.equal(await page.locator('.file:has(input:checked)').filter({ hasText: '_已清理' }).count(), 2)
  assert.deepEqual(errors, [])
  console.log(
    'Folder selection, extraction, failure recovery, metadata cleanup, folder removal, join and follow-up processing passed.'
  )
} finally {
  await app?.close()
  await rm(root, { recursive: true, force: true, maxRetries: 5 })
}
