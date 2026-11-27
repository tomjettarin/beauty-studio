import { unzipSync, zipSync } from "fflate"

export function zipFiles(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const input: Record<string, Uint8Array> = {}
  for (const file of files) input[file.name] = file.data
  return zipSync(input)
}

export function unzipFiles(bytes: Uint8Array): Record<string, Uint8Array> {
  return unzipSync(bytes)
}
