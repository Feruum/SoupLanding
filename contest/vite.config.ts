import { defineConfig } from 'vite'
import { readShowcaseSite } from './data/compose.ts'
import interfaceCopy from './src/locale-copy.json' with { type: 'json' }
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { relative, join, sep } from 'node:path'

const root = fileURLToPath(new URL('.', import.meta.url))
const imageRoot = fileURLToPath(new URL('./public/images/', import.meta.url))
const assets = readdirSync(imageRoot, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map(
    (entry) =>
      `images/${relative(imageRoot, join(entry.parentPath, entry.name)).split(sep).join('/')}`,
  )

export default defineConfig({
  root,
  base: './',
  plugins: [
    {
      name: 'runtime-showcase-data',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (request.url?.split('?')[0] !== '/site.json') return next()
          try {
            response.setHeader(
              'Content-Type',
              'application/json; charset=utf-8',
            )
            response.setHeader('Cache-Control', 'no-store')
            response.end(readShowcaseSite())
          } catch (error) {
            server.config.logger.error(String(error))
            response.statusCode = 500
            response.end('Cannot compose catalogue')
          }
        })
      },
    },
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('../src/', import.meta.url)) },
  },
  define: {
    __LOCAL_IMAGES__: JSON.stringify(assets),
    __DEFAULT_INTERFACE_COPY__: JSON.stringify(interfaceCopy.en),
  },
  server: {
    port: 3113,
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
  },
  preview: { port: 3115 },
  build: { outDir: '../dist/client', emptyOutDir: true, assetsInlineLimit: 0 },
})
