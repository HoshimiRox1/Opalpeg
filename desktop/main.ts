import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { rmSync } from 'node:fs'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { defaults, type Job, type Media, type TaskProgress } from '../src/model'
import { detect, extensions, Runner, scan } from './runtime'
import { ExportQueue } from './queue'
import { organize } from './library'
import { planJob } from './commands'

const root = app.isPackaged ? path.dirname(process.execPath) : app.getAppPath()
const exe = path.join(root, 'bin', 'ffmpeg.exe')
let dir = path.join(root, 'outputs')
const runner = new Runner()
const queue = new ExportQueue(runner)
const library = new Map<string, Media>()
const audios = new Set<string>()

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1060,
    minHeight: 700,
    frame: false,
    show: false,
    title: 'Opalpeg',
    backgroundColor: '#f5f7fa',
    icon: path.join(root, 'assets', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.once('ready-to-show', () => win.show())
  const active = () => queue.active || runner.active
  win.on('close', (e) => {
    if (active()) {
      e.preventDefault()
      if (
        dialog.showMessageBoxSync(win, {
          type: 'question',
          buttons: ['继续处理', '取消任务并退出'],
          message: '正在导出，是否退出？',
        }) === 1
      ) {
        queue.cancel()
        const check = setInterval(() => {
          if (!active()) {
            clearInterval(check)
            win.destroy()
          }
        }, 100)
      }
    }
  })
  const engine = detect(exe)
  async function load(paths: string[], sample = false) {
    const items = await scan(exe, paths, sample)
    if (!items.length) return []
    const all = organize([...library.values()], items)
    library.clear()
    for (const item of all) library.set(item.path, item)
    // Put the selected import first while retaining the hierarchy of prior imports.
    const incoming = new Set(items.map((item) => item.path))
    return [
      ...all.filter((item) => incoming.has(item.path)),
      ...all.filter((item) => !incoming.has(item.path)),
    ]
  }
  ipcMain.handle('init', async () => ({
    dir,
    samples: await load(
      ['coast', 'sunset', 'mountain'].map((s) => path.join(root, 'assets', s + '.mp4')),
      true
    ),
  }))
  ipcMain.handle('engine', () => engine)
  ipcMain.handle('import', async (_, type, paths: string[]) => {
    if (type === 'drop') return load(paths)
    const { filePaths } = await dialog.showOpenDialog(
      win,
      type === 'files'
        ? { properties: ['openFile', 'multiSelections'], filters: [{ name: '视频', extensions }] }
        : { properties: ['openDirectory', 'multiSelections'] }
    )
    if (!filePaths.length) return []
    const imported = await load(filePaths)
    if (!imported.length) throw Error('没有找到可读取的视频，请检查文件和格式。')
    return imported
  })
  ipcMain.on('forget', (_, input?: string) => {
    if (input) library.delete(input)
    else library.clear()
  })
  ipcMain.handle('audio', async () => {
    const { filePaths } = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [
        {
          name: '音频',
          extensions: [
            'wav',
            'mka',
            'm4a',
            'aac',
            'mp3',
            'flac',
            'ogg',
            'opus',
            'wma',
            'ac3',
            'aif',
            'aiff',
          ],
        },
      ],
    })
    if (filePaths[0]) audios.add(filePaths[0])
    return filePaths[0] || ''
  })
  ipcMain.handle('directory', async () => {
    const { filePaths } = await dialog.showOpenDialog(win, {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: dir,
    })
    if (filePaths[0]) dir = filePaths[0]
    return dir
  })
  ipcMain.handle('open', async () => {
    await mkdir(dir, { recursive: true })
    return shell.openPath(dir)
  })
  async function plan(job: Job) {
    const item = library.get(job.input)
    if (!item || (job.audio && !audios.has(job.audio))) throw Error('请重新导入素材')
    return planJob(job, item, dir, await engine, exe)
  }
  ipcMain.handle('preview', (_, job) => plan(job))
  function update(task: TaskProgress) {
    if (win.isDestroyed()) return
    win.webContents.send('progress', task)
    win.setProgressBar((task.index + task.percent / 100) / task.total)
  }
  function finish() {
    if (!win.isDestroyed()) win.setProgressBar(-1)
  }
  ipcMain.handle('run', (_, jobs: Job[]) => queue.run(exe, jobs, plan, update).finally(finish))
  let cache: string | undefined
  ipcMain.handle('make-preview', async (_, input: string) => {
    const m = library.get(input)
    if (!m) throw Error('请重新导入视频。')
    cache ??= await mkdtemp(path.join(app.getPath('temp'), 'opalpeg-'))
    const job: Job = {
      ...defaults,
      input,
      tool: 'compress',
      bitrate: 2,
      height: m.height > 720 ? 720 : 0,
      start: 0,
      end: m.duration,
    }
    const [file] = await runner
      .start(exe, planJob(job, m, cache, await engine, exe), (percent) =>
        update({ input, index: 0, total: 1, percent })
      )
      .finally(finish)
    return pathToFileURL(file).href
  })
  app.on('will-quit', () => {
    if (cache)
      try {
        rmSync(cache, { recursive: true, force: true, maxRetries: 2 })
      } catch {
        /* OS temp directory can be in use */
      }
  })
  ipcMain.on('cancel', () => queue.cancel())
  ipcMain.on('control', (_, action) => {
    if (action === 'close') win.close()
    if (action === 'min') win.minimize()
    if (action === 'max') win.isMaximized() ? win.unmaximize() : win.maximize()
  })
  win.loadFile(path.join(__dirname, 'index.html'))
})
app.on('window-all-closed', () => app.quit())
