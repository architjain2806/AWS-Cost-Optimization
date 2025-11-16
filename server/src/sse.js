// Simple Server-Sent Events broadcaster
const clients = new Set()

export function initSSE(app) {
  app.get('/api/events', (req, res) => {
    // headers
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    })
    res.flushHeaders && res.flushHeaders()
    // send a comment to establish the connection
    res.write(':ok\n\n')

    clients.add(res)
    console.info('SSE client connected', { ip: req.ip || req.connection?.remoteAddress, clients: clients.size })

    // keep alive ping every 20s
    const interval = setInterval(() => {
      try { res.write(':keep-alive\n\n') } catch (e) { }
    }, 20000)

    req.on('close', () => {
      clients.delete(res)
      clearInterval(interval)
      console.info('SSE client disconnected', { ip: req.ip || req.connection?.remoteAddress, clients: clients.size })
    })
  })
}

export function broadcast(event) {
  try {
    const payload = `data: ${JSON.stringify(event)}\n\n`
    console.info('SSE broadcast', { event, targets: clients.size })
    for (const res of Array.from(clients)) {
      try {
        res.write(payload)
      } catch (e) {
        clients.delete(res)
      }
    }
  } catch (e) {
    console.error('SSE broadcast error', e)
  }
}
