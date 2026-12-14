import { contextBridge, ipcRenderer as ipc, webUtils } from 'electron'
import type { Bridge } from '../src/model'
const bridge: Bridge = {
  init: () => ipc.invoke('init'),
  engine: () => ipc.invoke('engine'),
  importFiles: (kind, files) =>
    ipc.invoke(
      'import',
      kind,
      files?.map((file) => webUtils.getPathForFile(file))
    ),
  chooseAudio: () => ipc.invoke('audio'),
  directory: () => ipc.invoke('directory'),
  openDirectory: () => ipc.invoke('open'),
  preview: (job) => ipc.invoke('preview', job),
  run: (job) => ipc.invoke('run', job),
  progress(fn) {
    const handler = (_: unknown, value: number) => fn(value)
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
