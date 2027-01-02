import { describe, expect, it } from "vitest"
import { MAX_CHOSEN_BYTES, chooseImages, imageFileProblem, pastedImages } from "./media"

describe("imageFileProblem", () => {
  it("takes a JPEG, PNG or WebP, and the photo of a phone that is made smaller before it is sent (ADR 0088)", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/heic"]) {
      expect(imageFileProblem({ type, size: 1000 })).toBeNull()
    }
    expect(imageFileProblem({ type: "image/jpeg", size: MAX_CHOSEN_BYTES })).toBeNull()
  })

  it("refuses another type", () => {
    expect(imageFileProblem({ type: "image/gif", size: 1000 })).toBe("Подойдёт изображение JPEG, PNG или WebP.")
    expect(imageFileProblem({ type: "application/pdf", size: 1000 })).not.toBeNull()
  })

  it("refuses a file over 30 MB and an empty one", () => {
    expect(imageFileProblem({ type: "image/png", size: MAX_CHOSEN_BYTES + 1 })).toBe("Файл больше 30 МБ.")
    expect(imageFileProblem({ type: "image/png", size: 0 })).toBe("Файл пустой.")
  })
})

describe("pastedImages (AC-76)", () => {
  const picture = new File(["1"], "image.png", { type: "image/png" })

  it("takes a screenshot and a picture copied from a page, with its address or without", () => {
    expect(pastedImages([picture], "")).toEqual([picture])
    expect(pastedImages([picture], "https://example.org/a.png")).toEqual([picture])
  })

  it("leaves a copy that has words to the box, and other files out", () => {
    expect(pastedImages([picture], "Цена 1000")).toEqual([])
    expect(pastedImages([picture], "https://example.org/a.png посмотрите")).toEqual([])
    expect(pastedImages([new File(["1"], "a.pdf", { type: "application/pdf" })], "")).toEqual([])
    expect(pastedImages([], "")).toEqual([])
  })
})

describe("chooseImages (AC-76)", () => {
  const png = (name: string, size = 1000) => ({ name, size, type: "image/png" })

  it("takes what fits and says that the rest is over the limit", () => {
    const files = [png("1"), png("2"), png("3")]
    expect(chooseImages(files, 0, 5)).toEqual({ fitting: files, note: null })
    expect(chooseImages(files, 3, 5)).toEqual({ fitting: files.slice(0, 2), note: "Не больше 5 фото: лишние не добавлены." })
    expect(chooseImages(files, 5, 5).fitting).toEqual([])
  })

  it("leaves out a wrong file by its name and keeps the others", () => {
    const large = png("wall.png", MAX_CHOSEN_BYTES + 1)
    expect(chooseImages([png("1"), large, png("2")], 0, 5)).toEqual({
      fitting: [png("1"), png("2")],
      note: "«wall.png» не добавлен. Файл больше 30 МБ.",
    })
    expect(chooseImages([large], 0, 5)).toEqual({ fitting: [], note: "Файл больше 30 МБ." })
  })

  it("does not count a wrong file against the limit", () => {
    const pdf = { name: "a.pdf", size: 10, type: "application/pdf" }
    expect(chooseImages([pdf, png("1")], 4, 5)).toEqual({ fitting: [png("1")], note: "«a.pdf» не добавлен. Подойдёт изображение JPEG, PNG или WebP." })
  })
})
