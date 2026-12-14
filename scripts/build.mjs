import { build } from 'esbuild'
await build({
  entryPoints: ['desktop/main.ts', 'desktop/preload.ts'],
  bundle: true,
  platform: 'node',
  external: ['electron'],
  outdir: 'dist',
  outExtension: { '.js': '.cjs' },
  target: 'node22',
})
