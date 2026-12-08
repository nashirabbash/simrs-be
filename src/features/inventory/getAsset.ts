import { findAssetById } from '../../db/inventory-repository'
import type { MedicalAssetDto } from './inventory.types'

export async function getAsset(
  assetId: string,
): Promise<MedicalAssetDto | null> {
  return findAssetById(assetId.trim())
}
