import { api } from "@/lib/api/client"
import { ShownError } from "@/lib/api/errors"
import { unwrap } from "@/lib/api/answers"
import type { components } from "@/lib/api/schema"
import { quoted } from "@/lib/format"
import { shrunkImage } from "@/lib/shrink-image"

export type MediaUpload = components["schemas"]["MediaUpload"]

/** The limits of `uploadMedia` (AC-42): a JPEG, PNG or WebP of at most 10 MB. What is sent is made smaller first ([shrunkImage]). */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const

/** What a person may choose: a photo of a phone is larger, or is a HEIC, and becomes a small JPEG where the browser can read it (ADR 0088). */
export const MAX_CHOSEN_BYTES = 30 * 1024 * 1024
const CHOSEN_TYPES = [...IMAGE_TYPES, "image/heic", "image/heif", "image/avif"] as const

const WRONG_TYPE = "Подойдёт изображение JPEG, PNG или WebP."
const EMPTY_FILE = "Файл пустой."

/** What is wrong with a chosen file, in words for a person; `null` when nothing is. */
export function imageFileProblem(file: { size: number; type: string }): string | null {
  if (!(CHOSEN_TYPES as readonly string[]).includes(file.type)) return WRONG_TYPE
  if (file.size > MAX_CHOSEN_BYTES) return "Файл больше 30 МБ."
  return file.size === 0 ? EMPTY_FILE : null
}

/** Why the API would refuse a file as it is; `null` when it takes it. */
function refusalOf(file: File): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return WRONG_TYPE
  return file.size > MAX_IMAGE_BYTES ? "Файл больше 10 МБ, и уменьшить его в этом браузере не получилось." : null
}

/** Sends the image to `POST /v1/media`, a large one made smaller, and gives back the id to put in an avatar, a listing photo or a work. */
export async function uploadImage(chosen: File): Promise<MediaUpload> {
  const file = await shrunkImage(chosen, refusalOf(chosen) === null)
  const refusal = refusalOf(file)
  if (refusal) throw new ShownError(`${quoted(chosen.name)} не добавлен. ${refusal}`)
  return unwrap(
    api.POST("/v1/media", {
      // The typed body of a file is a string; the serializer below builds the real form, and the browser sets the boundary itself.
      body: { file: "" },
      bodySerializer: () => {
        const form = new FormData()
        form.set("file", file)
        return form
      },
    }),
  )
}

/** An address and nothing else: some browsers copy a picture of a page together with its address. */
const ADDRESS_ONLY = /^(https?|file|data|blob):\S+$/i

/**
 * The pictures of a paste: a screenshot, a picture copied from a page. A copy that has words too (a piece of a document or of a table
 * comes with a picture of itself) is pasted as words, so it has none.
 */
export function pastedImages(files: File[], text: string): File[] {
  const words = text.trim()
  if (words !== "" && !ADDRESS_ONLY.test(words)) return []
  return files.filter(({ type }) => type.startsWith("image/"))
}

/**
 * Which of the chosen files can be added to the photos that are there already, at most `max` in all, and what to say about the others. One
 * wrong file does not hold back the rest of the choice.
 */
export function chooseImages<F extends { name: string; size: number; type: string }>(
  files: F[],
  already: number,
  max: number,
): { fitting: F[]; note: string | null } {
  const wrong = files.flatMap((file) => {
    const problem = imageFileProblem(file)
    return problem === null ? [] : [files.length === 1 ? problem : `${quoted(file.name)} не добавлен. ${problem}`]
  })
  const good = files.filter((file) => imageFileProblem(file) === null)
  const fitting = good.slice(0, Math.max(0, max - already))
  const notes = good.length > fitting.length ? [...wrong, `Не больше ${max} фото: лишние не добавлены.`] : wrong
  return { fitting, note: notes.length === 0 ? null : notes.join(" ") }
}
