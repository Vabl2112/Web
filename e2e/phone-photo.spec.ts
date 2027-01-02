import { type Page } from "@playwright/test"
import { MAX_CHOSEN_BYTES, MAX_IMAGE_BYTES } from "@/lib/media"
import { solidPng } from "./support/image"
import { expect, test } from "./support/test"
import { newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// A photo of a phone (ADR 0088): large, lying on its side with a note of how to turn it, with the place where it was taken.

const PLACE = "55.751244 37.618423"

/** The note of a phone that held the camera upright (EXIF, orientation 6), and words of its own that must not leave the computer. */
function exif(secret: string): Buffer {
  const entry = Buffer.from([0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00])
  const tiff = Buffer.concat([Buffer.from("MM\0*\0\0\0\b\0\x01", "latin1"), entry, Buffer.from([0, 0, 0, 0]), Buffer.from(secret)])
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff])
  const head = Buffer.from([0xff, 0xe1, 0, 0])
  head.writeUInt16BE(body.length + 2, 2)
  return Buffer.concat([head, body])
}

/** A noisy JPEG of `width` x `height` whose left half is red and right half is blue, drawn by the browser itself. */
async function photo(page: Page, width: number, height: number, quality: number): Promise<Buffer> {
  const bytes = await page.evaluate(
    async ([w, h, q]) => {
      const noise = document.createElement("canvas")
      noise.width = noise.height = 512
      const pen = noise.getContext("2d")!
      const data = pen.createImageData(512, 512)
      for (let at = 0; at < data.data.length; at += 4) data.data.set([Math.random() * 255, Math.random() * 255, Math.random() * 255, 40], at)
      pen.putImageData(data, 0, 0)
      const canvas = document.createElement("canvas")
      canvas.width = w!
      canvas.height = h!
      const context = canvas.getContext("2d")!
      context.fillStyle = "rgb(220 20 20)"
      context.fillRect(0, 0, w! / 2, h!)
      context.fillStyle = "rgb(20 20 220)"
      context.fillRect(w! / 2, 0, w! / 2, h!)
      context.fillStyle = context.createPattern(noise, "repeat")!
      context.fillRect(0, 0, w!, h!)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", q))
      const reader = new FileReader()
      return new Promise<string>((resolve) => {
        reader.onload = () => resolve(String(reader.result).split(",")[1]!)
        reader.readAsDataURL(blob!)
      })
    },
    [width, height, quality],
  )
  const plain = Buffer.from(bytes, "base64")
  return Buffer.concat([plain.subarray(0, 2), exif(PLACE), plain.subarray(2)])
}

interface Sent {
  status: number
  bytes: number
  /** Whether the file still says where it was taken. */
  tellsPlace: boolean
  image: { width: number; height: number; variants: { width: number; url: string }[] }
}

type WithUploads = Window & { uploads: Blob[] }

/** Keeps the files that the page sends, from its next load on: WebKit tells neither the size of a request nor what is in it. */
async function keepUploads(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const uploads: Blob[] = []
    Object.assign(window, { uploads })
    const set = FormData.prototype.set as (...args: unknown[]) => void
    FormData.prototype.set = function (this: FormData, ...args: unknown[]) {
      if (args[1] instanceof Blob) uploads.push(args[1])
      set.apply(this, args)
    }
  })
}

/** Waits for the next upload: what was sent and what the server made of it. */
async function nextUpload(page: Page): Promise<Sent> {
  const response = await page.waitForResponse((candidate) => candidate.url().endsWith("/api/v1/media"))
  const body = (await response.json()) as { image: Sent["image"] }
  const sent = await page.evaluate(async (place) => {
    const file = (window as unknown as WithUploads).uploads.at(-1)!
    return { bytes: file.size, tellsPlace: (await file.text()).includes(place) }
  }, PLACE)
  return { status: response.status(), ...sent, image: body.image }
}

test("a large photo of a phone is made smaller before it is sent, and stands upright", async ({ page }) => {
  const creator = await prepareCreator("phone")
  await creator.api.dispose()
  await keepUploads(page)
  await signIn(page, creator.person, "/cabinet/portfolio")
  const large = await photo(page, 4000, 3000, 1)
  // More than the server takes at all: before, a photo like this could not be added.
  expect(large.length).toBeGreaterThan(MAX_IMAGE_BYTES)
  expect(large.length).toBeLessThan(MAX_CHOSEN_BYTES)

  await page.locator('input[type="file"]').first().setInputFiles({ name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: large })
  const upload = nextUpload(page)
  await page.getByRole("button", { name: "Добавить", exact: true }).click()
  const sent = await upload
  expect(sent.status).toBe(201)
  expect(sent.bytes).toBeLessThan(large.length / 5)
  expect(sent.tellsPlace).toBe(false)
  expect(sent.image.height).toBeGreaterThan(sent.image.width)

  // Turned by the note, the red half is on top.
  const kept = await (await page.request.get(sent.image.variants.at(-1)!.url)).body()
  const [top, bottom] = await page.evaluate(async (bytes) => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), (sign) => sign.charCodeAt(0))]))
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 20
    const context = canvas.getContext("2d")!
    context.drawImage(picture, 0, 0, 20, 20)
    return [5, 15].map((y) => Array.from(context.getImageData(10, y, 1, 1).data))
  }, kept.toString("base64"))
  expect(top![0]).toBeGreaterThan(top![2]!)
  expect(bottom![2]).toBeGreaterThan(bottom![0]!)
})

test("where a canvas lies, as in a browser that hides who it is, the photo goes as it is", async ({ page }) => {
  await page.addInitScript(() => {
    const read = CanvasRenderingContext2D.prototype.getImageData
    CanvasRenderingContext2D.prototype.getImageData = function (...args: Parameters<typeof read>) {
      const data = read.apply(this, args)
      data.data.fill(255)
      return data
    }
  })
  await keepUploads(page)
  const person = newPerson("hidden")
  await registerConfirmed(person)
  await signIn(page, person, "/cabinet/tenders/new")
  const medium = await photo(page, 2400, 1800, 0.8)
  expect(medium.length).toBeGreaterThan(600 * 1024)
  const upload = nextUpload(page)
  await page.locator('input[type="file"]').first().setInputFiles({ name: "IMG_0002.jpg", mimeType: "image/jpeg", buffer: medium })
  const sent = await upload
  expect(sent.status).toBe(201)
  expect(sent.bytes).toBe(medium.length)
  expect(sent.tellsPlace).toBe(true)
})

test("a file the browser cannot read is refused by its name and does not hold back the others", async ({ page }) => {
  const person = newPerson("heic")
  await registerConfirmed(person)
  await signIn(page, person, "/cabinet/tenders/new")
  await page.waitForLoadState("networkidle")
  const unreadable = { name: "IMG_0003.heic", mimeType: "image/heic", buffer: Buffer.from("not a picture") }
  await page.locator('input[type="file"]').first().setInputFiles([unreadable, solidPng("good", [40, 90, 60])])
  await expect(page.getByText("«IMG_0003.heic» не добавлен. Подойдёт изображение JPEG, PNG или WebP.")).toBeVisible()
  await expect(page.getByRole("list", { name: "Выбранные фото" }).getByRole("listitem")).toHaveCount(1)
})
