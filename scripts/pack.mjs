import { downloadArtifact } from '@electron/get'
import extract from 'extract-zip'
import { rcedit } from 'rcedit'
import { createHash } from 'node:crypto'
import { readFile, writeFile, cp, unlink, mkdir, rename, mkdtemp } from 'node:fs/promises'
import { resolve, join } from 'node:path'

async function json(path) {
  return JSON.parse(await readFile(path, 'utf8'))
}
const pkg = await json('package.json')
const version = (await json('node_modules/electron/package.json')).version
const file = 'electron-v' + version + '-win32-x64.zip'
const archive =
  process.env.ELECTRON_ZIP ||
  (await downloadArtifact({ version, artifactName: 'electron', platform: 'win32', arch: 'x64' }))
const hash = createHash('sha256')
  .update(await readFile(archive))
  .digest('hex')
if (hash !== (await json('node_modules/electron/checksums.json'))[file])
  throw Error('Electron checksum mismatch')
await mkdir('release', { recursive: true })
const base = await mkdtemp(resolve('release/build-'))
const dir = join(base, 'Opalpeg')
await extract(archive, { dir })
await unlink(join(dir, 'resources/default_app.asar'))
await rename(join(dir, 'electron.exe'), join(dir, 'Opalpeg.exe'))
const relative = (p) => (process.platform === 'win32' ? p : p.replaceAll('/', '\\'))
await rcedit(relative(join('release', base.split(/[\\/]/).pop(), 'Opalpeg', 'Opalpeg.exe')), {
  icon: relative('assets/icon.ico'),
  'file-version': pkg.version,
  'product-version': pkg.version,
  'version-string': {
    ProductName: 'Opalpeg',
    FileDescription: 'Opalpeg',
    OriginalFilename: 'Opalpeg.exe',
    InternalName: 'Opalpeg',
    CompanyName: 'Opalpeg',
  },
})
const app = join(dir, 'resources/app')
await mkdir(app)
await writeFile(
  join(app, 'package.json'),
  JSON.stringify({ name: pkg.name, version: pkg.version, productName: pkg.productName, main: pkg.main })
)
await cp('dist', join(app, 'dist'), { recursive: true })
for (const folder of ['bin', 'assets', 'licenses'])
  await cp(folder, join(dir, folder), { recursive: true })
await mkdir(join(dir, 'outputs'))
await cp('README.md', join(dir, 'README.md'))
console.log(dir)
