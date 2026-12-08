import ExcelJS from 'exceljs'
import { findAllAssets } from '../../db/inventory-repository'

export async function exportAssetsExcel(): Promise<Uint8Array> {
  const assets = (await findAllAssets()).filter(
    (item) => item.archivedAt === null,
  )
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Inventaris Alkes')

  sheet.columns = [
    { header: 'NO', key: 'no', width: 6 },
    { header: 'ID ASET', key: 'assetId', width: 14 },
    { header: 'NAMA BARANG', key: 'assetName', width: 28 },
    { header: 'MERK', key: 'brand', width: 18 },
    { header: 'MODEL', key: 'model', width: 20 },
    { header: 'NOMOR SERI ALKES', key: 'serialNumber', width: 20 },
    { header: 'KONDISI', key: 'condition', width: 12 },
    { header: 'NOMOR INVENTARIS', key: 'inventoryNumber', width: 20 },
    { header: 'TEMPAT', key: 'location', width: 26 },
    { header: 'KET', key: 'notes', width: 34 },
  ]

  sheet.getRow(1).font = { bold: true }

  assets.forEach((asset, idx) => {
    sheet.addRow({
      no: idx + 1,
      assetId: asset.assetId,
      assetName: asset.assetName,
      brand: asset.brand,
      model: asset.model,
      serialNumber: asset.serialNumber,
      condition: asset.condition,
      inventoryNumber: asset.inventoryNumber,
      location: asset.location ?? '',
      notes: asset.notes,
    })
  })

  const arrayBuffer = await workbook.xlsx.writeBuffer()
  return new Uint8Array(arrayBuffer)
}
