import postgres from 'postgres'
import { log } from '../logger'
import { INITIAL_SEED_ASSETS } from './seed-data'

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://simrs:simrs@127.0.0.1:5432/simrs'

export const sql = postgres(connectionString, {
  max: 10,
  idle_timeout: 20,
})

export async function ensureSchema() {
  const startedAt = Date.now()
  await sql`
    CREATE SEQUENCE IF NOT EXISTS asset_seq START 11
  `
  await sql`
    CREATE SEQUENCE IF NOT EXISTS cert_seq START 100
  `
  await sql`
    CREATE TABLE IF NOT EXISTS inventory_imports (
      import_id TEXT PRIMARY KEY,
      file_name TEXT NOT NULL,
      file_digest TEXT NOT NULL,
      saved_count INTEGER NOT NULL,
      rejected_count INTEGER NOT NULL,
      imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS assets (
      asset_id TEXT PRIMARY KEY,
      asset_name TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      serial_number TEXT NOT NULL DEFAULT '',
      condition TEXT NOT NULL CHECK (condition IN ('B', 'RR', 'RB')),
      inventory_number TEXT NOT NULL DEFAULT '',
      photo_reference TEXT,
      location TEXT,
      notes TEXT NOT NULL DEFAULT '',
      import_id TEXT REFERENCES inventory_imports(import_id) ON DELETE SET NULL,
      archived_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS calibration_certificates (
      certificate_id TEXT PRIMARY KEY,
      asset_id TEXT REFERENCES assets(asset_id) ON DELETE SET NULL,
      certificate_number TEXT NOT NULL DEFAULT '',
      calibration_date TEXT NOT NULL DEFAULT '',
      next_calibration_date TEXT,
      issuer TEXT NOT NULL DEFAULT '',
      stated_result TEXT NOT NULL DEFAULT '',
      file_reference TEXT,
      matching_status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `

  const rows = await sql<Array<{ total: number }>>`
    SELECT COUNT(*)::int AS total FROM assets
  `
  const total = rows[0]?.total ?? 0

  if (total === 0) {
    await sql.begin(async (tx) => {
      for (const item of INITIAL_SEED_ASSETS) {
        await tx.unsafe(
          `INSERT INTO assets (
            asset_id, asset_name, brand, model, serial_number,
            condition, inventory_number, photo_reference, location, notes, archived_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (asset_id) DO NOTHING`,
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
            item.archivedAt,
          ],
        )
        for (const cert of item.certificates) {
          await tx.unsafe(
            `INSERT INTO calibration_certificates (
              certificate_id, asset_id, certificate_number, calibration_date,
              next_calibration_date, issuer, stated_result, matching_status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (certificate_id) DO NOTHING`,
            [
              cert.certificateId,
              item.assetId,
              cert.certificateNumber,
              cert.calibrationDate,
              cert.nextCalibrationDate,
              cert.issuer,
              cert.statedResult,
              cert.matchingStatus,
            ],
          )
        }
      }
    })
  }

  log({
    level: 'success',
    event: 'db.schema.ready',
    outcome: 'success',
    durationMs: Date.now() - startedAt,
  })
}
