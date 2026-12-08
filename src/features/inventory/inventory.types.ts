export type AssetCondition = 'B' | 'RR' | 'RB'

export interface CalibrationCertificateDto {
  certificateId: string
  certificateNumber: string
  calibrationDate: string
  nextCalibrationDate: string | null
  issuer: string
  statedResult: string
  fileUrl?: string | null
  matchingStatus: 'confirmed' | 'pending' | 'needs_review'
}

export interface MedicalAssetDto {
  assetId: string
  assetName: string
  brand: string
  model: string
  serialNumber: string
  condition: AssetCondition
  inventoryNumber: string
  photoUrl: string | null
  location: string | null
  notes: string
  archivedAt: string | null
  certificates: CalibrationCertificateDto[]
}

export interface ExcelColumnMapping {
  assetNameCol: number | null
  brandModelCol: number | null
  brandCol: number | null
  modelCol: number | null
  serialNumberCol: number | null
  conditionSingleCol: number | null
  conditionBCol: number | null
  conditionRRCol: number | null
  conditionRBCol: number | null
  inventoryNumberCol: number | null
  locationCol: number | null
  notesCol: number | null
}

export interface ExcelHeaderOption {
  index: number
  label: string
}

export interface ParsedExcelRow {
  rowNumber: number
  assetName: string
  brand: string
  model: string
  serialNumber: string
  condition: AssetCondition | null
  inventoryNumber: string
  location: string | null
  rawLocation: string
  notes: string
  hasEmbeddedPhoto: boolean
  photoBuffer: Uint8Array | null
  photoExtension: string | null
  errors: string[]
  warnings: string[]
}

export interface ExcelPreviewRowDto {
  rowNumber: number
  assetName: string
  brand: string
  model: string
  serialNumber: string
  condition: AssetCondition | null
  inventoryNumber: string
  location: string | null
  rawLocation: string
  notes: string
  hasEmbeddedPhoto: boolean
  valid: boolean
  errors: string[]
  warnings: string[]
}

export interface ExcelPreviewResponse {
  fileName: string
  fileDigest: string
  alreadyImported: boolean
  headers: ExcelHeaderOption[]
  mapping: ExcelColumnMapping
  rows: ExcelPreviewRowDto[]
  summary: {
    totalRows: number
    validRows: number
    rejectedRows: number
    warningCount: number
    duplicateInventoryNumbers: string[]
  }
}

export interface ExcelCommitResponse {
  importId: string
  fileName: string
  savedCount: number
  rejectedCount: number
  savedAssets: MedicalAssetDto[]
  rejectedRows: Array<{
    rowNumber: number
    assetName: string
    reasons: string[]
  }>
  warnings: string[]
}
