/**
 * A photo as a phone takes it, made smaller before it is sent (ADR 0088). The server keeps pictures of at most 1280 pixels across and
 * throws the original away, so a photo of 12 megapixels is ten times more than it uses, and on a weak line that is a minute of waiting.
 */

/** Half as wide again as the widest picture the server keeps: what this step loses is not seen in what the server makes of it. */
const SENT_WIDTH = 1920
const SENT_QUALITY = 0.9
/** What is smaller goes as it is: there is little to win. */
const SMALL_ENOUGH_BYTES = 500_000
/** The largest canvas that Safari draws on. */
const CANVAS_PIXELS = 16_000_000

/** The size a picture is sent in: never larger than it is, and its shape stays. */
export function sentSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, SENT_WIDTH / width, Math.sqrt(CANVAS_PIXELS / (width * height)))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

function canvasOf(width: number, height: number): CanvasRenderingContext2D | null {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas.getContext("2d")
}

/**
 * Whether a canvas gives back what was drawn on it. A browser that guards against being told apart from others (Firefox with
 * `resistFingerprinting`, Tor) answers with noise or plain white, and a photo must not become that. Single steps of a colour are let pass.
 */
function canvasIsTrue(): boolean {
  const context = canvasOf(8, 8)
  if (!context) return false
  const colour = [200, 100, 50]
  context.fillStyle = `rgb(${colour.join(" ")})`
  context.fillRect(0, 0, 8, 8)
  return context.getImageData(0, 0, 8, 8).data.every((value, at) => at % 4 === 3 || Math.abs(value - colour[at % 4]!) <= 4)
}

async function redrawn(file: File): Promise<Blob | null> {
  if (!canvasIsTrue()) return null
  // Turned upright by its EXIF, as the server does it; the place where the photo was taken stays in the phone.
  const picture = await createImageBitmap(file)
  const { width, height } = sentSize(picture.width, picture.height)
  const context = canvasOf(width, height)
  try {
    if (!context) return null
    context.imageSmoothingQuality = "high"
    // A JPEG has no see-through places: they are white, as on the server.
    context.fillStyle = "white"
    context.fillRect(0, 0, width, height)
    context.drawImage(picture, 0, 0, width, height)
    return await new Promise((resolve) => context.canvas.toBlob(resolve, "image/jpeg", SENT_QUALITY))
  } finally {
    picture.close()
    // Safari keeps the memory of a canvas for long and has little of it: ten photos in a row would use it up.
    if (context) context.canvas.width = context.canvas.height = 0
  }
}

/** The photo to send: a smaller JPEG in place of a large [file] or of one the server does not take ([asItIs] is `false`), else the file. */
export async function shrunkImage(file: File, asItIs: boolean): Promise<File> {
  if (asItIs && file.size <= SMALL_ENOUGH_BYTES) return file
  // A browser that cannot read the picture is no reason to refuse it: the server has the last word.
  const smaller = await redrawn(file).catch(() => null)
  if (smaller === null || (asItIs && smaller.size >= file.size)) return file
  return new File([smaller], "photo.jpg", { type: smaller.type })
}
