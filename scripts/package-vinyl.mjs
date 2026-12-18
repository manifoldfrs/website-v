import { readFile, writeFile, unlink, stat, glob } from "node:fs/promises"
import { dirname, join } from "node:path"

const maxBytes = 25 * 1024 * 1024

for await (const path of glob("out/vinyl/assets/**/record.json")) {
  const manifest = JSON.parse(await readFile(path, "utf8"))
  if (Array.isArray(manifest.walls)) continue

  const audio = join(dirname(path), manifest.walls)
  if ((await stat(audio)).size <= maxBytes) continue

  const buffer = await readFile(audio)
  const parts = []
  for (let start = 0; start < buffer.length; start += maxBytes) {
    const name = `${manifest.walls}.part${parts.length}`
    await writeFile(join(dirname(path), name), buffer.subarray(start, start + maxBytes))
    parts.push(name)
  }
  await writeFile(path, JSON.stringify({ ...manifest, walls: parts }))
  await unlink(audio)
}
