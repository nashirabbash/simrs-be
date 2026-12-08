import { z } from 'zod'
import {
  allocateNextAssetIds,
  insertAssetRecord,
} from '../../db/inventory-repository'
import { log } from '../../logger'
import type { MedicalAssetDto } from './inventory.types'

const createAssetSchema = z.object({
  assetName: z.string().trim().min(1, 'Nama barang wajib diisi.'),
  brand: z.string().trim().optional().default(''),
  model: z.string().trim().optional().default(''),
  serialNumber: z.string().trim().optional().default(''),
  condition: z.enum(['B', 'RR', 'RB']),
  inventoryNumber: z.string().trim().optional().default(''),
  location: z
    .string()
    .trim()
    .min(1, 'Tempat wajib dipilih untuk entri manual baru.'),
  notes: z.string().trim().optional().default(''),
})

export async function createAsset(payload: unknown): Promise<MedicalAssetDto> {
  const parsed = createAssetSchema.parse(payload)
  const [assetId] = await allocateNextAssetIds(1)
  if (!assetId) {
    throw new Error('Gagal membuat ID internal aset.')
  }
  const created = await insertAssetRecord({
    assetId,
    assetName: parsed.assetName,
    brand: parsed.brand,
    model: parsed.model,
    serialNumber: parsed.serialNumber,
    condition: parsed.condition,
    inventoryNumber: parsed.inventoryNumber,
    photoUrl: null,
    location: parsed.location,
    notes: parsed.notes,
  })
  log({
    level: 'info',
    event: 'inventory.asset.created',
    outcome: 'success',
    submissionId: created.assetId,
  })
  return created
}
