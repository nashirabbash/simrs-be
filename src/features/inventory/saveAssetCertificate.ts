import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { insertCertificateRecord } from '../../db/import-repository'
import { findAssetById } from '../../db/inventory-repository'
import { log } from '../../logger'
import { MAX_DOCUMENT_SIZE_BYTES, STORAGE_ROOT } from './inventory.constants'
import type { MedicalAssetDto } from './inventory.types'

const certificateMetaSchema = z.object({
  certificateNumber: z.string().trim().min(1, 'Nomor sertifikat wajib diisi.'),
  calibrationDate: z.string().trim().min(1, 'Tanggal kalibrasi wajib diisi.'),
  nextCalibrationDate: z.string().trim().optional().default(''),
  issuer: z.string().trim().min(1, 'Penerbit sertifikat wajib diisi.'),
  statedResult: z.string().trim().min(1, 'Hasil kalibrasi wajib diisi.'),
})

function isPdfHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  )
}

export async function saveAssetCertificate(
  assetId: string,
  input: {
    certificateNumber: string
    calibrationDate: string
    nextCalibrationDate?: string
    issuer: string
    statedResult: string
    file?: File | null
  },
): Promise<MedicalAssetDto | null> {
  const existing = await findAssetById(assetId.trim())
  if (!existing) return null

  const meta = certificateMetaSchema.parse(input)
  let fileReference: string | null = null

  if (input.file && input.file.size > 0) {
    if (input.file.size > MAX_DOCUMENT_SIZE_BYTES) {
      throw new Error('Ukuran PDF sertifikat melebihi batas 50 MB.')
    }
    const bytes = new Uint8Array(await input.file.arrayBuffer())
    if (!isPdfHeader(bytes)) {
      throw new Error('File sertifikat harus berupa PDF yang valid.')
    }
    const safeId = existing.assetId.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
    const fileName = `cert-${safeId}-${Date.now()}.pdf`
    const certDir = join(STORAGE_ROOT, 'certificates')
    await mkdir(certDir, { recursive: true })
    await writeFile(join(certDir, fileName), bytes)
    fileReference = fileName
  }

  const updated = await insertCertificateRecord({
    assetId: existing.assetId,
    certificateNumber: meta.certificateNumber,
    calibrationDate: meta.calibrationDate,
    nextCalibrationDate: meta.nextCalibrationDate || null,
    issuer: meta.issuer,
    statedResult: meta.statedResult,
    fileReference,
  })

  log({
    level: 'info',
    event: 'inventory.certificate.saved',
    outcome: 'success',
    submissionId: existing.assetId,
  })
  return updated
}
