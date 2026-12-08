import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { ensureSchema } from '../../db/client'
import { STORAGE_ROOT } from './inventory.constants'

export async function bootInventory(): Promise<void> {
  await mkdir(join(STORAGE_ROOT, 'photos'), { recursive: true })
  await mkdir(join(STORAGE_ROOT, 'certificates'), { recursive: true })
  await ensureSchema()
}
