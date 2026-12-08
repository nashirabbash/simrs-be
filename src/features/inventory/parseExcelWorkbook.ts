import { createHash } from 'node:crypto'
import ExcelJS from 'exceljs'
import { resolveExcelSheetLayout } from './excelMapping.helper'
import { HOSPITAL_LOCATIONS } from './inventory.constants'
import type {
  AssetCondition,
  ExcelColumnMapping,
  ExcelHeaderOption,
  ParsedExcelRow,
} from './inventory.types'

function splitBrandAndModel(raw: string): {
  brand: string
  model: string
  ambiguous: boolean
} {
  const trimmed = raw.trim()
  if (!trimmed) return { brand: '', model: '', ambiguous: false }
  if (trimmed.includes('/')) {
    const [first, ...rest] = trimmed.split('/')
    return {
      brand: (first ?? '').trim(),
      model: rest.join('/').trim(),
      ambiguous: false,
    }
  }
  const parts = trimmed.split(/\s+/)
  if (parts.length === 1) {
    return { brand: parts[0] ?? '', model: '', ambiguous: false }
  }
  return {
    brand: parts[0] ?? '',
    model: parts.slice(1).join(' '),
    ambiguous: true,
  }
}

function matchHospitalLocation(raw: string): {
  matched: string | null
  warning: string | null
} {
  const trimmed = raw.trim()
  if (!trimmed) {
    return {
      matched: null,
      warning: 'Lokasi kosong pada Excel; disimpan tanpa lokasi.',
    }
  }
  const lower = trimmed.toLowerCase()
  const exact = HOSPITAL_LOCATIONS.find((loc) => loc.toLowerCase() === lower)
  if (exact) return { matched: exact, warning: null }

  const partial = HOSPITAL_LOCATIONS.filter(
    (loc) =>
      loc.toLowerCase().includes(lower) || lower.includes(loc.toLowerCase()),
  )
  if (partial.length === 1) {
    return { matched: partial[0] ?? null, warning: null }
  }
  return {
    matched: null,
    warning: `Lokasi "${trimmed}" tidak cocok tunggal dengan daftar ruangan; disimpan kosong.`,
  }
}

function parseSingleCondition(raw: string): {
  condition: AssetCondition | null
  error: string | null
} {
  const clean = raw.trim().toUpperCase()
  if (!clean) {
    return { condition: null, error: 'Tanda kondisi alat kosong.' }
  }
  if (clean.includes(',') || clean.includes('/')) {
    return {
      condition: null,
      error: 'Terdapat lebih dari satu tanda kondisi pada satu baris.',
    }
  }
  if (clean === 'B' || clean === 'BAIK') {
    return { condition: 'B', error: null }
  }
  if (clean === 'RR' || clean === 'RUSAK RINGAN') {
    return { condition: 'RR', error: null }
  }
  if (clean === 'RB' || clean === 'RUSAK BERAT') {
    return { condition: 'RB', error: null }
  }
  return {
    condition: null,
    error: `Nilai kondisi "${raw}" tidak valid (gunakan B, RR, atau RB).`,
  }
}

function isMarked(raw: string): boolean {
  const clean = raw.trim().toLowerCase()
  return (
    clean.length > 0 &&
    clean !== '0' &&
    clean !== '-' &&
    clean !== 'false' &&
    clean !== 'tidak'
  )
}

