import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync, existsSync } from "node:fs"

const root = execFileSync("go", ["env", "GOROOT"], { encoding: "utf8" }).trim()
const source = readFileSync(`${root}/src/math/rand/rng.go`, "utf8")
const table = source.split("rngCooked [rngLen]int64 = [...]int64{")[1]?.split("}")[0]
const words = table?.match(/-?\d+/g)

if (words?.length !== 607) throw new Error("Expected Go's 607-word math/rand seed table")

const values = words.map(word => BigInt.asUintN(64, BigInt(word)))
const code = `namespace scrap\n\npriv const COOKED: [u64; 607] = [\n    ${values.join(",\n    ")}\n]\n`

if (!existsSync("cooked.blood") || readFileSync("cooked.blood", "utf8") !== code) {
  writeFileSync("cooked.blood", code)
}
