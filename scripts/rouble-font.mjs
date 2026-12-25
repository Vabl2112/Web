import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"

/**
 * node scripts/rouble-font.mjs
 *
 * Writes `app/fonts/rouble-<weight>.ttf`: Geist with the only glyph ₽. Google serves that sign in the file of the extended Latin, 17 KB
 * that every page with a price would load for one character (ADR 0062). Run it after a build, which has the files of Geist, and only when
 * Geist changes. Geist is under the SIL Open Font License 1.1, which allows it; the notice goes into the files.
 */
const ROUBLE = 0x20bd
const WEIGHTS = [400, 500, 600, 700]
const MEDIA = ".next/static/media"
const NOTICE = {
  0: "Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font.git)",
  1: "Rouble",
  2: "Regular",
  4: "Rouble",
  6: "Rouble-Regular",
  13: "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
  14: "https://openfontlicense.org",
}

const require = createRequire(import.meta.url)
const { default: fontkit } = require("next/dist/compiled/@next/font/dist/fontkit")

const u8 = (...values) => Buffer.from(values.map((value) => value & 0xff))
const u16 = (...values) => Buffer.concat(values.map((value) => u8(value >> 8, value)))
const u32 = (...values) => Buffer.concat(values.map((value) => u8(value >>> 24, value >>> 16, value >>> 8, value)))
const padded = (table) => Buffer.concat([table, Buffer.alloc((4 - (table.length % 4)) % 4)])

/**
 * The outline of ₽ at a weight. Fontkit makes no variation of a WOFF2 file, so the points of the sign are moved here the way it moves
 * those of a plain TrueType one: with the four phantom points at the end, which carry the metrics.
 */
function outlineOf(geist, weight) {
  const plain = fontkit(geist)
  const sign = plain.glyphForCodePoint(ROUBLE)
  const points = sign._decode().points.map((point) => point.copy())
  const varied = fontkit(geist)
  varied.variationCoords = [weight]
  const phantom = [0, sign.advanceWidth, 0, 0].map((x) => Object.assign(points[0].copy(), { x, y: 0 }))
  const all = [...points, ...phantom]
  varied._variationProcessor.transformPoints(sign.id, all)
  const contours = [[]]
  for (const point of points) {
    contours.at(-1).push({ x: Math.round(point.x), y: Math.round(point.y), on: point.onCurve })
    if (point.endContour) contours.push([])
  }
  return { font: plain, contours: contours.filter((contour) => contour.length > 0), advance: Math.round(phantom[1].x - phantom[0].x) }
}

function glyphOf(contours) {
  const points = contours.flat()
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  let end = -1
  const ends = contours.map((contour) => (end += contour.length))
  const deltas = (values) => u16(...values.map((value, at) => value - (values[at - 1] ?? 0)))
  const data = Buffer.concat([u16(contours.length, ...box, ...ends, 0), u8(...points.map((point) => (point.on ? 1 : 0))), deltas(xs), deltas(ys)])
  return { box, data: padded(data), points: points.length }
}

function build(geist, weight) {
  const { font, contours, advance } = outlineOf(geist, weight)
  const { box, data, points } = glyphOf(contours)
  const { unitsPerEm, ascent, descent, lineGap } = font
  const names = Object.entries(NOTICE).map(([id, text]) => ({ id: Number(id), text: Buffer.from(text, "utf16le").swap16() }))
  let at = 0
  const records = names.map(({ id, text }) => {
    const record = u16(3, 1, 0x409, id, text.length, at)
    at += text.length
    return record
  })
  const tables = {
    "OS/2": Buffer.concat([
      u16(4, advance, weight, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0),
      Buffer.alloc(10),
      u32(0, 2, 0, 0),
      Buffer.from("NONE"),
      u16(0x40, ROUBLE, ROUBLE, ascent, descent, lineGap, ascent, -descent),
      u32(1, 0),
      u16(font.xHeight, font.capHeight, 0, 0x20, 1),
    ]),
    cmap: Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, 32, 0, 4, 4, 1, 0, ROUBLE, 0xffff, 0, ROUBLE, 0xffff, 1 - ROUBLE, 1, 0, 0)]),
    glyf: data,
    head: Buffer.concat([u32(0x10000, 0x10000, 0, 0x5f0f3cf5), u16(3, unitsPerEm), Buffer.alloc(16), u16(...box, weight >= 700 ? 1 : 0, 6, 2, 1, 0)]),
    hhea: Buffer.concat([u32(0x10000), u16(ascent, descent, lineGap, advance, 0, 0, box[2], 1, 0, 0, 0, 0, 0, 0, 0, 2)]),
    hmtx: u16(advance, 0, advance, box[0]),
    loca: u32(0, 0, data.length),
    maxp: Buffer.concat([u32(0x10000), u16(2, points, contours.length, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)]),
    name: Buffer.concat([u16(0, names.length, 6 + 12 * names.length), ...records, ...names.map(({ text }) => text)]),
    post: Buffer.concat([u32(0x30000, 0), u16(-100, 50), u32(0, 0, 0, 0, 0)]),
  }
  const tags = Object.keys(tables).sort()
  const power = 2 ** Math.floor(Math.log2(tags.length))
  let offset = 12 + 16 * tags.length
  const sumOf = (table) => {
    let sum = 0
    for (let word = 0; word < table.length; word += 4) sum = (sum + table.readUInt32BE(word)) >>> 0
    return sum
  }
  const directory = tags.map((tag) => {
    const entry = Buffer.concat([Buffer.from(tag), u32(sumOf(padded(tables[tag])), offset, tables[tag].length)])
    offset += padded(tables[tag]).length
    return entry
  })
  const file = Buffer.concat([
    u32(0x10000),
    u16(tags.length, power * 16, Math.log2(power), tags.length * 16 - power * 16),
    ...directory,
    ...tags.map((tag) => padded(tables[tag])),
  ])
  const head = 12 + 16 * tags.length + tags.slice(0, tags.indexOf("head")).reduce((sum, tag) => sum + padded(tables[tag]).length, 0)
  file.writeUInt32BE((0xb1b0afba - sumOf(file)) >>> 0, head + 8)
  return file
}

const geist = readdirSync(MEDIA)
  .filter((name) => name.endsWith(".woff2"))
  .map((name) => readFileSync(join(MEDIA, name)))
  .find((file) => fontkit(file).familyName === "Geist" && fontkit(file).hasGlyphForCodePoint(ROUBLE))
if (!geist) throw new Error(`no Geist with ₽ in ${MEDIA}: build the site first`)
for (const weight of WEIGHTS) {
  const font = build(geist, weight)
  writeFileSync(`app/fonts/rouble-${weight}.ttf`, font)
  console.log(`rouble-${weight}.ttf: ${font.length} bytes`)
}
