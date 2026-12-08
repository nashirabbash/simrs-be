import { sql } from './client'

export type DbAssetCondition = 'B' | 'RR' | 'RB'

export interface DbCertificateRecord {
  certificateId: string
  certificateNumber: string
  calibrationDate: string
  nextCalibrationDate: string | null
  issuer: string
  statedResult: string
  fileUrl: string | null
  matchingStatus: 'confirmed' | 'pending' | 'needs_review'
}

export interface DbAssetRecord {
  assetId: string
  assetName: string
  brand: string
  model: string
  serialNumber: string
  condition: DbAssetCondition
  inventoryNumber: string
  photoUrl: string | null
  location: string | null
  notes: string
  archivedAt: string | null
  certificates: DbCertificateRecord[]
}

interface RawAssetRow {
  asset_id: string
  asset_name: string
  brand: string
  model: string
  serial_number: string
  condition: DbAssetCondition
  inventory_number: string
  photo_reference: string | null
  location: string | null
  notes: string
  archived_at: Date | string | null
}

interface RawCertRow {
  certificate_id: string
  asset_id: string | null
  certificate_number: string
  calibration_date: string
  next_calibration_date: string | null
  issuer: string
  stated_result: string
  file_reference: string | null
  matching_status: 'confirmed' | 'pending' | 'needs_review'
}

function formatCertificate(row: RawCertRow): DbCertificateRecord {
  return {
    certificateId: row.certificate_id,
    certificateNumber: row.certificate_number,
    calibrationDate: row.calibration_date,
    nextCalibrationDate: row.next_calibration_date,
    issuer: row.issuer,
    statedResult: row.stated_result,
    fileUrl: row.file_reference
      ? `/api/certificates/${row.certificate_id}/file`
      : null,
    matchingStatus: row.matching_status,
  }
}

function formatAsset(
  row: RawAssetRow,
  certs: DbCertificateRecord[],
): DbAssetRecord {
  const archivedIso =
    row.archived_at instanceof Date
      ? row.archived_at.toISOString()
      : (row.archived_at ?? null)
  return {
    assetId: row.asset_id,
    assetName: row.asset_name,
    brand: row.brand,
    model: row.model,
    serialNumber: row.serial_number,
    condition: row.condition,
    inventoryNumber: row.inventory_number,
    photoUrl: row.photo_reference,
    location: row.location,
    notes: row.notes,
    archivedAt: archivedIso,
    certificates: certs,
  }
}

export async function findAllAssets(): Promise<DbAssetRecord[]> {
  const assetRows = await sql<RawAssetRow[]>`
    SELECT
      asset_id, asset_name, brand, model, serial_number,
      condition, inventory_number, photo_reference, location, notes, archived_at
    FROM assets
    ORDER BY created_at DESC, asset_id ASC
  `
  const certRows = await sql<RawCertRow[]>`
    SELECT
      certificate_id, asset_id, certificate_number, calibration_date,
      next_calibration_date, issuer, stated_result, file_reference, matching_status
    FROM calibration_certificates
    WHERE asset_id IS NOT NULL
    ORDER BY calibration_date DESC, created_at DESC
  `
  const certsByAsset = new Map<string, DbCertificateRecord[]>()
  for (const row of certRows) {
    if (!row.asset_id) continue
    const list = certsByAsset.get(row.asset_id) ?? []
    list.push(formatCertificate(row))
    certsByAsset.set(row.asset_id, list)
  }
  return assetRows.map((row) =>
    formatAsset(row, certsByAsset.get(row.asset_id) ?? []),
  )
}

