import type ExcelJS from 'exceljs'
import type { ExcelColumnMapping, ExcelHeaderOption } from './inventory.types'

function cellText(cellValue: ExcelJS.CellValue): string {
  if (cellValue === null || cellValue === undefined) return ''
  if (typeof cellValue === 'string') return cellValue.trim()
  if (typeof cellValue === 'number' || typeof cellValue === 'boolean') {
    return String(cellValue).trim()
  }
  if (cellValue instanceof Date) {
    return cellValue.toISOString().slice(0, 10)
  }
  if (typeof cellValue === 'object') {
    if ('text' in cellValue && typeof cellValue.text === 'string') {
      return cellValue.text.trim()
    }
    if ('richText' in cellValue && Array.isArray(cellValue.richText)) {
      return cellValue.richText
        .map((part) => part.text)
        .join('')
        .trim()
    }
    if ('result' in cellValue && cellValue.result !== undefined) {
      return String(cellValue.result).trim()
    }
  }
  return ''
}

function normalizeHeader(label: string): string {
  return label
    .toUpperCase()
    .replace(/[^A-Z0-9/]+/g, ' ')
    .trim()
}

export function resolveExcelSheetLayout(
  sheet: ExcelJS.Worksheet,
  override?: Partial<ExcelColumnMapping>,
): {
  headers: ExcelHeaderOption[]
  mapping: ExcelColumnMapping
  dataStartRow: number
  readCell: (row: ExcelJS.Row, colIndex: number | null) => string
} {
  let headerRowIndex = 1
  let bestScore = -1
  const maxScanRow = Math.min(10, sheet.rowCount || 1)

  for (let r = 1; r <= maxScanRow; r += 1) {
    const row = sheet.getRow(r)
    let score = 0
    for (let c = 1; c <= Math.min(25, sheet.columnCount || 15); c += 1) {
      const text = normalizeHeader(cellText(row.getCell(c).value))
      if (
        text.includes('NAMA BARANG') ||
        text.includes('NAMA ALAT') ||
        text.includes('NOMOR SERI') ||
        text.includes('INVENTARIS') ||
        text === 'KONDISI' ||
        text === 'TEMPAT'
      ) {
        score += 2
      }
    }
    if (score > bestScore) {
      bestScore = score
      headerRowIndex = r
    }
  }

  const headerRow = sheet.getRow(headerRowIndex)
  const subHeaderRow = sheet.getRow(headerRowIndex + 1)
  const colCount = Math.max(
    sheet.columnCount || 0,
    headerRow.cellCount || 0,
    subHeaderRow.cellCount || 0,
  )

  const subConditionCodes = new Set<string>()
  for (let c = 1; c <= colCount; c += 1) {
    const sub = normalizeHeader(cellText(subHeaderRow.getCell(c).value))
    if (sub === 'B' || sub === 'RR' || sub === 'RB') {
      subConditionCodes.add(sub)
    }
  }
  const hasConditionSubRow = subConditionCodes.size >= 2

  const headers: ExcelHeaderOption[] = []
  for (let c = 1; c <= colCount; c += 1) {
    const top = cellText(headerRow.getCell(c).value)
    const sub = hasConditionSubRow
      ? cellText(subHeaderRow.getCell(c).value)
      : ''
    let label = top
    if (sub && sub.toUpperCase() !== top.toUpperCase()) {
      label = top ? `${top} (${sub})` : sub
    }
    if (label) {
      headers.push({ index: c, label })
    }
  }

  const suggested: ExcelColumnMapping = {
    assetNameCol: null,
    brandModelCol: null,
    brandCol: null,
    modelCol: null,
    serialNumberCol: null,
    conditionSingleCol: null,
    conditionBCol: null,
    conditionRRCol: null,
    conditionRBCol: null,
    inventoryNumberCol: null,
    locationCol: null,
    notesCol: null,
  }

  for (const h of headers) {
    const norm = normalizeHeader(h.label)
    const subNorm = hasConditionSubRow
      ? normalizeHeader(cellText(subHeaderRow.getCell(h.index).value))
      : ''

    if (
      !suggested.assetNameCol &&
      (norm.includes('NAMA BARANG') ||
        norm.includes('NAMA ALAT') ||
        norm === 'ALAT' ||
        norm === 'NAMA')
    ) {
      suggested.assetNameCol = h.index
    } else if (
      !suggested.brandModelCol &&
      (norm.includes('MERK/MODEL') ||
        norm.includes('MERK MODEL') ||
        norm.includes('MEREK/MODEL'))
    ) {
      suggested.brandModelCol = h.index
    } else if (
      !suggested.brandCol &&
      (norm === 'MERK' || norm === 'MEREK' || norm === 'BRAND')
    ) {
      suggested.brandCol = h.index
    } else if (
      !suggested.modelCol &&
      (norm === 'MODEL' || norm === 'TIPE' || norm === 'TYPE')
    ) {
      suggested.modelCol = h.index
    } else if (
      !suggested.serialNumberCol &&
      (norm.includes('SERI') || norm === 'SN' || norm.includes('SERIAL'))
    ) {
      suggested.serialNumberCol = h.index
    } else if (subNorm === 'B' || norm === 'KONDISI B' || norm === 'B') {
      suggested.conditionBCol = h.index
    } else if (subNorm === 'RR' || norm === 'KONDISI RR' || norm === 'RR') {
      suggested.conditionRRCol = h.index
    } else if (subNorm === 'RB' || norm === 'KONDISI RB' || norm === 'RB') {
      suggested.conditionRBCol = h.index
    } else if (!suggested.conditionSingleCol && norm.includes('KONDISI')) {
      suggested.conditionSingleCol = h.index
    } else if (
      !suggested.inventoryNumberCol &&
      (norm.includes('INVENTARIS') || norm.includes('KODE BARANG'))
    ) {
      suggested.inventoryNumberCol = h.index
    } else if (
      !suggested.locationCol &&
      (norm.includes('TEMPAT') ||
        norm.includes('RUANG') ||
        norm.includes('LOKASI') ||
        norm.includes('UNIT'))
    ) {
      suggested.locationCol = h.index
    } else if (
      !suggested.notesCol &&
      (norm === 'KET' ||
        norm.includes('KETERANGAN') ||
        norm.includes('CATATAN'))
    ) {
      suggested.notesCol = h.index
    }
  }

  if (
    suggested.conditionBCol ||
    suggested.conditionRRCol ||
    suggested.conditionRBCol
  ) {
    suggested.conditionSingleCol = null
  }

  const mapping: ExcelColumnMapping = {
    ...suggested,
    ...override,
  }

  return {
    headers,
    mapping,
    dataStartRow: hasConditionSubRow ? headerRowIndex + 2 : headerRowIndex + 1,
    readCell(row: ExcelJS.Row, colIndex: number | null): string {
      if (!colIndex || colIndex <= 0) return ''
      return cellText(row.getCell(colIndex).value)
    },
  }
}
