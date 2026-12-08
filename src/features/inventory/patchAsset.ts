import { z } from 'zod'
import { updateAssetRecord } from '../../db/inventory-repository'
import { log } from '../../logger'
import type { MedicalAssetDto } from './inventory.types'

const patchAssetSchema = z.object({
  assetName: z.string().trim().min(1).optional(),
  brand: z.string().trim().optional(),
  model: z.string().trim().optional(),
  serialNumber: z.string().trim().optional(),
  condition: z.enum(['B', 'RR', 'RB']).optional(),
  inventoryNumber: z.string().trim().optional(),
  location: z.string().trim().nullable().optional(),
  notes: z.string().trim().optional(),
  archived: z.boolean().optional(),
})

export async function patchAsset(
  assetId: string,
  payload: unknown,
): Promise<MedicalAssetDto | null> {
  const parsed = patchAssetSchema.parse(payload)
  const normalizedLocation = parsed.location === '' ? null : parsed.location
  const updated = await updateAssetRecord(assetId.trim(), {
    ...parsed,
    location: normalizedLocation,
  })
  if (updated) {
    log({
      level: 'info',
      event: 'inventory.asset.updated',
      outcome: 'success',
      submissionId: updated.assetId,
    })
  }
  return updated
}
