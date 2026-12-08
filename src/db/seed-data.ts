export interface SeedCertificate {
  certificateId: string
  certificateNumber: string
  calibrationDate: string
  nextCalibrationDate: string | null
  issuer: string
  statedResult: string
  matchingStatus: 'confirmed' | 'pending' | 'needs_review'
}

export interface SeedAsset {
  assetId: string
  assetName: string
  brand: string
  model: string
  serialNumber: string
  condition: 'B' | 'RR' | 'RB'
  inventoryNumber: string
  photoUrl: string | null
  location: string | null
  notes: string
  archivedAt: string | null
  certificates: SeedCertificate[]
}

export const INITIAL_SEED_ASSETS: SeedAsset[] = [
  {
    assetId: 'AST-0001',
    assetName: 'Patient Monitor',
    brand: 'Mindray',
    model: 'BeneView T8',
    serialNumber: 'SN-MR-882410',
    condition: 'B',
    inventoryNumber: '1.3.2.07.01.001',
    photoUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23eef4f8'/%3E%3Crect x='12' y='16' width='40' height='28' rx='4' fill='%231e293b'/%3E%3Cpath d='M17 31h7l3-8 4 13 3-6h13' fill='none' stroke='%2322c55e' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3Crect x='25' y='47' width='14' height='3.5' rx='1.75' fill='%2394a3b8'/%3E%3C/svg%3E",
    location: 'ICU',
    notes: 'Sensor SpO2 dan NIBP aktif normal',
    archivedAt: null,
    certificates: [
      {
        certificateId: 'CERT-2026-001',
        certificateNumber: 'CAL/BPFK-SBY/2026/0142',
        calibrationDate: '2026-03-14',
        nextCalibrationDate: '2027-03-14',
        issuer: 'BPFK Surabaya',
        statedResult: 'Laik Pakai',
        matchingStatus: 'confirmed',
      },
    ],
  },
  {
    assetId: 'AST-0002',
    assetName: 'Patient Monitor',
    brand: 'Mindray',
    model: 'BeneView T8',
    serialNumber: 'SN-MR-882411',
    condition: 'RR',
    inventoryNumber: '1.3.2.07.01.002',
    photoUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23eef4f8'/%3E%3Crect x='12' y='16' width='40' height='28' rx='4' fill='%231e293b'/%3E%3Cpath d='M17 31h7l3-8 4 13 3-6h13' fill='none' stroke='%2322c55e' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3Crect x='25' y='47' width='14' height='3.5' rx='1.75' fill='%2394a3b8'/%3E%3C/svg%3E",
    location: 'IGD',
    notes: 'Baterai cadangan mulai melemah, kabel AC normal',
    archivedAt: null,
    certificates: [
      {
        certificateId: 'CERT-2026-002',
        certificateNumber: 'CAL/BPFK-SBY/2026/0143',
        calibrationDate: '2026-03-14',
        nextCalibrationDate: '2027-03-14',
        issuer: 'BPFK Surabaya',
        statedResult: 'Laik Pakai',
        matchingStatus: 'confirmed',
      },
    ],
  },
  {
    assetId: 'AST-0003',
    assetName: 'Defibrillator',
    brand: 'ZOLL',
    model: 'X Series',
    serialNumber: 'AR21C049812',
    condition: 'B',
    inventoryNumber: '1.3.2.07.01.005',
    photoUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23fef2f2'/%3E%3Crect x='12' y='18' width='40' height='30' rx='6' fill='%23dc2626'/%3E%3Crect x='18' y='24' width='20' height='14' rx='2.5' fill='%23111827'/%3E%3Cpath d='M29 27l-3 5h3l-1 4 4-6h-3z' fill='%23facc15'/%3E%3Ccircle cx='45' cy='31' r='3.5' fill='%23fde047'/%3E%3C/svg%3E",
    location: 'IGD',
    notes: 'Paddle dewasa dan pediatrik lengkap',
    archivedAt: null,
    certificates: [
      {
        certificateId: 'CERT-2026-003',
        certificateNumber: 'CAL/BPFK-SBY/2026/0208',
        calibrationDate: '2026-04-02',
        nextCalibrationDate: '2027-04-02',
        issuer: 'BPFK Surabaya',
        statedResult: 'Laik Pakai',
        matchingStatus: 'confirmed',
      },
    ],
  },
  {
    assetId: 'AST-0004',
    assetName: 'Electrocardiograph (ECG)',
    brand: 'Fukuda Denshi',
    model: 'CardiMax FX-8222',
    serialNumber: 'FD-8222-0934',
    condition: 'B',
    inventoryNumber: '1.3.2.07.01.009',
    photoUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23f3f4f6'/%3E%3Crect x='10' y='20' width='44' height='26' rx='5' fill='%23e2e8f0' stroke='%2364748b' stroke-width='2'/%3E%3Crect x='15' y='25' width='20' height='12' rx='2' fill='%230f172a'/%3E%3Cpath d='M18 31h4l2-4 2 7 2-3h4' fill='none' stroke='%2338bdf8' stroke-width='1.8' stroke-linecap='round'/%3E%3Ccircle cx='44' cy='29' r='3' fill='%23ea580c'/%3E%3Ccircle cx='44' cy='38' r='2.5' fill='%2394a3b8'/%3E%3C/svg%3E",
    location: 'Ruang Elektrokonvulsi (ECT)',
    notes: 'Kertas termal dan 10 lead elektroda tersedia',
    archivedAt: null,
    certificates: [
      {
        certificateId: 'CERT-2026-004',
        certificateNumber: 'CAL/BPFK-SBY/2026/0251',
        calibrationDate: '2026-05-19',
        nextCalibrationDate: '2027-05-19',
        issuer: 'BPFK Surabaya',
        statedResult: 'Laik Pakai',
        matchingStatus: 'confirmed',
      },
    ],
  },
  {
    assetId: 'AST-0005',
    assetName: 'Electroconvulsive Therapy (ECT)',
    brand: 'Thymatron',
    model: 'System IV',
    serialNumber: 'THY-4410-ID',
    condition: 'B',
    inventoryNumber: '1.3.2.07.01.012',
    photoUrl: null,
    location: 'Ruang Elektrokonvulsi (ECT)',
    notes: 'Unit utama tindakan ECT dengan modul EEG',
    archivedAt: null,
    certificates: [
      {
        certificateId: 'CERT-2026-005',
        certificateNumber: 'CAL/BPFK-SBY/2026/0310',
        calibrationDate: '2026-06-11',
        nextCalibrationDate: '2027-06-11',
        issuer: 'BPFK Surabaya',
        statedResult: 'Laik Pakai',
        matchingStatus: 'confirmed',
      },
    ],
  },
  {
    assetId: 'AST-0006',
    assetName: 'Suction Pump',
    brand: 'Yuwell',
    model: '7A-23D',
    serialNumber: '',
    condition: 'RB',
    inventoryNumber: '1.3.2.07.01.018',
    photoUrl: null,
    location: 'Gudang IPSRS',
    notes: 'Motor vakum tidak menyala, nameplate pudar (no. seri kosong)',
    archivedAt: null,
    certificates: [],
  },
  {
    assetId: 'AST-0007',
    assetName: 'Tensimeter Digital',
    brand: 'Omron',
    model: 'HBP-1320',
    serialNumber: 'OMR-2024-7719',
    condition: 'B',
    inventoryNumber: '1.3.2.07.01.021',
    photoUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23f0fdf4'/%3E%3Crect x='18' y='14' width='28' height='36' rx='6' fill='%23ffffff' stroke='%2316a34a' stroke-width='2'/%3E%3Crect x='23' y='20' width='18' height='13' rx='2' fill='%23dcfce7'/%3E%3Ccircle cx='32' cy='41' r='4' fill='%2316a34a'/%3E%3C/svg%3E",
    location: 'Poli Jiwa 1',
    notes: 'Manset ukuran M dan L terpasang',
    archivedAt: null,
    certificates: [
      {
        certificateId: 'CERT-2026-006',
        certificateNumber: 'CAL/BPFK-SBY/2026/0415',
        calibrationDate: '2026-07-08',
        nextCalibrationDate: '2027-07-08',
        issuer: 'BPFK Surabaya',
        statedResult: 'Laik Pakai',
        matchingStatus: 'confirmed',
      },
    ],
  },
  {
    assetId: 'AST-0008',
    assetName: 'Tensimeter Digital',
    brand: 'Omron',
    model: 'HBP-1320',
    serialNumber: 'OMR-2024-7720',
    condition: 'RR',
    inventoryNumber: '1.3.2.07.01.021',
    photoUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23f0fdf4'/%3E%3Crect x='18' y='14' width='28' height='36' rx='6' fill='%23ffffff' stroke='%2316a34a' stroke-width='2'/%3E%3Crect x='23' y='20' width='18' height='13' rx='2' fill='%23dcfce7'/%3E%3Ccircle cx='32' cy='41' r='4' fill='%2316a34a'/%3E%3C/svg%3E",
    location: 'Ruang Rawat Inap Gelatik',
    notes: 'No. inventaris sama pada lembar lama; selang manset retak halus',
    archivedAt: null,
    certificates: [],
  },
  {
    assetId: 'AST-0009',
    assetName: 'Syringe Pump',
    brand: 'Terumo',
    model: 'TE-SS700',
    serialNumber: 'TRM-700-3182',
    condition: 'B',
    inventoryNumber: '1.3.2.07.01.027',
    photoUrl: null,
    location: 'ICU',
    notes: 'Clamp tiang infus utuh',
    archivedAt: null,
    certificates: [
      {
        certificateId: 'CERT-2026-007',
        certificateNumber: 'CAL/BPFK-SBY/2026/0511',
        calibrationDate: '2026-08-22',
        nextCalibrationDate: '2027-08-22',
        issuer: 'BPFK Surabaya',
        statedResult: 'Laik Pakai',
        matchingStatus: 'confirmed',
      },
    ],
  },
  {
    assetId: 'AST-0010',
    assetName: 'Nebulizer Compressor',
    brand: 'Philips',
    model: 'InnoSpire Essence',
    serialNumber: 'PHL-IE-5502',
    condition: 'RB',
    inventoryNumber: '1.3.2.07.01.033',
    photoUrl: null,
    location: null,
    notes: 'Tekanan udara sangat rendah; lokasi perlu dikonfirmasi petugas',
    archivedAt: null,
    certificates: [],
  },
]
