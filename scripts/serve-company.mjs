// Opens the company site on this computer the way AWS serves it: node scripts/serve-company.mjs [port]
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

const dir = new URL('../company/', import.meta.url)
const { routes } = JSON.parse((await readFile(new URL('amplify.jsonc', dir), 'utf8')).replace(/^\s*\/\/.*$/gm, ''))
const types = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', txt: 'text/plain; charset=utf-8', xml: 'application/xml', png: 'image/png', jpg: 'image/jpeg' }
const port = Number(process.argv[2]) || 4000

createServer(async (request, response) => {
  let path = new URL(request.url, 'http://localhost').pathname
  const route = routes[path]
  if (route?.status) return response.writeHead(route.status, { location: route.to }).end()
  if (route) path = route.to
  if (path === '/') path = '/index.html'
  try {
    const body = await readFile(new URL(`.${path}`, dir))
    response.writeHead(200, { 'content-type': types[path.split('.').pop()] ?? 'application/octet-stream' }).end(body)
  } catch { response.writeHead(404).end('Not Found') }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
