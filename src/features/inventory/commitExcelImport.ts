import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  hasImportedFileDigest,
  insertImportBatch,
} from '../../db/import-repository'
import {
  allocateNextAssetIds,
  findAllAssets,
} from '../../db/inventory-repository'
import type { NewAssetInsert } from '../../db/inventory-repository'
import { log } from '../../logger'
import { STORAGE_ROOT } from './inventory.constants'
import type { ExcelColumnMapping, ExcelCommitResponse } from './inventory.types'
import { parseExcelWorkbook } from './parseExcelWorkbook'

export async function commitExcelImport(
  file: File,
  overrideMapping?: Partial<ExcelColumnMapping>,
  confirmReimport = false,
): Promise<ExcelCommitResponse> {
  if (!file || file.size <= 0) {
    throw new Error('File XLSX wajib dipilih.')
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const { fileDigest, rows } = await parseExcelWorkbook(bytes, overrideMapping)

  const alreadyImported = await hasImportedFileDigest(fileDigest)
  if (alreadyImported && !confirmReimport) {
    throw new Error(
      'REIMPORT_CONFIRM_REQUIRED: File yang sama pernah diimpor sebelumnya. Konfirmasi ulang untuk melanjutkan.',
    )
  }

  const existingAssets = (await findAllAssets()).filter(
    (item) => item.archivedAt === null,
  )
  const existingInvNumbers = new Set(
    existingAssets
      .map((item) => item.inventoryNumber.trim())
      .filter((val) => val.length > 0),
  )

  const validParsed = rows.filter(
    (row) => row.errors.length === 0 && row.condition !== null,
  )
  const rejectedRows = rows
    .filter((row) => row.errors.length > 0 || row.condition === null)
    .map((row) => ({
      rowNumber: row.rowNumber,
      assetName: row.assetName || `(Baris ${row.rowNumber})`,
      reasons:
        row.errors.length > 0 ? row.errors : ['Kondisi alat tidak valid.'],
    }))

  const allocatedIds = await allocateNextAssetIds(validParsed.length)
  const importId = `IMP-${Date.now()}`
  const photoDir = join(STORAGE_ROOT, 'photos')
  await mkdir(photoDir, { recursive: true })

  const warnings: string[] = []
  const seenInBatch = new Set<string>()
  const batchInserts: NewAssetInsert[] = []

  for (let i = 0; i < validParsed.length; i += 1) {
    const row = validParsed[i]
    const assetId = allocatedIds[i]
    if (!row || !assetId || !row.condition) continue

    let photoUrl: string | null = null
    if (row.photoBuffer && row.photoExtension) {
      try {
        const photoName = `${assetId.toLowerCase()}-import-${Date.now()}-${i}.${row.photoExtension}`
        await writeFile(join(photoDir, photoName), row.photoBuffer)
        photoUrl = `/api/photos/${photoName}`
      } catch {
        warnings.push(
          `Baris ${row.rowNumber} (${row.assetName}): foto tertanam gagal disimpan; profil dibuat tanpa foto.`,
        )
      }
    }

    for (const w of row.warnings) {
      warnings.push(`Baris ${row.rowNumber} (${row.assetName}): ${w}`)
    }

    const inv = row.inventoryNumber.trim()
    if (inv) {
      if (existingInvNumbers.has(inv) || seenInBatch.has(inv)) {
        warnings.push(
          `Baris ${row.rowNumber} (${row.assetName}): nomor inventaris "${inv}" terdeteksi duplikat.`,
        )
      }
      seenInBatch.add(inv)
    }

    batchInserts.push({
      assetId,
      assetName: row.assetName,
      brand: row.brand,
      model: row.model,
      serialNumber: row.serialNumber,
      condition: row.condition,
      inventoryNumber: row.inventoryNumber,
      photoUrl,
      location: row.location,
      notes: row.notes,
      importId,
    })
  }

  await insertImportBatch(
    {
      importId,
      fileName: file.name,
      fileDigest,
      savedCount: batchInserts.length,
      rejectedCount: rejectedRows.length,
    },
    batchInserts,
  )

  const allAfter = await findAllAssets()
  const savedSet = new Set(batchInserts.map((b) => b.assetId))
  const savedAssets = allAfter.filter((a) => savedSet.has(a.assetId))

  log({
    level: 'info',
    event: 'inventory.excel.imported',
    outcome: 'success',
    jobId: importId,
  })

  return {
    importId,
    fileName: file.name,
    savedCount: batchInserts.length,
    rejectedCount: rejectedRows.length,
    savedAssets,
    rejectedRows,
    warnings,
  }
}
