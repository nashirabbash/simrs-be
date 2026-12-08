export const HOSPITAL_LOCATIONS = [
  'IGD',
  'ICU',
  'Poli Jiwa 1',
  'Poli Jiwa 2',
  'Poli Gigi',
  'Ruang Rawat Inap Gelatik',
  'Ruang Rawat Inap Kenari',
  'Ruang Elektrokonvulsi (ECT)',
  'Laboratorium Klinik',
  'Gudang IPSRS',
] as const

export const STORAGE_ROOT = process.env.SIMRS_STORAGE_DIR ?? '/app/storage'

export const MAX_PHOTO_SIZE_BYTES = 20 * 1024 * 1024

export const MAX_DOCUMENT_SIZE_BYTES = 50 * 1024 * 1024
