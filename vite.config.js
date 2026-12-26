import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// One self-contained dist/index.html that opens with a double-click.
export default defineConfig({
  root: 'app',
  build: { outDir: '../dist', emptyOutDir: true },
  plugins: [react(), tailwindcss(), viteSingleFile()],
  server: { host: '127.0.0.1' },
})
