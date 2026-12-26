import fs from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// The leadership file must not even contain the team-only results.
const leadershipData = {
  name: 'leadership-data',
  enforce: 'pre',
  load(id) {
    if (!id.endsWith('cohorts.json')) return
    const data = JSON.parse(fs.readFileSync(id, 'utf8'))
    for (const c of data.cohorts) {
      delete c.quality
      delete c.traits
      delete c.ml
      delete c.selfBelief.alpha
    }
    return JSON.stringify(data)
  },
}

// Each build is one self-contained HTML file that opens with a double-click.
export default defineConfig(({ mode }) => {
  const leadership = mode === 'leadership'
  return {
    root: 'app',
    define: { __LEADERSHIP__: JSON.stringify(leadership) },
    build: { outDir: leadership ? '../dist/leadership' : '../dist', emptyOutDir: true },
    plugins: [leadership && leadershipData, react(), tailwindcss(), viteSingleFile()],
    server: { host: '127.0.0.1' },
  }
})
