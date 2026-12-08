import { Elysia } from 'elysia'
import { ZodError } from 'zod'
import { log } from '../../logger'
import { commitExcelImport } from './commitExcelImport'
import { createAsset } from './createAsset'
import { exportAssetsExcel } from './exportAssetsExcel'
import { getAsset } from './getAsset'
import type { ExcelColumnMapping } from './inventory.types'
import { listAssets } from './listAssets'
import { patchAsset } from './patchAsset'
import { previewExcelImport } from './previewExcelImport'
import { readCertificateFile } from './readCertificateFile'
import { readPhotoFile } from './readPhotoFile'
import { saveAssetCertificate } from './saveAssetCertificate'
import { saveAssetPhoto } from './saveAssetPhoto'

function parseOptionalMapping(
  raw: unknown,
): Partial<ExcelColumnMapping> | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined
  try {
    return JSON.parse(raw) as Partial<ExcelColumnMapping>
  } catch {
    throw new Error('Format pemetaan kolom Excel tidak valid.')
  }
}

function formatErrorMessage(err: unknown): string {
  if (err instanceof ZodError) {
    return err.issues.map((issue) => issue.message).join(' ')
  }
  if (err instanceof Error) {
    return err.message
  }
  return 'Terjadi kesalahan pada server.'
}

export function createInventoryRoutes() {
  return new Elysia()
    .onError(({ error, set }) => {
      const message = formatErrorMessage(error)
      log({
        level: 'warn',
        event: 'api.request.failed',
        outcome: 'failure',
      })
      if (message.startsWith('REIMPORT_CONFIRM_REQUIRED:')) {
        set.status = 409
        return {
          error: message.replace('REIMPORT_CONFIRM_REQUIRED:', '').trim(),
          code: 'REIMPORT_CONFIRM_REQUIRED',
        }
      }
      set.status = 400
      return { error: message }
    })
    .get('/health', () => ({ status: 'ok' }))
    .get('/assets', async () => {
      const assets = await listAssets()
      return { assets }
    })
    .get('/assets/export.xlsx', async ({ set }) => {
      const bytes = await exportAssetsExcel()
      set.headers['content-type'] =
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      set.headers['content-disposition'] =
        'attachment; filename="inventaris-alkes-rs-menur.xlsx"'
      return new Response(bytes)
    })
    .get('/assets/:assetId', async ({ params, set }) => {
      const asset = await getAsset(params.assetId)
      if (!asset) {
        set.status = 404
        return { error: 'Profil alat tidak ditemukan.' }
      }
      return { asset }
    })
    .post('/assets', async ({ body, set }) => {
      const asset = await createAsset(body)
      set.status = 201
      return { asset }
    })
    .patch('/assets/:assetId', async ({ params, body, set }) => {
      const asset = await patchAsset(params.assetId, body)
      if (!asset) {
        set.status = 404
        return { error: 'Profil alat tidak ditemukan.' }
      }
      return { asset }
    })
    .post('/assets/:assetId/photo', async ({ params, body, set }) => {
      const payload = body as Record<string, unknown> | null
      const file = payload?.file
      if (!(file instanceof File)) {
        set.status = 400
        return { error: 'File foto wajib disertakan.' }
      }
      const asset = await saveAssetPhoto(params.assetId, file)
      if (!asset) {
        set.status = 404
        return { error: 'Profil alat tidak ditemukan.' }
      }
      return { asset }
    })
    .get('/photos/:fileName', async ({ params, set }) => {
      const photo = await readPhotoFile(params.fileName)
      if (!photo) {
        set.status = 404
        return { error: 'Foto tidak ditemukan.' }
      }
      set.headers['content-type'] = photo.contentType
      set.headers['cache-control'] = 'public, max-age=31536000, immutable'
      return new Response(photo.bytes)
    })
    .post('/assets/:assetId/certificates', async ({ params, body, set }) => {
      const payload = (body ?? {}) as Record<string, unknown>
      const rawFile = payload.file
      const file = rawFile instanceof File ? rawFile : null
      const asset = await saveAssetCertificate(params.assetId, {
        certificateNumber: String(payload.certificateNumber ?? ''),
        calibrationDate: String(payload.calibrationDate ?? ''),
        nextCalibrationDate: String(payload.nextCalibrationDate ?? ''),
        issuer: String(payload.issuer ?? ''),
        statedResult: String(payload.statedResult ?? ''),
        file,
      })
      if (!asset) {
        set.status = 404
        return { error: 'Profil alat tidak ditemukan.' }
      }
      set.status = 201
      return { asset }
    })
    .get('/certificates/:certificateId/file', async ({ params, set }) => {
      const doc = await readCertificateFile(params.certificateId)
      if (!doc) {
        set.status = 404
        return { error: 'Dokumen PDF sertifikat tidak ditemukan.' }
      }
      set.headers['content-type'] = 'application/pdf'
      set.headers['content-disposition'] = `inline; filename="${doc.fileName}"`
      return new Response(doc.bytes)
    })
    .post('/imports/preview', async ({ body, set }) => {
      const payload = (body ?? {}) as Record<string, unknown>
      const file = payload.file
      if (!(file instanceof File)) {
        set.status = 400
        return { error: 'File XLSX wajib diunggah.' }
      }
      const mapping = parseOptionalMapping(payload.mapping)
      return previewExcelImport(file, mapping)
    })
    .post('/imports/commit', async ({ body, set }) => {
      const payload = (body ?? {}) as Record<string, unknown>
      const file = payload.file
      if (!(file instanceof File)) {
        set.status = 400
        return { error: 'File XLSX wajib diunggah.' }
      }
      const mapping = parseOptionalMapping(payload.mapping)
      const confirmReimport =
        payload.confirmReimport === 'true' ||
        payload.confirmReimport === '1' ||
        payload.confirmReimport === true
      return commitExcelImport(file, mapping, confirmReimport)
    })
}
