import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// Include every hashed game asset, even pictures for levels not yet visited.
// Relative URLs also keep installations under the GitHub Pages project path.
export default defineConfig({
  plugins: [{
    name: 'offline-game',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const files = ['manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']
      const version = createHash('sha256')
      for (const file of files) version.update(readFileSync('public/' + file))
      for (const [file, asset] of Object.entries(bundle)) {
        files.push(file)
        version.update(file).update(asset.type === 'chunk' ? asset.code : asset.source)
      }
      const worker = readFileSync('src/sw.js', 'utf8')
      const id = version.update(worker).digest('hex').slice(0, 16)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const version = '${id}'\nconst files = ${JSON.stringify(files)}\n${worker}`,
      })
    },
  }],
})
