import { sql } from './client'
import { findAssetById } from './inventory-repository'
import type { DbAssetRecord, NewAssetInsert } from './inventory-repository'

export async function hasImportedFileDigest(
  fileDigest: string,
): Promise<boolean> {
  const rows = await sql<Array<{ import_id: string }>>`
    SELECT import_id FROM inventory_imports WHERE file_digest = ${fileDigest} LIMIT 1
  `
  return rows.length > 0
}

export async function insertImportBatch(
  meta: {
    importId: string
    fileName: string
    fileDigest: string
    savedCount: number
    rejectedCount: number
  },
  items: NewAssetInsert[],
): Promise<void> {
  await sql.begin(async (tx) => {
    await tx.unsafe(
      `INSERT INTO inventory_imports (
        import_id, file_name, file_digest, saved_count, rejected_count
      ) VALUES ($1, $2, $3, $4, $5)`,
      [
        meta.importId,
        meta.fileName,
        meta.fileDigest,
        meta.savedCount,
        meta.rejectedCount,
      ],
    )
    for (const item of items) {
      await tx.unsafe(
        `INSERT INTO assets (
          asset_id, asset_name, brand, model, serial_number,
          condition, inventory_number, photo_reference, location, notes, import_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          item.assetId,
          item.assetName,
          item.brand,
          item.model,
          item.serialNumber,
          item.condition,
          item.inventoryNumber,
          item.photoUrl,
          item.location,
          item.notes,
          meta.importId,
        ],
      )
    }
  })
}

export async function insertCertificateRecord(input: {
  assetId: string
  certificateNumber: string
  calibrationDate: string
  nextCalibrationDate: string | null
  issuer: string
  statedResult: string
  fileReference: string | null
}): Promise<DbAssetRecord> {
  const seqRows = await sql<Array<{ seq: number }>>`
    SELECT nextval('cert_seq')::int AS seq
  `
  const seq = seqRows[0]?.seq ?? 100
  const certificateId = `CERT-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`
  await sql`
    INSERT INTO calibration_certificates (
      certificate_id, asset_id, certificate_number, calibration_date,
      next_calibration_date, issuer, stated_result, file_reference, matching_status
    ) VALUES (
      ${certificateId}, ${input.assetId}, ${input.certificateNumber},
      ${input.calibrationDate}, ${input.nextCalibrationDate}, ${input.issuer},
      ${input.statedResult}, ${input.fileReference}, 'confirmed'
    )
  `
  const updated = await findAssetById(input.assetId)
  if (!updated) {
    throw new Error('Aset tidak ditemukan setelah menyimpan sertifikat.')
  }
  return updated
}

export async function findCertificateFile(
  certificateId: string,
): Promise<{ fileReference: string; certificateNumber: string } | null> {
  const rows = await sql<
    Array<{ file_reference: string | null; certificate_number: string }>
  >`
    SELECT file_reference, certificate_number
    FROM calibration_certificates
    WHERE certificate_id = ${certificateId}
    LIMIT 1
  `
  const row = rows[0]
  if (!row?.file_reference) return null
  return {
    fileReference: row.file_reference,
    certificateNumber: row.certificate_number,
  }
}
