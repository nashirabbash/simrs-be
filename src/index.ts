import { Elysia } from 'elysia'
import { bootInventory } from './features/inventory/bootInventory'
import { createInventoryRoutes } from './features/inventory/routes'
import { log } from './logger'

async function startServer() {
  await bootInventory()

  new Elysia()
    .get('/', () => 'Hello Elysia')
    .use(createInventoryRoutes())
    .group('/api', (app) => app.use(createInventoryRoutes()))
    .listen(3000, () => {
      log({ level: 'success', event: 'api.started', outcome: 'success' })
    })
}

startServer().catch((err: unknown) => {
  log({
    level: 'error',
    event: 'api.startup.failed',
    outcome: 'failure',
    requestId: err instanceof Error ? err.message : 'unknown',
  })
  process.exit(1)
})
