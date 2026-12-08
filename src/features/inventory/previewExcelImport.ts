import { hasImportedFileDigest } from '../../db/import-repository'
import { findAllAssets } from '../../db/inventory-repository'
import type {
  ExcelColumnMapping,
  ExcelPreviewResponse,
} from './inventory.types'
import { parseExcelWorkbook } from './parseExcelWorkbook'

export async function previewExcelImport(
  file: File,
  overrideMapping?: Partial<ExcelColumnMapping>,
): Promise<ExcelPreviewResponse> {
  if (!file || file.size <= 0) {
    throw new Error('File XLSX wajib dipilih.')
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const { fileDigest, headers, mapping, rows } = await parseExcelWorkbook(
    bytes,
    overrideMapping,
  )
  const alreadyImported = await hasImportedFileDigest(fileDigest)
  const existingAssets = (await findAllAssets()).filter(
    (item) => item.archivedAt === null,
  )

  const existingInvNumbers = new Set(
    existingAssets
      .map((item) => item.inventoryNumber.trim())
      .filter((val) => val.length > 0),
  )
  const fileInvCounts = new Map<string, number>()
  for (const row of rows) {
    const inv = row.inventoryNumber.trim()
    if (inv) {
      fileInvCounts.set(inv, (fileInvCounts.get(inv) ?? 0) + 1)
    }
  }

  const duplicateSet = new Set<string>()
  const previewRows = rows.map((row) => {
    const inv = row.inventoryNumber.trim()
    const rowWarnings = [...row.warnings]
    if (inv) {
      const inFileDup = (fileInvCounts.get(inv) ?? 0) > 1
      const inDbDup = existingInvNumbers.has(inv)
      if (inFileDup || inDbDup) {
        duplicateSet.add(inv)
        rowWarnings.push(
          inDbDup
            ? `No. inventaris "${inv}" sudah ada di database (tetap diimpor sebagai unit terpisah).`
            : `No. inventaris "${inv}" berulang di dalam file Excel.`,
        )
      }
    }
    return {
      rowNumber: row.rowNumber,
      assetName: row.assetName,
      brand: row.brand,
      model: row.model,
      serialNumber: row.serialNumber,
      condition: row.condition,
      inventoryNumber: row.inventoryNumber,
      location: row.location,
      rawLocation: row.rawLocation,
      notes: row.notes,
      hasEmbeddedPhoto: row.hasEmbeddedPhoto,
      valid: row.errors.length === 0 && row.condition !== null,
      errors: row.errors,
      warnings: rowWarnings,
    }
  })

  const validRows = previewRows.filter((r) => r.valid).length
  const rejectedRows = previewRows.length - validRows
  const warningCount = previewRows.reduce(
    (acc, r) => acc + r.warnings.length,
    0,
  )

  return {
    fileName: file.name,
    fileDigest,
    alreadyImported,
    headers,
    mapping,
    rows: previewRows,
    summary: {
      totalRows: previewRows.length,
      validRows,
      rejectedRows,
      warningCount,
      duplicateInventoryNumbers: [...duplicateSet],
    },
  }
}
