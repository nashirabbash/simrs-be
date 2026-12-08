import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { findAssetById, updateAssetRecord } from '../../db/inventory-repository'
import { log } from '../../logger'
import { MAX_PHOTO_SIZE_BYTES, STORAGE_ROOT } from './inventory.constants'
import type { MedicalAssetDto } from './inventory.types'

function detectImageExtension(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return 'jpg'
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'png'
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp'
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'gif'
  }
  return null
}

export async function saveAssetPhoto(
  assetId: string,
  file: File,
): Promise<MedicalAssetDto | null> {
  const existing = await findAssetById(assetId.trim())
  if (!existing) return null

  if (!file || file.size <= 0) {
    throw new Error('File foto tidak boleh kosong.')
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    throw new Error('Ukuran foto melebihi batas maksimum 20 MB.')
  }

  const buffer = new Uint8Array(await file.arrayBuffer())
  const ext = detectImageExtension(buffer)
  if (!ext) {
    throw new Error(
      'Format foto tidak valid. Gunakan JPG, PNG, WEBP, atau GIF.',
    )
  }

  const safeId = existing.assetId.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
  const fileName = `${safeId}-${Date.now()}.${ext}`
  const photoDir = join(STORAGE_ROOT, 'photos')
  await mkdir(photoDir, { recursive: true })
  await writeFile(join(photoDir, fileName), buffer)

  const photoUrl = `/api/photos/${fileName}`
  const updated = await updateAssetRecord(existing.assetId, { photoUrl })
  log({
    level: 'info',
    event: 'inventory.photo.saved',
    outcome: 'success',
    submissionId: existing.assetId,
  })
  return updated
}