export async function parseExcelWorkbook(
  fileBytes: Uint8Array,
  overrideMapping?: Partial<ExcelColumnMapping>,
): Promise<{
  fileDigest: string
  headers: ExcelHeaderOption[]
  mapping: ExcelColumnMapping
  rows: ParsedExcelRow[]
}> {
  const fileDigest = createHash('sha256').update(fileBytes).digest('hex')
  const workbook = new ExcelJS.Workbook()
  try {
    const safeBytes = new Uint8Array(fileBytes.byteLength)
    safeBytes.set(fileBytes)
    await workbook.xlsx.load(safeBytes.buffer)
  } catch {
    throw new Error('File XLSX tidak dapat dibaca atau rusak.')
  }

  const sheet = workbook.worksheets[0]
  if (!sheet) {
    throw new Error('File XLSX tidak memiliki lembar kerja (worksheet).')
  }

  const { headers, mapping, dataStartRow, readCell } = resolveExcelSheetLayout(
    sheet,
    overrideMapping,
  )

  const rowImages = new Map<
    number,
    { buffer: Uint8Array | null; extension: string | null; unreadable: boolean }
  >()
  for (const img of sheet.getImages()) {
    const rowNum = Math.floor(img.range.tl.nativeRow) + 1
    if (rowImages.has(rowNum)) continue
    try {
      const media = workbook.getImage(Number(img.imageId))
      if (media?.buffer) {
        const rawBuf = media.buffer
        const bytes =
          rawBuf instanceof Uint8Array
            ? rawBuf
            : new Uint8Array(rawBuf as ArrayBuffer)
        const ext = (media.extension || 'png').toLowerCase()
        rowImages.set(rowNum, {
          buffer: bytes,
          extension: ext === 'jpeg' ? 'jpg' : ext,
          unreadable: false,
        })
      } else {
        rowImages.set(rowNum, {
          buffer: null,
          extension: null,
          unreadable: true,
        })
      }
    } catch {
      rowImages.set(rowNum, {
        buffer: null,
        extension: null,
        unreadable: true,
      })
    }
  }

  const rows: ParsedExcelRow[] = []
  const useMultiCondition = Boolean(
    mapping.conditionBCol || mapping.conditionRRCol || mapping.conditionRBCol,
  )

  for (let r = dataStartRow; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r)
    const assetName = readCell(row, mapping.assetNameCol)
    const rawBrandModel = readCell(row, mapping.brandModelCol)
    const directBrand = readCell(row, mapping.brandCol)
    const directModel = readCell(row, mapping.modelCol)
    const serialNumber = readCell(row, mapping.serialNumberCol)
    const inventoryNumber = readCell(row, mapping.inventoryNumberCol)
    const rawLocation = readCell(row, mapping.locationCol)
    const notes = readCell(row, mapping.notesCol)
    const condSingle = readCell(row, mapping.conditionSingleCol)
    const condB = readCell(row, mapping.conditionBCol)
    const condRR = readCell(row, mapping.conditionRRCol)
    const condRB = readCell(row, mapping.conditionRBCol)

    const allEmpty =
      !assetName &&
      !rawBrandModel &&
      !directBrand &&
      !directModel &&
      !serialNumber &&
      !inventoryNumber &&
      !rawLocation &&
      !notes &&
      !condSingle &&
      !condB &&
      !condRR &&
      !condRB
    if (allEmpty) continue

    const errors: string[] = []
    const warnings: string[] = []

    if (!assetName) {
      errors.push('Nama barang wajib diisi.')
    }

    let brand = directBrand
    let model = directModel
    if (!brand && !model && rawBrandModel) {
      const split = splitBrandAndModel(rawBrandModel)
      brand = split.brand
      model = split.model
      if (split.ambiguous) {
        warnings.push(
          `Pemisahan Merk/Model "${rawBrandModel}" tanpa tanda "/"; mohon periksa.`,
        )
      }
    }

    let condition: AssetCondition | null = null
    if (useMultiCondition) {
      const marks: AssetCondition[] = []
      if (isMarked(condB)) marks.push('B')
      if (isMarked(condRR)) marks.push('RR')
      if (isMarked(condRB)) marks.push('RB')
      if (marks.length === 0) {
        errors.push('Baris tidak memiliki tanda kondisi (B, RR, atau RB).')
      } else if (marks.length > 1) {
        errors.push(
          `Baris memiliki lebih dari satu tanda kondisi (${marks.join(', ')}).`,
        )
      } else {
        condition = marks[0] ?? null
      }
    } else {
      const parsedCond = parseSingleCondition(condSingle)
      condition = parsedCond.condition
      if (parsedCond.error) errors.push(parsedCond.error)
    }

    const locMatch = matchHospitalLocation(rawLocation)
    if (locMatch.warning) {
      warnings.push(locMatch.warning)
    }

    const embedded = rowImages.get(r)
    if (embedded?.unreadable) {
      warnings.push(
        'Gambar tertanam pada baris ini gagal dibaca; disimpan tanpa foto.',
      )
    }

    rows.push({
      rowNumber: r,
      assetName,
      brand,
      model,
      serialNumber,
      condition,
      inventoryNumber,
      location: locMatch.matched,
      rawLocation,
      notes,
      hasEmbeddedPhoto: Boolean(embedded?.buffer),
      photoBuffer: embedded?.buffer ?? null,
      photoExtension: embedded?.extension ?? null,
      errors,
      warnings,
    })
  }

  return { fileDigest, headers, mapping, rows }
}
