import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { NetworkMonitor } from '#services/network_monitor'

app.ready(async () => {
  const { WebSocketServer } = await import('ws')

  const server = await app.container.make('server')
  const httpServer = server.getNodeServer()

  if (!httpServer) {
    logger.error('Could not get Node.js HTTP server for WebSocket')
    return
  }

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' })
  const monitor = new NetworkMonitor()

  logger.info('WebSocket server started on /ws')
  logger.info('Network monitor started - checking sites every 3 seconds')

  await monitor.start()

  wss.on('connection', async (ws) => {
    logger.debug('WebSocket client connected')

    // Send current state immediately
    const initPayload = JSON.stringify(await monitor.getPayload('init'))
    ws.send(initPayload)

    const listener = (data: string) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(data)
      }
    }

    monitor.subscribe(listener)

    ws.on('close', () => {
      logger.debug('WebSocket client disconnected')
      monitor.unsubscribe(listener)
    })

    ws.on('error', (err) => {
      logger.error({ err }, 'WebSocket error')
      monitor.unsubscribe(listener)
    })
  })

  app.terminating(async () => {
    monitor.stop()
    wss.close()
    logger.info('WebSocket server and monitor stopped')
  })
})
