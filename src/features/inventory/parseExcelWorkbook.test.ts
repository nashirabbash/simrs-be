import { describe, expect, it } from 'bun:test'
import ExcelJS from 'exceljs'
import { parseExcelWorkbook } from './parseExcelWorkbook'

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0ioAAAAASUVORK5CYII='

describe('parseExcelWorkbook', () => {
  it('parses RS Menur style sheet with B/RR/RB subheaders, location matching, and embedded photo', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Alkes')

    sheet.addRow([
      'NO',
      'NAMA BARANG',
      'MERK/MODEL',
      'NOMOR SERI ALKES',
      'KONDISI',
      'KONDISI',
      'KONDISI',
      'NOMOR INVENTARIS',
      'TEMPAT',
      'KET',
    ])
    sheet.addRow(['', '', '', '', 'B', 'RR', 'RB', '', '', ''])

    sheet.addRow([
      1,
      'Infusion Pump',
      'Terumo / TE-171',
      'SN-TRM-99',
      'v',
      '',
      '',
      '1.3.2.07.99',
      'ICU',
      'Unit normal',
    ])

    sheet.addRow([
      2,
      'Autoclave',
      'Hirayama HVE-50',
      '',
      'v',
      'v',
      '',
      '1.3.2.07.100',
      'Ruang Tidak Dikenal',
      'Dua tanda kondisi harus ditolak',
    ])

    sheet.addRow([
      3,
      'Stetoskop',
      'Littmann / Classic III',
      '',
      '',
      'v',
      '',
      '1.3.2.07.101',
      'Ruang Baru Belum Terdaftar',
      'Lokasi tidak cocok tetap tersimpan kosong',
    ])

    const imageId = workbook.addImage({
      base64: TINY_PNG_BASE64,
      extension: 'png',
    })
    sheet.addImage(imageId, {
      tl: { col: 1, row: 2 },
      ext: { width: 32, height: 32 },
    })

    const rawBuffer = await workbook.xlsx.writeBuffer()
    const parsed = await parseExcelWorkbook(new Uint8Array(rawBuffer))

    expect(parsed.rows).toHaveLength(3)

    const first = parsed.rows[0]
    expect(first?.assetName).toBe('Infusion Pump')
    expect(first?.brand).toBe('Terumo')
    expect(first?.model).toBe('TE-171')
    expect(first?.condition).toBe('B')
    expect(first?.location).toBe('ICU')
    expect(first?.hasEmbeddedPhoto).toBe(true)
    expect(first?.errors).toEqual([])

    const second = parsed.rows[1]
    expect(second?.condition).toBeNull()
    expect(second?.errors[0]).toContain('lebih dari satu tanda kondisi')

    const third = parsed.rows[2]
    expect(third?.condition).toBe('RR')
    expect(third?.location).toBeNull()
    expect(third?.errors).toEqual([])
    expect(third?.warnings.some((w) => w.includes('tidak cocok tunggal'))).toBe(
      true,
    )
  })

  it('does not skip row 2 on single-column KONDISI sheets', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Flat')
    sheet.addRow(['NO', 'NAMA BARANG', 'MERK', 'MODEL', 'KONDISI', 'TEMPAT'])
    sheet.addRow([1, 'Pulse Oximeter', 'Masimo', 'Rad-G', 'RR', 'IGD'])
    sheet.addRow([2, 'Patient Monitor', 'Mindray', 'T8', 'B', 'ICU'])

    const rawBuffer = await workbook.xlsx.writeBuffer()
    const parsed = await parseExcelWorkbook(new Uint8Array(rawBuffer))
    expect(parsed.rows).toHaveLength(2)
    expect(parsed.rows[0]?.assetName).toBe('Pulse Oximeter')
    expect(parsed.rows[0]?.condition).toBe('RR')
    expect(parsed.rows[1]?.condition).toBe('B')
  })
})
