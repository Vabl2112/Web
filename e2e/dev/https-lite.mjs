// A local stand-in for the nginx of the servers, for the specs in WebKit: one https address for the site and for /media/. Safari sends the
// session cookie (`Secure`) over https only, while Chromium and Firefox make an exception for http://localhost. How to run: docs/e2e.md.
// Usage: node e2e/dev/https-lite.mjs --key <key.pem> --cert <cert.pem> [--port 3443]
import { readFileSync } from "node:fs"
import { request as httpRequest } from "node:http"
import { createServer } from "node:https"
import { parseArgs } from "node:util"

const { values } = parseArgs({ options: { key: { type: "string" }, cert: { type: "string" }, port: { type: "string", default: "3443" } } })
if (!values.key || !values.cert) throw new Error("Usage: node e2e/dev/https-lite.mjs --key <key.pem> --cert <cert.pem> [--port 3443]")

function forward(incoming, outgoing) {
  const port = incoming.url.startsWith("/media/") ? 8090 : 3000
  const headers = { ...incoming.headers, "x-forwarded-proto": "https", "x-forwarded-host": incoming.headers.host }
  const forwarded = httpRequest({ host: "127.0.0.1", port, method: incoming.method, path: incoming.url, headers }, (answer) => {
    outgoing.writeHead(answer.statusCode, answer.rawHeaders)
    answer.pipe(outgoing)
  })
  forwarded.on("error", () => {
    if (outgoing.headersSent) outgoing.destroy()
    else outgoing.writeHead(502).end()
  })
  outgoing.on("close", () => forwarded.destroy())
  incoming.pipe(forwarded)
}

const options = { key: readFileSync(values.key), cert: readFileSync(values.cert) }
// Both addresses of localhost: WebKit tries ::1 first and waits 200 ms for it before every connection.
for (const address of ["127.0.0.1", "::1"]) {
  createServer(options, forward).listen(Number(values.port), address, () => console.log(`https://localhost:${values.port}/ on ${address}`))
}
