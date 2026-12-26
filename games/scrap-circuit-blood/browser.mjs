import { createServer } from "node:http"
import { readFileSync } from "node:fs"

const assets = new URL("../../public/games/scrap-circuit/", import.meta.url)
const types = { html: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", wasm: "application/wasm" }

async function replay() {
  const report = document.querySelector("pre")
  const times = { go: [], blood: [] }

  async function load(engine) {
    const iframe = document.createElement("iframe")
    iframe.width = 480
    iframe.height = 400
    iframe.src = `index.html${engine === "go" ? "?engine=go" : ""}`
    const ready = new Promise(resolve => { iframe.onload = resolve })
    document.body.append(iframe)
    await ready
    const w = iframe.contentWindow
    const play = w.document.querySelector("#play")
    w.Math.random = () => 42 / 0x7fffffff
    w.requestAnimationFrame = callback => { w.tick = callback }

    const start = performance.now()
    play.click()
    await new Promise((resolve, reject) => {
      const observer = new MutationObserver(() => {
        if (play.disabled) return
        observer.disconnect()

        if (!w.tick) reject(new Error(`${engine} failed to start`))
        else resolve()
      })

      observer.observe(play, { attributes: true })
    })
    times[engine].push(performance.now() - start)

    if (Boolean(w.Go) !== (engine === "go")) throw new Error("Wrong engine")

    return { w, iframe, play, canvas: w.document.querySelector("canvas"), now: w.performance.now() + 8 }
  }

  for (let i = 0; i < 5; i++) {
    const go = await load("go")
    const blood = await load("blood")

    if (i < 4) {
      go.iframe.remove()
      blood.iframe.remove()
      continue
    }

    for (let frame = 0; frame < 420; frame++) {
      for (const game of [go, blood]) {
        const { w } = game

        if (frame % 30 === 0) {
          const punch = frame % 60 === 30
          w.dispatchEvent(new KeyboardEvent("keyup", { code: punch ? "KeyA" : "KeyJ" }))
          w.dispatchEvent(new KeyboardEvent("keydown", { code: punch ? "KeyJ" : "KeyA" }))
        }

        game.now += 1000 / 60
        w.tick(game.now)
      }

      if (go.canvas.toDataURL() !== blood.canvas.toDataURL() ||
          go.w.document.body.innerText !== blood.w.document.body.innerText) {
        throw new Error(`Rendering mismatch at ${frame}`)
      }

      for (const game of [go, blood]) {
        if (!game.w.document.querySelector(".round").hidden) {
          game.play.click()
          game.now = game.w.performance.now() + 8
        }
      }
    }
  }

  report.textContent = `420 canvas and text comparisons passed. Click to render ms: ${JSON.stringify(times)}`
  await fetch("/result", { method: "POST", body: report.textContent })
}

createServer((request, response) => {
  const path = new URL(request.url, "http://localhost").pathname
  response.setHeader("Cache-Control", "no-store")

  if (path === "/result") {
    request.on("data", chunk => console.log(chunk.toString()))

    return response.end()
  }

  if (path === "/") {
    response.setHeader("Content-Type", "text/html")

    return response.end(`<title>Scrap Circuit comparison</title><pre>Running</pre><script>(${replay})().catch(error => {
      document.querySelector("pre").textContent = error
      fetch("/result", {method:"POST",body:String(error)})
    })</script>`)
  }

  const type = types[path.split(".").pop()]

  if (!type || !/^\/[\w.-]+$/.test(path)) return response.writeHead(404).end()

  try {
    const data = readFileSync(new URL(path.slice(1), assets))
    response.setHeader("Content-Type", type)
    response.end(data)
  } catch {
    response.writeHead(404).end()
  }
}).listen(4176, "127.0.0.1")
