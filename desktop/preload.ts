import { contextBridge, ipcRenderer as ipc, webUtils } from 'electron'
import type { Bridge, TaskProgress } from '../src/model'
const bridge: Bridge = {
  init: () => ipc.invoke('init'),
  engine: () => ipc.invoke('engine'),
  importFiles: (kind, files) =>
    ipc.invoke(
      'import',
      kind,
      files?.map((file) => webUtils.getPathForFile(file))
    ),
  resume: () => ipc.invoke('resume'),
  forget: (inputs) => ipc.send('forget', inputs),
  chooseAudio: () => ipc.invoke('audio'),
  directory: () => ipc.invoke('directory'),
  openDirectory: () => ipc.invoke('open'),
  preview: (job) => ipc.invoke('preview', job),
  run: (jobs) => ipc.invoke('run', jobs),
  progress(fn) {
    const handler = (_: unknown, value: TaskProgress) => fn(value)
    ipc.on('progress', handler)
    return () => {
      ipc.off('progress', handler)
    }
  },
  makePreview: (input) => ipc.invoke('make-preview', input),
  cancel: () => ipc.send('cancel'),
  control: (action) => ipc.send('control', action),
}
contextBridge.exposeInMainWorld('opal', bridge)
