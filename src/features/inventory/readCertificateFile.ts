import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { findCertificateFile } from '../../db/import-repository'
import { STORAGE_ROOT } from './inventory.constants'

export async function readCertificateFile(
  certificateId: string,
): Promise<{ bytes: Uint8Array; fileName: string } | null> {
  const found = await findCertificateFile(certificateId.trim())
  if (!found) return null
  const cleanName = basename(found.fileReference)
  if (!cleanName || cleanName.startsWith('.')) return null
  try {
    const data = await readFile(join(STORAGE_ROOT, 'certificates', cleanName))
    return {
      bytes: new Uint8Array(data),
      fileName: cleanName,
    }
  } catch {
    return null
  }
}
