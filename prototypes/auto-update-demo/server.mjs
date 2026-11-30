// Side-by-side demo of app updates: the build from before automatic updates next to the current one.
// Serves each production build on its own port and fakes new releases in memory.
// Usage: node prototypes/auto-update-demo/server.mjs <dist-before> <dist>
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const [beforeRoot, currentRoot] = process.argv.slice(2).map((root) => path.resolve(root))
if (!beforeRoot || !currentRoot) {
  console.error('Usage: node server.mjs <dist-before> <dist>')
  process.exit(1)
}
const demoRoot = path.dirname(fileURLToPath(import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.txt': 'text/plain',
}

function serveBuild(root, port) {
  let release = 0
  let delayMs = 0
  createServer(async (request, response) => {
    const url = new URL(request.url, 'http://demo')
    response.setHeader('access-control-allow-origin', '*')
    if (url.pathname === '/__demo/publish' && request.method === 'POST') {
      release += 1
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ release }))
      return
    }
    if (url.pathname === '/__demo/network' && request.method === 'POST') {
      delayMs = Number(url.searchParams.get('delay') ?? 0)
      response.writeHead(204).end()
      return
    }
    // A simulated slow connection, so the opening hold can be seen running out.
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs))
    if (url.pathname === '/__demo/agent.js') {
      response.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' })
      response.end(await readFile(path.join(demoRoot, 'agent.js')))
      return
    }
    let file = path.join(root, decodeURIComponent(url.pathname))
    if (!file.startsWith(root)) {
      response.writeHead(403).end()
      return
    }
    try {
      if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html')
      let body = await readFile(file)
      const extension = path.extname(file)
      if (url.pathname === '/service-worker.js') {
        // A changed worker script is how the browser learns of a new release.
        body = Buffer.concat([body, Buffer.from('\n// demo release ' + release + '\n')])
      }
      if (extension === '.html') {
        body = Buffer.from(body.toString().replace('</head>', '<script src="/__demo/agent.js"></script></head>'))
      }
      response.writeHead(200, {
        'content-type': types[extension] ?? 'application/octet-stream',
        'cache-control': extension === '.html' || url.pathname === '/service-worker.js' ? 'no-cache' : 'max-age=60',
      })
      response.end(request.method === 'HEAD' ? undefined : body)
    } catch {
      response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found')
    }
  }).listen(port, '127.0.0.1')
}

serveBuild(beforeRoot, 4317)
serveBuild(currentRoot, 4318)
createServer(async (request, response) => {
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
  response.end(await readFile(path.join(demoRoot, 'index.html')))
}).listen(4319, '127.0.0.1')
console.log('Demo: http://127.0.0.1:4319/  (before: 4317, now: 4318)')
