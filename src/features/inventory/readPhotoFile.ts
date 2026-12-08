import { readFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { STORAGE_ROOT } from './inventory.constants'

function resolveImageMime(fileName: string): string {
  const ext = extname(fileName).toLowerCase()
  if (ext === '.png') return 'image/png'
  if (ext === '.webp') return 'image/webp'
  if (ext === '.gif') return 'image/gif'
  return 'image/jpeg'
}

export async function readPhotoFile(
  rawName: string,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const cleanName = basename(rawName)
  if (!cleanName || cleanName !== rawName || cleanName.startsWith('.')) {
    return null
  }
  try {
    const filePath = join(STORAGE_ROOT, 'photos', cleanName)
    const data = await readFile(filePath)
    return {
      bytes: new Uint8Array(data),
      contentType: resolveImageMime(cleanName),
    }
  } catch {
    return null
  }
}
