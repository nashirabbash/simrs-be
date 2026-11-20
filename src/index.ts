import { Elysia } from 'elysia'
import { log } from './logger'

new Elysia()
  .get('/', () => 'Hello Elysia')
  .listen(3000, () => {
    log({ level: 'success', event: 'api.started', outcome: 'success' })
  })
