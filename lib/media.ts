import { api } from "@/lib/api/client"
import { unwrap } from "@/lib/api/answers"
import type { components } from "@/lib/api/schema"
import { quoted } from "@/lib/format"

export type MediaUpload = components["schemas"]["MediaUpload"]

/** The limits of `uploadMedia` (AC-42): a JPEG, PNG or WebP of at most 10 MB. The API checks them again; this only saves a long upload. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const

/** What is wrong with a file before it is sent, in words for a person; `null` when nothing is. */
export function imageFileProblem(file: { size: number; type: string }): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return "Подойдёт изображение JPEG, PNG или WebP."
  if (file.size > MAX_IMAGE_BYTES) return "Файл больше 10 МБ."
  if (file.size === 0) return "Файл пустой."
  return null
}

/** Sends the image to `POST /v1/media` and gives back the id to put in an avatar, a listing photo or a work. */
export async function uploadImage(file: File): Promise<MediaUpload> {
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
