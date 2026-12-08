import { findAllAssets } from '../../db/inventory-repository'
import type { MedicalAssetDto } from './inventory.types'

export async function listAssets(): Promise<MedicalAssetDto[]> {
  return findAllAssets()
}
