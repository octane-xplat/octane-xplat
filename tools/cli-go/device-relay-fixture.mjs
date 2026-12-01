// Test-only upstream: real WebSocket framing without adding a server dependency.
import { renameSync, writeFileSync } from 'node:fs'

const [, , ready, requests] = process.argv
const seen = []

function publishJson(path, value) {
  const temporary = path + '.tmp'

  writeFileSync(temporary, JSON.stringify(value))
  renameSync(temporary, path)
}
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request, server) {
    if (seen.length >= 64) {
      return new Response('Fixture request bound', { status: 503 })
    }

    const url = new URL(request.url)
    const record = { path: url.pathname + url.search, origin: request.headers.get('origin') }

    seen.push(record)
    publishJson(requests, seen)
    if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      return server.upgrade(request) ? undefined : new Response('Upgrade refused', { status: 400 })
    }

    return Response.json(record)
  },
  websocket: {
    message(socket, data) {
      socket.send(data)
    },
  },
})

publishJson(ready, { port: server.port })
process.on('SIGTERM', () => {
  server.stop(true)
  process.exit(0)
})