export async function findAssetById(
  assetId: string,
): Promise<DbAssetRecord | null> {
  const rows = await sql<RawAssetRow[]>`
    SELECT
      asset_id, asset_name, brand, model, serial_number,
      condition, inventory_number, photo_reference, location, notes, archived_at
    FROM assets
    WHERE UPPER(asset_id) = UPPER(${assetId})
    LIMIT 1
  `
  const row = rows[0]
  if (!row) return null
  const certRows = await sql<RawCertRow[]>`
    SELECT
      certificate_id, asset_id, certificate_number, calibration_date,
      next_calibration_date, issuer, stated_result, file_reference, matching_status
    FROM calibration_certificates
    WHERE asset_id = ${row.asset_id}
    ORDER BY calibration_date DESC, created_at DESC
  `
  return formatAsset(row, certRows.map(formatCertificate))
}

export async function allocateNextAssetIds(count: number): Promise<string[]> {
  if (count <= 0) return []
  const ids: string[] = []
  while (ids.length < count) {
    const seqRows = await sql<Array<{ seq: number }>>`
      SELECT nextval('asset_seq')::int AS seq
    `
    const seq = seqRows[0]?.seq ?? 1
    const candidate = `AST-${String(seq).padStart(4, '0')}`
    const existing = await sql<Array<{ asset_id: string }>>`
      SELECT asset_id FROM assets WHERE asset_id = ${candidate} LIMIT 1
    `
    if (existing.length === 0) {
      ids.push(candidate)
    }
  }
  return ids
}

export interface NewAssetInsert {
  assetId: string
  assetName: string
  brand: string
  model: string
  serialNumber: string
  condition: DbAssetCondition
  inventoryNumber: string
  photoUrl: string | null
  location: string | null
  notes: string
  importId?: string | null
}

export async function insertAssetRecord(
  input: NewAssetInsert,
): Promise<DbAssetRecord> {
  await sql`
    INSERT INTO assets (
      asset_id, asset_name, brand, model, serial_number,
      condition, inventory_number, photo_reference, location, notes, import_id
    ) VALUES (
      ${input.assetId}, ${input.assetName}, ${input.brand}, ${input.model},
      ${input.serialNumber}, ${input.condition}, ${input.inventoryNumber},
      ${input.photoUrl}, ${input.location}, ${input.notes}, ${input.importId ?? null}
    )
  `
  const created = await findAssetById(input.assetId)
  if (!created) {
    throw new Error('Gagal membaca aset yang baru disimpan.')
  }
  return created
}

export interface AssetPatchFields {
  assetName?: string
  brand?: string
  model?: string
  serialNumber?: string
  condition?: DbAssetCondition
  inventoryNumber?: string
  photoUrl?: string | null
  location?: string | null
  notes?: string
  archived?: boolean
}

export async function updateAssetRecord(
  assetId: string,
  patch: AssetPatchFields,
): Promise<DbAssetRecord | null> {
  const current = await findAssetById(assetId)
  if (!current) return null

  const nextName = patch.assetName ?? current.assetName
  const nextBrand = patch.brand ?? current.brand
  const nextModel = patch.model ?? current.model
  const nextSerial = patch.serialNumber ?? current.serialNumber
  const nextCondition = patch.condition ?? current.condition
  const nextInventory = patch.inventoryNumber ?? current.inventoryNumber
  const nextPhoto =
    patch.photoUrl === undefined ? current.photoUrl : patch.photoUrl
  const nextLocation =
    patch.location === undefined ? current.location : patch.location
  const nextNotes = patch.notes ?? current.notes
  let nextArchivedAt = current.archivedAt
  if (patch.archived === true) {
    nextArchivedAt = current.archivedAt ?? new Date().toISOString()
  }
  if (patch.archived === false) {
    nextArchivedAt = null
  }

  await sql`
    UPDATE assets
    SET
      asset_name = ${nextName},
      brand = ${nextBrand},
      model = ${nextModel},
      serial_number = ${nextSerial},
      condition = ${nextCondition},
      inventory_number = ${nextInventory},
      photo_reference = ${nextPhoto},
      location = ${nextLocation},
      notes = ${nextNotes},
      archived_at = ${nextArchivedAt},
      updated_at = NOW()
    WHERE asset_id = ${current.assetId}
  `
  return findAssetById(current.assetId)
}
